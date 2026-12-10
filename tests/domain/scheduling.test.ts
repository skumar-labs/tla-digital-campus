import { describe, expect, it } from 'vitest';
import { SEED_IDS } from '@/data/seed';
import {
  buildWeeklyOccurrences,
  checkSessionSlot,
  findConflicts,
  isWithinAvailability,
} from '@/domain/scheduling';
import { addMinutes, torontoTimeOf, torontoWallTimeToUtcOrThrow } from '@/domain/time';
import type { CampusData } from '@/domain/types';
import { FIXED_NOW, seedAt } from '../helpers';

// FIXED_NOW is Wednesday 2026-12-09, 10:00 Toronto.
const emmaSlot = (data: CampusData, date: string, time: string, minutes = 60) => {
  const enrolment = data.enrolments[SEED_IDS.emmaEnrolment]!;
  const startsAtUtc = torontoWallTimeToUtcOrThrow(date, time);
  return {
    teacherId: enrolment.teacherId,
    studentId: enrolment.studentId,
    courseId: enrolment.courseId,
    enrolmentId: enrolment.id,
    mode: 'online' as const,
    startsAtUtc,
    endsAtUtc: addMinutes(startsAtUtc, minutes),
  };
};

describe('buildWeeklyOccurrences', () => {
  it('keeps 18:00 Toronto wall-clock time across the fall-back transition', () => {
    const result = buildWeeklyOccurrences('2026-10-21', '18:00', 4, 60);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.map((o) => o.date)).toEqual(['2026-10-21', '2026-10-28', '2026-11-04', '2026-11-11']);
    expect(result.value.map((o) => torontoTimeOf(o.startsAtUtc))).toEqual([
      '18:00',
      '18:00',
      '18:00',
      '18:00',
    ]);
    // UTC hour shifts by one hour after DST ends (EDT → EST).
    expect(result.value[1]!.startsAtUtc).toBe('2026-10-28T22:00:00.000Z');
    expect(result.value[2]!.startsAtUtc).toBe('2026-11-04T23:00:00.000Z');
  });

  it('keeps wall-clock time across the spring-forward transition', () => {
    const result = buildWeeklyOccurrences('2026-03-01', '18:00', 2, 90);
    expect(result.ok && result.value.map((o) => o.startsAtUtc)).toEqual([
      '2026-03-01T23:00:00.000Z',
      '2026-03-08T22:00:00.000Z',
    ]);
  });

  it('fails the whole series when one occurrence falls in a DST gap', () => {
    const result = buildWeeklyOccurrences('2026-03-01', '02:30', 3, 60);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('NONEXISTENT_TIME');
  });

  it('enforces 1–8 occurrences and a positive duration', () => {
    expect(buildWeeklyOccurrences('2026-12-10', '12:00', 0, 60).ok).toBe(false);
    expect(buildWeeklyOccurrences('2026-12-10', '12:00', 9, 60).ok).toBe(false);
    expect(buildWeeklyOccurrences('2026-12-10', '12:00', 8, 60).ok).toBe(true);
    expect(buildWeeklyOccurrences('2026-12-10', '12:00', 2, 0).ok).toBe(false);
  });
});

