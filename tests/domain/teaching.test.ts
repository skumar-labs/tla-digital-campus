import { describe, expect, it } from 'vitest';
import { notificationsFor } from '@/domain/access';
import { applyChangeSet, type CommandOutcome } from '@/domain/changes';
import { teacherOverview, studentOverview } from '@/domain/metrics';
import type { Result } from '@/domain/result';
import { scheduleSessions } from '@/domain/sessions';
import {
  assignHomework,
  completeSession,
  composeLessonNotes,
  isHomeworkOverdue,
  progressHistory,
  ratingChanges,
  recordProgress,
  reviewHomework,
  teacherStudentSummaries,
  updateOwnAvailability,
  type CompletionInput,
} from '@/domain/teaching';
import { teacherToInput } from '@/domain/teachers';
import { addDaysToIsoDate, torontoDateOf } from '@/domain/time';
import type { Actor, CampusData } from '@/domain/types';
import { SEED_IDS } from '@/data/seed';
import { ADMIN, FIXED_NOW, seedAt, testContext } from '../helpers';

// FIXED_NOW = Wed 2026-12-09 10:00 Toronto. Emma's completion demo class is
// Tue 12-08 16:00 (started, scheduled). Her reschedule demo is Sat 12-12 12:00.
const SOFIA: Actor = { role: 'teacher', id: SEED_IDS.sofia };
const DANIEL: Actor = { role: 'teacher', id: 'tch-daniel-okafor' };
const sofiaCtx = testContext(SOFIA);
const danielCtx = testContext(DANIEL);
const adminCtx = testContext(ADMIN);
const TODAY = torontoDateOf(FIXED_NOW);

function apply<T>(data: CampusData, result: Result<CommandOutcome<T>>) {
  if (!result.ok) throw new Error(`Expected success, got ${result.error.code}: ${result.error.message}`);
  return { data: applyChangeSet(data, result.value.changes), value: result.value.value };
}

const completion = (overrides: Partial<CompletionInput> = {}): CompletionInput => ({
  sessionId: SEED_IDS.emmaCompletionSession,
  attendance: 'present',
  topicsCovered: 'Ordering food, numbers 20–100',
  lessonNotes: 'Great role-play at the café. Practise prices aloud.',
  homework: null,
  progress: null,
  ...overrides,
});

const ratings = { speaking: 3, listening: 4, reading: 3, writing: 3 };

