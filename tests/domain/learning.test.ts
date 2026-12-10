import { describe, expect, it } from 'vitest';
import { notificationsFor } from '@/domain/access';
import { applyChangeSet, type CommandOutcome } from '@/domain/changes';
import {
  checkRescheduleEligibility,
  checkStudentProposal,
  requestReschedule,
  requestsForSession,
  studentLearningSummary,
  submitHomework,
  suggestRescheduleSlots,
  type RescheduleRequestInput,
} from '@/domain/learning';
import { approveRescheduleRequest, declineRescheduleRequest } from '@/domain/reschedule';
import type { Result } from '@/domain/result';
import { CANCELLED_REQUEST_NOTE, cancelSession } from '@/domain/sessions';
import { reviewHomework } from '@/domain/teaching';
import { torontoDateOf, torontoWallTimeToUtcOrThrow } from '@/domain/time';
import type { Actor, CampusData, ClassSession } from '@/domain/types';
import { SEED_IDS } from '@/data/seed';
import { ADMIN, FIXED_NOW, seedAt, testContext } from '../helpers';

// FIXED_NOW = Wed 2026-12-09 10:00 Toronto. Emma's reschedule demo class is
// Sat 12-12 12:00–13:00 with Sofia (Sat hours 10:00–16:00). Sofia teaches Mei
// on Fri 12-11 14:00. Emma's completion demo class (Tue 12-08 16:00) has started.
const EMMA: Actor = { role: 'student', id: SEED_IDS.emma };
const MEI: Actor = { role: 'student', id: 'stu-mei-chen' };
const SOFIA: Actor = { role: 'teacher', id: SEED_IDS.sofia };
const DEMO = SEED_IDS.emmaRescheduleSession;
const at = (date: string, time: string) => torontoWallTimeToUtcOrThrow(date, time);

function apply<T>(data: CampusData, result: Result<CommandOutcome<T>>) {
  if (!result.ok) throw new Error(`Expected success, got ${result.error.code}: ${result.error.message}`);
  return { data: applyChangeSet(data, result.value.changes), value: result.value.value };
}

const request = (overrides: Partial<RescheduleRequestInput> = {}): RescheduleRequestInput => ({
  sessionId: DEMO,
  proposedStartsAtUtc: at('2026-12-12', '14:00'),
  reason: 'Family lunch on Saturday.',
  ...overrides,
});

