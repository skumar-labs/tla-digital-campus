import { describe, expect, it } from 'vitest';
import {
  addDaysToIsoDate,
  addMonthsToIsoDate,
  diffIsoDates,
  intervalsOverlap,
  isIsoDate,
  startOfWeekIsoDate,
  torontoDateOf,
  torontoDayRangeUtc,
  torontoTimeOf,
  torontoWallTimeToUtc,
  weekdayOfIsoDate,
} from '@/domain/time';

describe('host time zone guard', () => {
  it('runs tests with the host in UTC so Toronto logic cannot rely on local time', () => {
    expect(new Date('2026-01-01T00:00:00Z').getTimezoneOffset()).toBe(0);
  });
});

describe('torontoWallTimeToUtc', () => {
  it('converts winter (EST, UTC−5) wall time', () => {
    expect(torontoWallTimeToUtc('2026-12-09', '18:00')).toEqual({
      ok: true,
      value: '2026-12-09T23:00:00.000Z',
    });
  });

  it('converts summer (EDT, UTC−4) wall time', () => {
    expect(torontoWallTimeToUtc('2026-07-15', '18:00')).toEqual({
      ok: true,
      value: '2026-07-15T22:00:00.000Z',
    });
  });

  it('rejects a nonexistent spring-forward time (2026-03-08 02:30)', () => {
    const result = torontoWallTimeToUtc('2026-03-08', '02:30');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('NONEXISTENT_TIME');
  });

  it('accepts the times just around the spring-forward gap', () => {
    expect(torontoWallTimeToUtc('2026-03-08', '01:59')).toEqual({
      ok: true,
      value: '2026-03-08T06:59:00.000Z',
    });
    expect(torontoWallTimeToUtc('2026-03-08', '03:00')).toEqual({
      ok: true,
      value: '2026-03-08T07:00:00.000Z',
    });
  });

  it('rejects an ambiguous fall-back time (2026-11-01 01:30)', () => {
    const result = torontoWallTimeToUtc('2026-11-01', '01:30');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('AMBIGUOUS_TIME');
  });

  it('accepts unambiguous times on the fall-back day', () => {
    expect(torontoWallTimeToUtc('2026-11-01', '00:30')).toEqual({
      ok: true,
      value: '2026-11-01T04:30:00.000Z',
    });
    expect(torontoWallTimeToUtc('2026-11-01', '02:00')).toEqual({
      ok: true,
      value: '2026-11-01T07:00:00.000Z',
    });
  });

  it('rejects malformed input', () => {
    expect(torontoWallTimeToUtc('2026-02-30', '10:00').ok).toBe(false);
    expect(torontoWallTimeToUtc('2026-02-10', '24:00').ok).toBe(false);
    expect(torontoWallTimeToUtc('2026-02-10', '9:00').ok).toBe(false);
  });
});

describe('Toronto date helpers', () => {
  it('reads the Toronto date, not the UTC date, late in the evening', () => {
    // 23:30 Toronto on Dec 9 is already Dec 10 in UTC.
    expect(torontoDateOf('2026-12-10T04:30:00.000Z')).toBe('2026-12-09');
    expect(torontoTimeOf('2026-12-10T04:30:00.000Z')).toBe('23:30');
  });

  it('formats instants correctly on both sides of each DST transition', () => {
    expect(torontoTimeOf('2026-11-01T05:30:00Z')).toBe('01:30'); // EDT, first 01:30
    expect(torontoTimeOf('2026-11-01T06:30:00Z')).toBe('01:30'); // EST, second 01:30
    expect(torontoTimeOf('2026-03-08T06:30:00Z')).toBe('01:30'); // EST
    expect(torontoTimeOf('2026-03-08T07:30:00Z')).toBe('03:30'); // EDT (02:xx skipped)
  });

  it('round-trips every 15 minutes across both 2026 transition days', () => {
    for (const date of ['2026-03-08', '2026-11-01']) {
      for (let m = 0; m < 24 * 60; m += 15) {
        const time = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
        const result = torontoWallTimeToUtc(date, time);
        if (result.ok) {
          expect(torontoDateOf(result.value)).toBe(date);
          expect(torontoTimeOf(result.value)).toBe(time);
        } else {
          expect(time.startsWith(date === '2026-03-08' ? '02:' : '01:')).toBe(true);
        }
      }
    }
  });

  it('gives a 23-hour day range on spring-forward day and 25-hour on fall-back day', () => {
    const spring = torontoDayRangeUtc('2026-03-08');
    const fall = torontoDayRangeUtc('2026-11-01');
    const hours = (r: { startUtc: string; endUtc: string }) =>
      (new Date(r.endUtc).getTime() - new Date(r.startUtc).getTime()) / 3_600_000;
    expect(hours(spring)).toBe(23);
    expect(hours(fall)).toBe(25);
  });

  it('does calendar arithmetic without time zones', () => {
    expect(addDaysToIsoDate('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDaysToIsoDate('2026-03-08', 1)).toBe('2026-03-09');
    expect(diffIsoDates('2026-12-01', '2026-12-09')).toBe(8);
    expect(weekdayOfIsoDate('2026-12-09')).toBe(3);
    expect(startOfWeekIsoDate('2026-12-13')).toBe('2026-12-07');
    expect(startOfWeekIsoDate('2026-12-07')).toBe('2026-12-07');
    expect(addMonthsToIsoDate('2026-01-31', 1)).toBe('2026-02-28');
    expect(isIsoDate('2026-02-29')).toBe(false);
    expect(isIsoDate('2028-02-29')).toBe(true);
  });
});

describe('intervalsOverlap', () => {
  const slot = (s: string, e: string) => ({ startsAtUtc: s, endsAtUtc: e });
  it('treats touching endpoints as non-overlapping', () => {
    expect(
      intervalsOverlap(
        slot('2026-12-09T15:00:00Z', '2026-12-09T16:00:00Z'),
        slot('2026-12-09T16:00:00Z', '2026-12-09T17:00:00Z'),
      ),
    ).toBe(false);
  });
  it('detects partial and containing overlaps', () => {
    expect(
      intervalsOverlap(
        slot('2026-12-09T15:00:00Z', '2026-12-09T16:00:00Z'),
        slot('2026-12-09T15:30:00Z', '2026-12-09T16:30:00Z'),
      ),
    ).toBe(true);
    expect(
      intervalsOverlap(
        slot('2026-12-09T15:00:00Z', '2026-12-09T18:00:00Z'),
        slot('2026-12-09T16:00:00Z', '2026-12-09T17:00:00Z'),
      ),
    ).toBe(true);
  });
});