describe('checkSessionSlot', () => {
  const data = seedAt();
  const opts = { now: FIXED_NOW };

  it('accepts a free slot inside availability (Sunday 2026-12-13 15:00 — Sofia is free on day +4)', () => {
    const result = checkSessionSlot(data, emmaSlot(data, '2026-12-13', '15:00'), opts);
    expect(result).toEqual({ ok: true, value: { warnings: [] } });
  });

  it('rejects a slot that overlaps the teacher’s existing class', () => {
    // Emma's reschedule-demo class is day +3 at 12:00; Mei's class with Sofia is day +2 at 14:00.
    const result = checkSessionSlot(data, emmaSlot(data, '2026-12-11', '14:30'), opts);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('CONFLICT');
      expect(result.error.details?.[0]).toMatch(/^Teacher already has a class/);
    }
  });

  it('allows touching endpoints (back-to-back classes)', () => {
    // Mei's class is 14:00–15:00 on day +2; 15:00–16:00 touches it.
    expect(checkSessionSlot(data, emmaSlot(data, '2026-12-11', '15:00'), opts).ok).toBe(true);
  });

  it('ignores the session being moved when excludeSessionId is given', () => {
    const own = data.sessions[SEED_IDS.emmaRescheduleSession]!;
    const input = {
      ...emmaSlot(data, '2026-12-12', '12:00'),
      startsAtUtc: own.startsAtUtc,
      endsAtUtc: own.endsAtUtc,
    };
    expect(checkSessionSlot(data, input, opts).ok).toBe(false);
    expect(checkSessionSlot(data, { ...input, excludeSessionId: own.id }, opts).ok).toBe(true);
  });

  it('rejects past times, wrong durations and disallowed modes', () => {
    expect(checkSessionSlot(data, emmaSlot(data, '2026-12-08', '12:00'), opts)).toMatchObject({
      ok: false,
      error: { code: 'IN_PAST' },
    });
    expect(checkSessionSlot(data, emmaSlot(data, '2026-12-13', '15:00', 45), opts)).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION' },
    });
    const aisha = data.enrolments['enr-aisha-es-b1']!; // B1 Professional is online-only
    const start = torontoWallTimeToUtcOrThrow('2026-12-13', '15:00');
    const result = checkSessionSlot(
      data,
      {
        teacherId: aisha.teacherId,
        studentId: aisha.studentId,
        courseId: aisha.courseId,
        enrolmentId: aisha.id,
        mode: 'inPerson',
        startsAtUtc: start,
        endsAtUtc: addMinutes(start, 60),
      },
      opts,
    );
    expect(result).toMatchObject({ ok: false, error: { code: 'VALIDATION' } });
  });

  it('rejects an unqualified or inactive teacher', () => {
    const slot = { ...emmaSlot(data, '2026-12-13', '15:00'), teacherId: 'tch-daniel-okafor' };
    expect(checkSessionSlot(data, slot, opts)).toMatchObject({ ok: false, error: { code: 'VALIDATION' } });
    const inactive: CampusData = {
      ...data,
      teachers: {
        ...data.teachers,
        [SEED_IDS.sofia]: { ...data.teachers[SEED_IDS.sofia]!, status: 'inactive' },
      },
    };
    expect(checkSessionSlot(inactive, emmaSlot(data, '2026-12-13', '15:00'), opts).ok).toBe(false);
  });

  it('rejects outside availability unless the admin override is used, then warns', () => {
    const late = emmaSlot(data, '2026-12-14', '20:00'); // Monday; Sofia works until 19:00
    expect(checkSessionSlot(data, late, opts)).toMatchObject({
      ok: false,
      error: { code: 'OUTSIDE_AVAILABILITY' },
    });
    const overridden = checkSessionSlot(data, late, { ...opts, allowOutsideAvailability: true });
    expect(overridden.ok).toBe(true);
    if (overridden.ok) expect(overridden.value.warnings).toHaveLength(1);
  });

  it('never lets the override bypass a double-booking', () => {
    const clash = emmaSlot(data, '2026-12-11', '14:30');
    expect(checkSessionSlot(data, clash, { ...opts, allowOutsideAvailability: true }).ok).toBe(false);
  });
});

describe('isWithinAvailability / findConflicts', () => {
  const data = seedAt();
  const sofia = data.teachers[SEED_IDS.sofia]!;
  it('requires the whole slot to fit one window', () => {
    const start = torontoWallTimeToUtcOrThrow('2026-12-14', '18:30');
    expect(isWithinAvailability(sofia, { startsAtUtc: start, endsAtUtc: addMinutes(start, 30) })).toBe(true);
    expect(isWithinAvailability(sofia, { startsAtUtc: start, endsAtUtc: addMinutes(start, 60) })).toBe(false);
  });
  it('ignores cancelled sessions', () => {
    const cancelled = data.sessions['ses-hannah-02']!;
    expect(cancelled.status).toBe('cancelled');
    expect(findConflicts(data, cancelled, undefined).map((s) => s.id)).not.toContain(cancelled.id);
  });
});