describe('student reschedule requests', () => {
  it('creates a pending request without changing the class, and notifies the admin', () => {
    const data = seedAt();
    const before = data.sessions[DEMO]!;
    const { data: next, value } = apply(data, requestReschedule(data, testContext(EMMA), request()));
    expect(next.sessions[DEMO]).toEqual(before);
    expect(value).toMatchObject({
      status: 'pending',
      sessionId: DEMO,
      requestedByStudentId: SEED_IDS.emma,
      originalStartsAtUtc: before.startsAtUtc,
      proposedStartsAtUtc: at('2026-12-12', '14:00'),
      proposedEndsAtUtc: at('2026-12-12', '15:00'),
    });
    const adminNotes = notificationsFor(next, ADMIN).filter(
      (n) => n.title === 'New reschedule request' && n.message.startsWith('Emma Wilson'),
    );
    expect(adminNotes).toHaveLength(1);
    expect(adminNotes[0]!.link).toBe('/admin/requests');
    expect(
      Object.values(next.activity).some((a) => a.action === 'requested' && a.entityId === value.id),
    ).toBe(true);
    // The completion demo session is untouched.
    expect(next.sessions[SEED_IDS.emmaCompletionSession]).toEqual(
      data.sessions[SEED_IDS.emmaCompletionSession],
    );
  });

  it('rejects proposals outside the teacher’s hours (no student override)', () => {
    const data = seedAt();
    for (const time of ['09:00', '15:30', '17:00']) {
      const result = requestReschedule(
        data,
        testContext(EMMA),
        request({ proposedStartsAtUtc: at('2026-12-12', time) }),
      );
      expect(result).toMatchObject({ ok: false, error: { code: 'OUTSIDE_AVAILABILITY' } });
    }
  });

  it('rejects a teacher conflict and a student conflict', () => {
    const data = seedAt();
    // Sofia teaches Mei on Fri 12-11 at 14:00.
    expect(
      requestReschedule(data, testContext(EMMA), request({ proposedStartsAtUtc: at('2026-12-11', '14:00') })),
    ).toMatchObject({ ok: false, error: { code: 'CONFLICT' } });
    // Emma has another class (with a different teacher) on Mon 12-14 at 10:00.
    const daniel = Object.values(data.sessions).find((s) => s.teacherId === 'tch-daniel-okafor')!;
    const clash: ClassSession = {
      ...daniel,
      id: 'ses-emma-other',
      studentId: SEED_IDS.emma,
      status: 'scheduled',
      startsAtUtc: at('2026-12-14', '10:00'),
      endsAtUtc: at('2026-12-14', '11:30'),
    };
    const withClash = applyChangeSet(data, { sessions: [clash] });
    const result = requestReschedule(
      withClash,
      testContext(EMMA),
      request({ proposedStartsAtUtc: at('2026-12-14', '10:00') }),
    );
    expect(result).toMatchObject({ ok: false, error: { code: 'CONFLICT' } });
    if (!result.ok) expect(result.error.details?.[0]).toMatch(/^Student already has a class/);
  });

  it('rejects past, unchanged and invalid times, and a missing reason', () => {
    const data = seedAt();
    const ctx = testContext(EMMA);
    expect(
      requestReschedule(data, ctx, request({ proposedStartsAtUtc: at('2026-12-08', '12:00') })),
    ).toMatchObject({ ok: false, error: { code: 'IN_PAST' } });
    expect(
      requestReschedule(data, ctx, request({ proposedStartsAtUtc: data.sessions[DEMO]!.startsAtUtc })),
    ).toMatchObject({ ok: false, error: { code: 'VALIDATION' } });
    expect(requestReschedule(data, ctx, request({ proposedStartsAtUtc: 'not-a-date' }))).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION' },
    });
    expect(requestReschedule(data, ctx, request({ reason: '  ' }))).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION' },
    });
  });

  it('allows one pending request per class', () => {
    const data = seedAt();
    const { data: next } = apply(data, requestReschedule(data, testContext(EMMA), request()));
    expect(
      requestReschedule(next, testContext(EMMA), request({ proposedStartsAtUtc: at('2026-12-12', '10:00') })),
    ).toMatchObject({ ok: false, error: { code: 'DUPLICATE' } });
  });

  it('enforces ownership and eligibility', () => {
    const data = seedAt();
    expect(requestReschedule(data, testContext(MEI), request())).toMatchObject({
      ok: false,
      error: { code: 'FORBIDDEN' },
    });
    expect(requestReschedule(data, testContext(SOFIA), request())).toMatchObject({
      ok: false,
      error: { code: 'FORBIDDEN' },
    });
    expect(requestReschedule(data, testContext(ADMIN), request())).toMatchObject({
      ok: false,
      error: { code: 'FORBIDDEN' },
    });
    // Started (completion demo) and completed classes cannot be moved.
    expect(
      requestReschedule(data, testContext(EMMA), request({ sessionId: SEED_IDS.emmaCompletionSession })),
    ).toMatchObject({ ok: false, error: { code: 'INVALID_TRANSITION' } });
    expect(
      checkRescheduleEligibility(data, data.sessions['ses-emma-01']!, SEED_IDS.emma, FIXED_NOW),
    ).toMatchObject({ ok: false, error: { code: 'INVALID_TRANSITION' } });
    expect(requestReschedule(data, testContext(EMMA), request({ sessionId: 'ses-missing' }))).toMatchObject({
      ok: false,
      error: { code: 'NOT_FOUND' },
    });
  });

  it('admin approval moves the same session; both schedules see the new time', () => {
    const data = seedAt();
    const { data: requested, value: rr } = apply(data, requestReschedule(data, testContext(EMMA), request()));
    const { data: approved, value: moved } = apply(
      requested,
      approveRescheduleRequest(requested, testContext(ADMIN), {
        requestId: rr.id,
        note: 'See you then.',
        allowOutsideAvailability: false,
      }),
    );
    expect(moved.id).toBe(DEMO);
    expect(approved.sessions[DEMO]!.startsAtUtc).toBe(at('2026-12-12', '14:00'));
    expect(approved.rescheduleRequests[rr.id]!.status).toBe('approved');
    const emmaNote = notificationsFor(approved, EMMA).find((n) => n.title === 'Reschedule approved')!;
    expect(emmaNote.link).toBe(`/student/classes/${DEMO}`);
    expect(notificationsFor(approved, SOFIA).some((n) => n.title === 'Class rescheduled')).toBe(true);
    expect(Object.keys(approved.sessions)).toHaveLength(Object.keys(data.sessions).length);
  });

  it('approval re-checks the latest data: a new booking blocks it and nothing changes', () => {
    const data = seedAt();
    const { data: requested, value: rr } = apply(data, requestReschedule(data, testContext(EMMA), request()));
    const other = Object.values(data.sessions).find((s) => s.studentId === 'stu-mei-chen')!;
    const blocker: ClassSession = {
      ...other,
      id: 'ses-blocker',
      status: 'scheduled',
      startsAtUtc: at('2026-12-12', '14:00'),
      endsAtUtc: at('2026-12-12', '15:00'),
    };
    const blocked = applyChangeSet(requested, { sessions: [blocker] });
    expect(
      approveRescheduleRequest(blocked, testContext(ADMIN), {
        requestId: rr.id,
        note: '',
        allowOutsideAvailability: false,
      }),
    ).toMatchObject({ ok: false, error: { code: 'CONFLICT' } });
  });

  it('decline keeps the original time and shows the reason to the student', () => {
    const data = seedAt();
    const { data: requested, value: rr } = apply(data, requestReschedule(data, testContext(EMMA), request()));
    const { data: declined } = apply(
      requested,
      declineRescheduleRequest(requested, testContext(ADMIN), rr.id, 'Sofia is travelling that afternoon.'),
    );
    expect(declined.sessions[DEMO]).toEqual(data.sessions[DEMO]);
    expect(requestsForSession(declined, DEMO)[0]).toMatchObject({
      status: 'declined',
      decisionNote: 'Sofia is travelling that afternoon.',
    });
    // A new request is allowed after a decline.
    expect(
      requestReschedule(
        declined,
        testContext(EMMA),
        request({ proposedStartsAtUtc: at('2026-12-12', '10:00') }),
      ).ok,
    ).toBe(true);
  });

  it('cancelling the class closes its pending request', () => {
    const data = seedAt();
    const { data: requested, value: rr } = apply(data, requestReschedule(data, testContext(EMMA), request()));
    const { data: cancelled } = apply(
      requested,
      cancelSession(requested, testContext(ADMIN), DEMO, 'Teacher unavailable'),
    );
    expect(cancelled.rescheduleRequests[rr.id]).toMatchObject({
      status: 'declined',
      decisionNote: CANCELLED_REQUEST_NOTE,
    });
    expect(notificationsFor(cancelled, EMMA).find((n) => n.title === 'Class cancelled')!.link).toBe(
      `/student/classes/${DEMO}`,
    );
  });

  it('suggests only free slots inside the teacher’s hours', () => {
    const data = seedAt();
    const session = data.sessions[DEMO]!;
    const slots = suggestRescheduleSlots(data, session, FIXED_NOW);
    expect(slots.length).toBeGreaterThan(0);
    expect(slots.length).toBeLessThanOrEqual(8);
    for (const slot of slots) {
      expect(checkStudentProposal(data, session, slot.startsAtUtc, FIXED_NOW).ok).toBe(true);
      expect(slot.startsAtUtc).not.toBe(session.startsAtUtc);
      expect(new Date(slot.startsAtUtc).getTime()).toBeGreaterThan(FIXED_NOW.getTime());
      expect(torontoDateOf(slot.startsAtUtc) > '2026-12-09').toBe(true); // from tomorrow
    }
    expect(slots.map((s) => s.startsAtUtc)).not.toContain(at('2026-12-11', '14:00'));
    expect(new Set(slots.map((s) => s.startsAtUtc)).size).toBe(slots.length);
  });
});