describe('lesson completion', () => {
  it('completes Emma’s eligible lesson with homework and progress atomically', () => {
    const data = seedAt();
    const before = data.sessions[SEED_IDS.emmaCompletionSession]!;
    const result = completeSession(
      data,
      sofiaCtx,
      completion({
        homework: {
          title: 'Menu dialogue',
          instructions: 'Write a 6-line café dialogue.',
          dueDate: addDaysToIsoDate(TODAY, 5),
        },
        progress: { ratings, note: 'Confident with numbers.', nextGoal: 'Order a full meal unaided.' },
      }),
    );
    const { data: next, value } = apply(data, result);
    expect(value.id).toBe(before.id);
    expect(next.sessions[before.id]).toMatchObject({
      status: 'completed',
      attendance: 'present',
      lessonNotes: composeLessonNotes(
        'Ordering food, numbers 20–100',
        'Great role-play at the café. Practise prices aloud.',
      ),
      completedAtUtc: FIXED_NOW.toISOString(),
      startsAtUtc: before.startsAtUtc,
    });
    const newHomework = Object.values(next.homework).filter((h) => !data.homework[h.id]);
    expect(newHomework).toHaveLength(1);
    expect(newHomework[0]).toMatchObject({
      sessionId: before.id,
      studentId: SEED_IDS.emma,
      teacherId: SEED_IDS.sofia,
      status: 'assigned',
    });
    const newProgress = Object.values(next.progressEntries).filter((p) => !data.progressEntries[p.id]);
    expect(newProgress).toEqual([
      expect.objectContaining({
        sessionId: before.id,
        enrolmentId: SEED_IDS.emmaEnrolment,
        ratings,
        date: TODAY,
      }),
    ]);
    // Student is notified (notes, homework, progress); the admin is not for a present student.
    const fresh = Object.values(next.notifications).filter((n) => !data.notifications[n.id]);
    expect(fresh.map((n) => [n.audienceRole, n.recipientId, n.title])).toEqual([
      ['student', SEED_IDS.emma, 'Lesson notes added'],
      ['student', SEED_IDS.emma, 'New homework'],
      ['student', SEED_IDS.emma, 'Progress update'],
    ]);
    expect(
      Object.values(next.activity).some((a) => a.action === 'completed' && a.entityId === before.id),
    ).toBe(true);
    // Shared read models reflect it straight away.
    expect(teacherOverview(next, SEED_IDS.sofia, FIXED_NOW).awaitingCompletion).toHaveLength(0);
    expect(studentOverview(next, SEED_IDS.emma, FIXED_NOW)).toMatchObject({
      homeworkOpen: studentOverview(data, SEED_IDS.emma, FIXED_NOW).homeworkOpen + 1,
      latestLessonNotes: expect.objectContaining({ id: before.id }),
    });
  });

  it('rejects a duplicate completion', () => {
    const { data } = apply(seedAt(), completeSession(seedAt(), sofiaCtx, completion()));
    expect(completeSession(data, sofiaCtx, completion())).toMatchObject({
      ok: false,
      error: { code: 'DUPLICATE' },
    });
  });

  it('rejects a lesson that has not started yet', () => {
    expect(
      completeSession(seedAt(), sofiaCtx, completion({ sessionId: SEED_IDS.emmaRescheduleSession })),
    ).toMatchObject({ ok: false, error: { code: 'INVALID_TRANSITION', message: /once it starts/ } });
  });

  it('rejects a cancelled lesson', () => {
    const data = seedAt();
    const cancelled = { ...data.sessions[SEED_IDS.emmaCompletionSession]!, status: 'cancelled' as const };
    const withCancelled = applyChangeSet(data, { sessions: [cancelled] });
    expect(completeSession(withCancelled, sofiaCtx, completion())).toMatchObject({
      ok: false,
      error: { code: 'INVALID_TRANSITION', message: /cancelled/ },
    });
  });

  it('refuses another teacher’s lesson and the admin persona', () => {
    expect(completeSession(seedAt(), danielCtx, completion())).toMatchObject({
      ok: false,
      error: { code: 'FORBIDDEN' },
    });
    expect(completeSession(seedAt(), adminCtx, completion())).toMatchObject({
      ok: false,
      error: { code: 'FORBIDDEN' },
    });
  });

  it('validates attendance and notes, and keeps attendance consistent with progress', () => {
    const data = seedAt();
    expect(completeSession(data, sofiaCtx, completion({ attendance: 'notRecorded' }))).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION' },
    });
    expect(completeSession(data, sofiaCtx, completion({ lessonNotes: ' ' }))).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION' },
    });
    expect(
      completeSession(
        data,
        sofiaCtx,
        completion({ attendance: 'absent', progress: { ratings, note: 'n/a here', nextGoal: '' } }),
      ),
    ).toMatchObject({ ok: false, error: { code: 'VALIDATION' } });
  });

  it('records an absence and tells the admin', () => {
    const data = seedAt();
    const { data: next } = apply(
      data,
      completeSession(
        data,
        sofiaCtx,
        completion({ attendance: 'absent', lessonNotes: 'Emma did not join.' }),
      ),
    );
    expect(next.sessions[SEED_IDS.emmaCompletionSession]).toMatchObject({
      status: 'completed',
      attendance: 'absent',
    });
    const fresh = Object.values(next.notifications).filter((n) => !data.notifications[n.id]);
    expect(fresh.map((n) => n.audienceRole).sort()).toEqual(['admin', 'student']);
  });

  it('is all-or-nothing: an invalid homework due date leaves the lesson untouched', () => {
    const data = seedAt();
    const result = completeSession(
      data,
      sofiaCtx,
      completion({
        homework: { title: 'Late', instructions: 'Due yesterday.', dueDate: addDaysToIsoDate(TODAY, -1) },
      }),
    );
    expect(result).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION', details: [expect.stringMatching(/past/)] },
    });
    expect(data.sessions[SEED_IDS.emmaCompletionSession]!.status).toBe('scheduled');
  });
});

