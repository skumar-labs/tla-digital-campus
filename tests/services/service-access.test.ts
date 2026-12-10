import { describe, expect, it } from 'vitest';
import {
  canViewSession,
  canViewStudent,
  notificationsFor,
  visibleSessions,
  visibleStudents,
} from '@/domain/access';
import { applyChangeSet } from '@/domain/changes';
import { teacherOverview, studentOverview } from '@/domain/metrics';
import { markNotificationRead } from '@/domain/notifications';
import { createCampusService } from '@/services/campusService';
import { createCampusStore } from '@/store/campusStore';
import { createPersonaStore } from '@/store/personaStore';
import { ADMIN, FIXED_NOW, fixedClock, memoryStorage, seedAt, testContext } from '../helpers';

describe('persona scoping (demo checks, not security)', () => {
  const data = seedAt();
  const sofia = { role: 'teacher' as const, id: 'tch-sofia-martinez' };
  const emma = { role: 'student' as const, id: 'stu-emma-wilson' };

  it('admin sees everything', () => {
    expect(visibleStudents(data, ADMIN)).toHaveLength(12);
    expect(visibleSessions(data, ADMIN)).toHaveLength(Object.keys(data.sessions).length);
  });

  it('a teacher sees only students and classes assigned to them', () => {
    const ids = visibleStudents(data, sofia)
      .map((s) => s.id)
      .sort();
    expect(ids).toEqual([
      'stu-aisha-rahman',
      'stu-emma-wilson',
      'stu-liam-obrien',
      'stu-mei-chen',
      'stu-noah-bergstrom',
    ]);
    expect(canViewStudent(data, sofia, 'stu-arjun-mehta')).toBe(false);
    expect(visibleSessions(data, sofia).every((s) => s.teacherId === sofia.id)).toBe(true);
  });

  it('a student sees only their own classes', () => {
    expect(visibleSessions(data, emma).every((s) => s.studentId === emma.id)).toBe(true);
    expect(canViewSession(emma, data.sessions['ses-mei-03']!)).toBe(false);
    expect(canViewStudent(data, emma, 'stu-mei-chen')).toBe(false);
  });

  it('notifications are filtered by role and recipient', () => {
    expect(
      notificationsFor(data, emma).every((n) => n.audienceRole === 'student' && n.recipientId === emma.id),
    ).toBe(true);
    expect(notificationsFor(data, emma).length).toBeGreaterThan(0);
    expect(notificationsFor(data, ADMIN).every((n) => n.audienceRole === 'admin')).toBe(true);
  });

  it('derives teacher and student overviews from the shared data', () => {
    const t = teacherOverview(data, sofia.id, FIXED_NOW);
    expect(t.awaitingCompletion.map((s) => s.id)).toContain('ses-emma-completion-demo');
    expect(t.homeworkToReview).toBe(1); // Mei's restaurant review
    expect(t.assignedStudentIds.sort()).toEqual([
      'stu-aisha-rahman',
      'stu-emma-wilson',
      'stu-liam-obrien',
      'stu-mei-chen',
    ]);
    const s = studentOverview(data, emma.id, FIXED_NOW);
    expect(s.nextSession?.id).toBe('ses-emma-reschedule-demo');
    expect(s.outstandingBalanceCents).toBe(48_000);
    expect(s.homeworkOpen).toBe(1);
  });
});

describe('notification commands', () => {
  it('rejects marking another persona’s notification as read (state unchanged)', () => {
    const data = seedAt();
    const adminNotification = Object.values(data.notifications).find((n) => n.audienceRole === 'admin')!;
    const result = markNotificationRead(
      data,
      testContext({ role: 'student', id: 'stu-emma-wilson' }),
      adminNotification.id,
    );
    expect(result).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });
  });

  it('marks own notification as read via a change set', () => {
    const data = seedAt();
    const mine = Object.values(data.notifications).find(
      (n) => n.recipientId === 'stu-emma-wilson' && !n.readAtUtc,
    )!;
    const result = markNotificationRead(
      data,
      testContext({ role: 'student', id: 'stu-emma-wilson' }),
      mine.id,
    );
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(applyChangeSet(data, result.value.changes).notifications[mine.id]!.readAtUtc).toBe(
        FIXED_NOW.toISOString(),
      );
  });
});