describe('student homework submission', () => {
  it('submits own assigned homework, notifies the teacher, and the teacher can review it', () => {
    const data = seedAt();
    const { data: submitted, value } = apply(
      data,
      submitHomework(data, testContext(EMMA), {
        homeworkId: 'hw-emma-weekend',
        response: '  El sábado voy a visitar a mis abuelos.  ',
      }),
    );
    expect(value).toMatchObject({
      status: 'submitted',
      studentResponse: 'El sábado voy a visitar a mis abuelos.',
      submittedAtUtc: FIXED_NOW.toISOString(),
    });
    const teacherNote = notificationsFor(submitted, SOFIA).find((n) => n.title === 'Homework submitted')!;
    expect(teacherNote.link).toBe('/teacher/homework?homework=hw-emma-weekend');
    const { data: reviewed } = apply(
      submitted,
      reviewHomework(submitted, testContext(SOFIA), {
        homeworkId: 'hw-emma-weekend',
        feedback: '¡Muy bien!',
        score: 90,
      }),
    );
    expect(reviewed.homework['hw-emma-weekend']).toMatchObject({ status: 'reviewed', score: 90 });
    expect(notificationsFor(reviewed, EMMA).some((n) => n.title === 'Homework reviewed')).toBe(true);
  });

  it('rejects duplicate, reviewed, foreign, non-student and empty submissions', () => {
    const data = seedAt();
    const ctx = testContext(EMMA);
    const { data: once } = apply(
      data,
      submitHomework(data, ctx, { homeworkId: 'hw-emma-weekend', response: 'Mi fin de semana.' }),
    );
    expect(submitHomework(once, ctx, { homeworkId: 'hw-emma-weekend', response: 'Again' })).toMatchObject({
      ok: false,
      error: { code: 'DUPLICATE' },
    });
    expect(submitHomework(data, ctx, { homeworkId: 'hw-emma-intro', response: 'Again' })).toMatchObject({
      ok: false,
      error: { code: 'INVALID_TRANSITION' },
    });
    expect(
      submitHomework(data, testContext(MEI), { homeworkId: 'hw-emma-weekend', response: 'Not mine' }),
    ).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });
    expect(
      submitHomework(data, testContext(SOFIA), { homeworkId: 'hw-emma-weekend', response: 'Teacher' }),
    ).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });
    expect(submitHomework(data, ctx, { homeworkId: 'hw-emma-weekend', response: ' a ' })).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION' },
    });
    expect(submitHomework(data, ctx, { homeworkId: 'hw-none', response: 'Hola mundo' })).toMatchObject({
      ok: false,
      error: { code: 'NOT_FOUND' },
    });
  });

  it('accepts a late submission and says so', () => {
    const data = seedAt();
    const due = data.homework['hw-emma-weekend']!.dueDate;
    const later = new Date(`${due}T12:00:00Z`);
    later.setUTCDate(later.getUTCDate() + 2);
    const result = submitHomework(data, testContext(EMMA, later), {
      homeworkId: 'hw-emma-weekend',
      response: 'Perdón, llego tarde.',
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.message).toMatch(/after the due date/);
  });
});

describe('student learning summary', () => {
  it('derives counts from Emma’s own records only', () => {
    const data = seedAt();
    expect(studentLearningSummary(data, SEED_IDS.emma, FIXED_NOW)).toEqual({
      completedLessons: 3,
      present: 3,
      absent: 0,
      homework: { assigned: 1, overdue: 0, submitted: 0, reviewed: 1 },
      pendingRequests: 0,
    });
  });
});