describe('homework', () => {
  it('assigns homework for one of the teacher’s lessons and notifies the student', () => {
    const data = seedAt();
    const { data: next, value } = apply(
      data,
      assignHomework(data, sofiaCtx, {
        sessionId: 'ses-emma-03',
        title: 'Weekend postcard',
        instructions: 'Write a postcard about last weekend.',
        dueDate: addDaysToIsoDate(TODAY, 3),
      }),
    );
    expect(value).toMatchObject({ studentId: SEED_IDS.emma, teacherId: SEED_IDS.sofia, status: 'assigned' });
    expect(next.homework[value.id]).toEqual(value);
    expect(notificationsFor(next, { role: 'student', id: SEED_IDS.emma })[0]).toMatchObject({
      title: 'New homework',
    });
    // Not visible to another student or teacher.
    expect(
      notificationsFor(next, { role: 'student', id: 'stu-mei-chen' }).some(
        (n) => n.title === 'New homework' && n.createdAtUtc === FIXED_NOW.toISOString(),
      ),
    ).toBe(false);
  });

  it('validates fields, due date, ownership and lesson status', () => {
    const data = seedAt();
    const base = { sessionId: 'ses-emma-03', title: 'Task', instructions: 'Do the task.', dueDate: TODAY };
    expect(assignHomework(data, sofiaCtx, { ...base, title: 'x' })).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION' },
    });
    expect(assignHomework(data, sofiaCtx, { ...base, dueDate: addDaysToIsoDate(TODAY, -1) })).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION' },
    });
    expect(assignHomework(data, danielCtx, base)).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });
    expect(assignHomework(data, adminCtx, base)).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });
    const cancelled = Object.values(data.sessions).find((s) => s.status === 'cancelled')!;
    const ctx = testContext({ role: 'teacher', id: cancelled.teacherId });
    expect(assignHomework(data, ctx, { ...base, sessionId: cancelled.id })).toMatchObject({
      ok: false,
      error: { code: 'INVALID_TRANSITION' },
    });
  });

  it('reviews Mei’s submitted homework with feedback and a score', () => {
    const data = seedAt();
    const { data: next, value } = apply(
      data,
      reviewHomework(data, sofiaCtx, {
        homeworkId: 'hw-mei-review',
        feedback: '¡Excelente reseña!',
        score: 92,
      }),
    );
    expect(value).toMatchObject({ status: 'reviewed', teacherFeedback: '¡Excelente reseña!', score: 92 });
    expect(studentOverview(next, 'stu-mei-chen', FIXED_NOW).latestFeedback).toEqual({
      title: 'Restaurant review',
      feedback: '¡Excelente reseña!',
    });
    expect(teacherOverview(next, SEED_IDS.sofia, FIXED_NOW).homeworkToReview).toBe(0);
    // Reviewing twice is rejected.
    expect(
      reviewHomework(next, sofiaCtx, { homeworkId: 'hw-mei-review', feedback: 'Again', score: null }),
    ).toMatchObject({
      ok: false,
      error: { code: 'DUPLICATE' },
    });
  });

  it('rejects invalid lifecycle transitions, other teachers and bad scores', () => {
    const data = seedAt();
    expect(
      reviewHomework(data, sofiaCtx, { homeworkId: 'hw-emma-weekend', feedback: 'Nice', score: null }),
    ).toMatchObject({
      ok: false,
      error: { code: 'INVALID_TRANSITION' },
    });
    expect(
      reviewHomework(data, danielCtx, { homeworkId: 'hw-mei-review', feedback: 'Nice', score: null }),
    ).toMatchObject({
      ok: false,
      error: { code: 'FORBIDDEN' },
    });
    expect(
      reviewHomework(data, sofiaCtx, { homeworkId: 'hw-mei-review', feedback: 'Nice', score: 101 }),
    ).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION' },
    });
    expect(
      reviewHomework(data, sofiaCtx, { homeworkId: 'hw-mei-review', feedback: 'Nice', score: 7.5 }),
    ).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION' },
    });
  });

  it('derives overdue only for unsubmitted homework past its due date', () => {
    const hw = seedAt().homework['hw-emma-weekend']!;
    expect(isHomeworkOverdue({ ...hw, dueDate: addDaysToIsoDate(TODAY, -1) }, TODAY)).toBe(true);
    expect(isHomeworkOverdue({ ...hw, dueDate: TODAY }, TODAY)).toBe(false);
    expect(
      isHomeworkOverdue({ ...hw, status: 'submitted', dueDate: addDaysToIsoDate(TODAY, -1) }, TODAY),
    ).toBe(false);
  });
});