describe('campusService', () => {
  function setup() {
    const storage = memoryStorage();
    const clock = fixedClock();
    const campusStore = createCampusStore({ clock, storage });
    const personaStore = createPersonaStore(storage);
    return {
      storage,
      clock,
      campusStore,
      personaStore,
      service: createCampusService({ campusStore, personaStore, clock }),
    };
  }

  it('refuses commands until a persona is chosen', async () => {
    const { service } = setup();
    expect(await service.markAllNotificationsRead()).toMatchObject({
      ok: false,
      error: { code: 'FORBIDDEN' },
    });
  });

  it('marks only the current persona’s notifications as read', async () => {
    const { service, personaStore, campusStore } = setup();
    personaStore.getState().setTeacher('tch-sofia-martinez');
    const result = await service.markAllNotificationsRead();
    expect(result.ok).toBe(true);
    const all = Object.values(campusStore.getState().data.notifications);
    expect(all.filter((n) => n.recipientId === 'tch-sofia-martinez').every((n) => n.readAtUtc)).toBe(true);
    expect(all.some((n) => n.audienceRole === 'admin' && !n.readAtUtc)).toBe(true);
  });

  it('admin enrolment is applied atomically and persisted', async () => {
    const env = setup();
    const { service, personaStore, campusStore } = env;
    personaStore.getState().setRole('admin');
    const before = campusStore.getState().data;
    const failed = await service.createEnrolment({
      studentId: 'stu-liam-obrien',
      courseId: 'crs-es-a2',
      teacherId: 'tch-sofia-martinez',
      startDate: '2026-12-12',
      agreedFeeCents: 48_000,
      schedule: {
        startDate: '2026-12-12',
        time: '12:00',
        count: 3,
        mode: 'online',
        allowOutsideAvailability: false,
      },
      invoice: { dueDate: '2026-12-28', description: 'First block' },
    });
    expect(failed).toMatchObject({ ok: false, error: { code: 'CONFLICT' } });
    expect(campusStore.getState().data).toBe(before);

    const created = await service.createEnrolment({
      studentId: 'stu-liam-obrien',
      courseId: 'crs-es-a2',
      teacherId: 'tch-sofia-martinez',
      startDate: '2026-12-14',
      agreedFeeCents: 48_000,
      schedule: {
        startDate: '2026-12-14',
        time: '10:00',
        count: 3,
        mode: 'online',
        allowOutsideAvailability: false,
      },
      invoice: null,
    });
    expect(created.ok).toBe(true);
    const data = campusStore.getState().data;
    expect(Object.keys(data.sessions).length).toBe(Object.keys(before.sessions).length + 3);
    // A fresh store over the same storage sees the committed enrolment (refresh).
    const reloaded = createCampusStore({ clock: env.clock, storage: env.storage });
    expect(Object.keys(reloaded.getState().data.enrolments)).toHaveLength(
      Object.keys(data.enrolments).length,
    );
  });

  it('rejects admin commands from a teacher persona', async () => {
    const { service, personaStore, campusStore } = setup();
    personaStore.getState().setTeacher('tch-sofia-martinez');
    const before = campusStore.getState().data;
    expect(await service.sendPaymentReminder('inv-diego-pte')).toMatchObject({
      ok: false,
      error: { code: 'FORBIDDEN' },
    });
    expect(campusStore.getState().data).toBe(before);
  });

  it('does not change state when a command fails', async () => {
    const { service, personaStore, campusStore } = setup();
    personaStore.getState().setStudent('stu-emma-wilson');
    const before = campusStore.getState().data;
    const result = await service.markNotificationRead('ntf-does-not-exist');
    expect(result.ok).toBe(false);
    expect(campusStore.getState().data).toBe(before);
  });
});
