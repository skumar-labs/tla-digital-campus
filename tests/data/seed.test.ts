import { describe, expect, it } from 'vitest';
import { previousWeekday, SEED_IDS } from '@/data/seed';
import { isCampusData } from '@/domain/demo';
import { invoiceStatus } from '@/domain/invoices';
import { checkSessionSlot, isModeAllowed, isWithinAvailability } from '@/domain/scheduling';
import {
  addDaysToIsoDate,
  addMinutes,
  diffIsoDates,
  intervalsOverlap,
  minutesBetween,
  torontoDateOf,
  torontoWallTimeToUtcOrThrow,
} from '@/domain/time';
import type { CampusData } from '@/domain/types';
import { seedAt } from '../helpers';

/**
 * Reference instants covering every weekday, both DST transition days, a
 * month/year boundary, and early-morning / late-evening Toronto times.
 */
const REFERENCE_INSTANTS = [
  '2026-12-07T14:00:00Z', // Mon 09:00
  '2026-12-08T14:00:00Z', // Tue
  '2026-12-09T15:00:00Z', // Wed (FIXED_NOW)
  '2026-12-10T14:00:00Z', // Thu
  '2026-12-11T14:00:00Z', // Fri
  '2026-12-12T14:00:00Z', // Sat
  '2026-12-13T14:00:00Z', // Sun
  '2026-03-08T16:00:00Z', // spring-forward Sunday
  '2026-11-01T16:00:00Z', // fall-back Sunday
  '2027-01-01T05:30:00Z', // Fri 00:30 on New Year's Day
  '2026-12-10T04:30:00Z', // Wed 23:30 Toronto (already Thu in UTC)
];

function blockingOverlaps(data: CampusData, key: 'teacherId' | 'studentId'): string[] {
  const live = Object.values(data.sessions).filter((s) => s.status !== 'cancelled');
  const clashes: string[] = [];
  for (const a of live) {
    for (const b of live) {
      if (a.id < b.id && a[key] === b[key] && intervalsOverlap(a, b)) clashes.push(`${a.id}×${b.id}`);
    }
  }
  return clashes;
}