describe('progress', () => {
  it('records a progress entry and shows the change over time', () => {
    const data = seedAt();
    const { data: next, value } = apply(
      data,
      recordProgress(data, sofiaCtx, {
        enrolmentId: SEED_IDS.emmaEnrolment,
        sessionId: null,
        ratings: { speaking: 4, listening: 3, reading: 3, writing: 3 },
        note: 'Speaking more spontaneously.',
        nextGoal: 'Hold a 5-minute conversation.',
      }),
    );
    expect(value).toMatchObject({ studentId: SEED_IDS.emma, teacherId: SEED_IDS.sofia, date: TODAY });
    const history = progressHistory(next, SEED_IDS.emma);
    expect(history.at(-1)!.id).toBe(value.id);
    const changes = ratingChanges(history);
    expect(changes[0]!.change).toBeNull();
    expect(changes.at(-1)!.change).toEqual({ speaking: 1, listening: 0, reading: 0, writing: 1 });
  });

  it('validates ratings, ownership and lesson links', () => {
    const data = seedAt();
    const base = {
      enrolmentId: SEED_IDS.emmaEnrolment,
      sessionId: null,
      ratings,
      note: 'Steady progress.',
      nextGoal: '',
    };
    expect(recordProgress(data, sofiaCtx, { ...base, ratings: { ...ratings, speaking: 6 } })).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION', details: [expect.stringMatching(/Speaking/)] },
    });
    expect(recordProgress(data, sofiaCtx, { ...base, ratings: { ...ratings, reading: 0 } })).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION' },
    });
    expect(recordProgress(data, danielCtx, base)).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });
    expect(recordProgress(data, sofiaCtx, { ...base, sessionId: 'ses-emma-01' })).toMatchObject({
      ok: false,
      error: { code: 'DUPLICATE' },
    });
    expect(
      recordProgress(data, sofiaCtx, { ...base, sessionId: SEED_IDS.emmaRescheduleSession }),
    ).toMatchObject({
      ok: false,
      error: { code: 'INVALID_TRANSITION' },
    });
  });
});

describe('teacher availability', () => {
  const sofiaWindows = () => teacherToInput(seedAt().teachers[SEED_IDS.sofia]!).availability;

  it('saves valid windows for the acting teacher and notifies the admin', () => {
    const data = seedAt();
    const windows = [...sofiaWindows(), { weekday: 0 as const, start: '17:00', end: '19:00' }];
    const { data: next, value } = apply(data, updateOwnAvailability(data, sofiaCtx, windows));
    expect(value.availability).toHaveLength(windows.length);
    const fresh = Object.values(next.notifications).filter((n) => !data.notifications[n.id]);
    expect(fresh).toEqual([
      expect.objectContaining({ audienceRole: 'admin', title: 'Availability updated' }),
    ]);
  });

  it('rejects overlaps and changes that strand a future class, listing it', () => {
    const data = seedAt();
    expect(
      updateOwnAvailability(data, sofiaCtx, [
        { weekday: 1, start: '09:00', end: '12:00' },
        { weekday: 1, start: '11:00', end: '13:00' },
      ]),
    ).toMatchObject({ ok: false, error: { code: 'VALIDATION' } });
    const withoutSaturday = sofiaWindows().filter((w) => w.weekday !== 6);
    const result = updateOwnAvailability(data, sofiaCtx, withoutSaturday);
    expect(result).toMatchObject({
      ok: false,
      error: {
        code: 'OUTSIDE_AVAILABILITY',
        details: expect.arrayContaining([expect.stringMatching(/Emma Wilson · Sat Dec 12/)]),
      },
    });
    expect(data.teachers[SEED_IDS.sofia]!.availability).toHaveLength(7);
  });

  it('is limited to the acting teacher', () => {
    expect(updateOwnAvailability(seedAt(), adminCtx, sofiaWindows())).toMatchObject({
      ok: false,
      error: { code: 'FORBIDDEN' },
    });
  });

  it('updated hours drive subsequent admin scheduling validation', () => {
    const data = seedAt();
    // Sofia stops working Sunday afternoons; a Sunday 15:00 booking now needs an override.
    const windows = sofiaWindows().map((w) => (w.weekday === 0 ? { ...w, end: '14:00' } : w));
    const { data: next } = apply(data, updateOwnAvailability(data, sofiaCtx, windows));
    const sunday = addDaysToIsoDate(TODAY, 4); // Sun 12-13
    const input = {
      enrolmentId: SEED_IDS.emmaEnrolment,
      startDate: sunday,
      time: '15:00',
      count: 1,
      mode: 'online' as const,
      allowOutsideAvailability: false,
    };
    expect(scheduleSessions(data, adminCtx, input).ok).toBe(true);
    expect(scheduleSessions(next, adminCtx, input)).toMatchObject({
      ok: false,
      error: { code: 'OUTSIDE_AVAILABILITY' },
    });
  });
});

describe('teacher-scoped read models', () => {
  it('dashboard figures cover only the teacher’s records', () => {
    const data = seedAt();
    const sofia = teacherOverview(data, SEED_IDS.sofia, FIXED_NOW);
    expect(sofia.awaitingCompletion.map((s) => s.id)).toEqual([SEED_IDS.emmaCompletionSession]);
    expect(sofia.homeworkToReview).toBe(1); // Mei's restaurant review
    expect(sofia.nextSession?.teacherId).toBe(SEED_IDS.sofia);
    expect(new Date(sofia.nextSession!.startsAtUtc).getTime()).toBeGreaterThan(FIXED_NOW.getTime());
    for (const s of [...sofia.todaySessions, ...sofia.upcomingSessions])
      expect(s.teacherId).toBe(SEED_IDS.sofia);
    const daniel = teacherOverview(data, 'tch-daniel-okafor', FIXED_NOW);
    expect(daniel.homeworkToReview).toBe(1); // Kwame's scene
    expect(daniel.awaitingCompletion.some((s) => s.id === SEED_IDS.emmaCompletionSession)).toBe(false);
  });

  it('student summaries include only the teacher’s students and records', () => {
    const data = seedAt();
    const summaries = teacherStudentSummaries(data, SEED_IDS.sofia, FIXED_NOW);
    const ids = summaries.map((s) => s.student.id);
    expect(ids).toContain(SEED_IDS.emma);
    expect(ids).not.toContain('stu-kwame-asante');
    for (const s of summaries) for (const e of s.enrolments) expect(e.teacherId).toBe(SEED_IDS.sofia);
    const emma = summaries.find((s) => s.student.id === SEED_IDS.emma)!;
    expect(emma.attendance.present).toBe(3);
    expect(emma.homework).toMatchObject({ assigned: 1, reviewed: 1 });
    expect(emma.latestProgress?.id).toBe('prg-emma-03');
  });
});