describe.each(REFERENCE_INSTANTS)('seed at %s', (iso) => {
  const now = new Date(iso);
  const data = seedAt(now);
  const today = torontoDateOf(now);

  it('is structurally valid and within the requested sizes', () => {
    expect(isCampusData(data)).toBe(true);
    expect(Object.keys(data.students)).toHaveLength(12);
    expect(Object.keys(data.teachers)).toHaveLength(3);
    const activeCourses = Object.values(data.courses).filter((c) => c.status === 'active');
    expect(activeCourses.length).toBeGreaterThanOrEqual(7);
    expect(activeCourses.length).toBeLessThanOrEqual(9);
    const sessionCount = Object.keys(data.sessions).length;
    expect(sessionCount).toBeGreaterThanOrEqual(25);
    expect(sessionCount).toBeLessThanOrEqual(35);
    expect(data.settings.seedReferenceDate).toBe(today);
  });

  it('has consistent references between all entities', () => {
    for (const e of Object.values(data.enrolments)) {
      expect(data.students[e.studentId], e.id).toBeDefined();
      expect(data.teachers[e.teacherId], e.id).toBeDefined();
      const course = data.courses[e.courseId];
      expect(course, e.id).toBeDefined();
      expect(data.teachers[e.teacherId]!.languages).toContain(course!.language);
    }
    for (const s of Object.values(data.sessions)) {
      const e = data.enrolments[s.enrolmentId];
      expect(e, s.id).toBeDefined();
      expect([s.studentId, s.teacherId, s.courseId]).toEqual([e!.studentId, e!.teacherId, e!.courseId]);
    }
    for (const r of Object.values(data.rescheduleRequests)) {
      expect(data.sessions[r.sessionId]!.studentId).toBe(r.requestedByStudentId);
    }
    for (const h of Object.values(data.homework)) {
      const s = data.sessions[h.sessionId]!;
      expect([h.studentId, h.teacherId]).toEqual([s.studentId, s.teacherId]);
      expect(s.status).toBe('completed');
    }
    for (const p of Object.values(data.progressEntries)) {
      expect(data.enrolments[p.enrolmentId]!.studentId).toBe(p.studentId);
      for (const r of Object.values(p.ratings)) expect(r >= 1 && r <= 5).toBe(true);
    }
    for (const i of Object.values(data.invoices)) {
      expect(data.enrolments[i.enrolmentId]!.studentId).toBe(i.studentId);
      expect(Number.isSafeInteger(i.amountCents)).toBe(true);
    }
    for (const p of Object.values(data.payments)) {
      expect(data.invoices[p.invoiceId], p.id).toBeDefined();
      expect(p.receivedDate <= today).toBe(true);
    }
    for (const n of Object.values(data.notifications)) {
      if (n.audienceRole === 'teacher') expect(data.teachers[n.recipientId!]).toBeDefined();
      if (n.audienceRole === 'student') expect(data.students[n.recipientId!]).toBeDefined();
      if (n.audienceRole === 'admin') expect(n.recipientId).toBeNull();
    }
  });

  it('has no double-booked teacher or student', () => {
    expect(blockingOverlaps(data, 'teacherId')).toEqual([]);
    expect(blockingOverlaps(data, 'studentId')).toEqual([]);
  });

  it('places every class inside teacher availability with the course duration and an allowed mode', () => {
    for (const s of Object.values(data.sessions)) {
      const course = data.courses[s.courseId]!;
      expect(isWithinAvailability(data.teachers[s.teacherId]!, s), s.id).toBe(true);
      expect(minutesBetween(s.startsAtUtc, s.endsAtUtc)).toBe(course.durationMinutes);
      expect(isModeAllowed(course, s.mode), s.id).toBe(true);
    }
  });

  it('only completes past classes and keeps future classes scheduled', () => {
    for (const s of Object.values(data.sessions)) {
      if (s.status === 'completed') expect(new Date(s.endsAtUtc) <= now, s.id).toBe(true);
      if (torontoDateOf(s.startsAtUtc) > today) expect(s.status, s.id).toBe('scheduled');
    }
  });

  it('uses fictional example.com e-mail addresses and no phone numbers', () => {
    const people = [...Object.values(data.students), ...Object.values(data.teachers)];
    for (const p of people) expect(p.email).toMatch(/^[a-z.]+@example\.com$/);
    expect(JSON.stringify(data)).not.toMatch(/\(\d{3}\)\s?\d{3}-\d{4}|\b\d{3}-\d{3}-\d{4}\b/);
  });

  it('covers every invoice status', () => {
    const statuses = new Set(Object.values(data.invoices).map((i) => invoiceStatus(data, i, today)));
    expect(statuses).toEqual(new Set(['paid', 'open', 'partial', 'overdue']));
  });

  it('provides the Emma Wilson ↔ Sofia Martinez demo journey', () => {
    const enrolment = data.enrolments[SEED_IDS.emmaEnrolment]!;
    expect([enrolment.studentId, enrolment.teacherId, data.courses[enrolment.courseId]!.name]).toEqual([
      SEED_IDS.emma,
      SEED_IDS.sofia,
      'Spanish Fluency A1',
    ]);

    // Completion demo: a separate, already-started class on the previous weekday.
    const completion = data.sessions[SEED_IDS.emmaCompletionSession]!;
    expect(completion.status).toBe('scheduled');
    expect(new Date(completion.startsAtUtc) < now).toBe(true);
    expect(torontoDateOf(completion.startsAtUtc)).toBe(previousWeekday(today));

    // Reschedule demo: an upcoming class at least two days ahead…
    const upcoming = data.sessions[SEED_IDS.emmaRescheduleSession]!;
    expect(upcoming.id).not.toBe(completion.id);
    expect(upcoming.status).toBe('scheduled');
    expect(diffIsoDates(today, torontoDateOf(upcoming.startsAtUtc))).toBeGreaterThanOrEqual(2);

    // …with a guaranteed free alternative (day +4, 15:00 — Sofia has no classes that day).
    const start = torontoWallTimeToUtcOrThrow(addDaysToIsoDate(today, 4), '15:00');
    const free = checkSessionSlot(
      data,
      { ...upcoming, startsAtUtc: start, endsAtUtc: addMinutes(start, 60), excludeSessionId: upcoming.id },
      { now },
    );
    expect(free).toEqual({ ok: true, value: { warnings: [] } });

    expect(invoiceStatus(data, data.invoices[SEED_IDS.emmaOpenInvoice]!, today)).toBe('open');
    expect(
      Object.values(data.progressEntries).filter((p) => p.studentId === SEED_IDS.emma).length,
    ).toBeGreaterThanOrEqual(3);
    expect(
      Object.values(data.homework).some((h) => h.studentId === SEED_IDS.emma && h.status === 'assigned'),
    ).toBe(true);
  });

  it('keeps the pending reschedule request approvable and the reminder invoice unpaid', () => {
    const request = data.rescheduleRequests[SEED_IDS.pendingRequest]!;
    const session = data.sessions[request.sessionId]!;
    const check = checkSessionSlot(
      data,
      {
        ...session,
        startsAtUtc: request.proposedStartsAtUtc,
        endsAtUtc: request.proposedEndsAtUtc,
        excludeSessionId: session.id,
      },
      { now },
    );
    expect(check.ok).toBe(true);
    expect(invoiceStatus(data, data.invoices[SEED_IDS.reminderInvoice]!, today)).toBe('overdue');
  });
});

describe('seed determinism', () => {
  it('produces identical data for the same clock', () => {
    expect(seedAt('2026-12-09T15:00:00Z')).toEqual(seedAt('2026-12-09T15:00:00Z'));
  });

  it('produces the same records for any time on the same Toronto date', () => {
    const morning = seedAt('2026-12-09T12:00:00Z');
    const evening = seedAt('2026-12-10T03:00:00Z'); // 22:00 Toronto, same date
    expect({ ...morning, settings: null }).toEqual({ ...evening, settings: null });
  });
});
