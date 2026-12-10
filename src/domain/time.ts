import { formatInTimeZone } from 'date-fns-tz';
import { fail, ok, type Result } from './result';
import type { IsoDate, IsoInstant, WallTime, Weekday } from './types';

/**
 * Toronto time utilities.
 *
 * Every function here is independent of the host machine's time zone: wall
 * times are converted with explicit America/Toronto offsets, and date-only
 * arithmetic is done on UTC calendar dates.
 */

export const ACADEMY_TIME_ZONE = 'America/Toronto';

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const HOUR_MS = 3_600_000;
export const MINUTE_MS = 60_000;
export const DAY_MS = 24 * HOUR_MS;

const offsetFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: ACADEMY_TIME_ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

/**
 * Toronto's UTC offset (ms, negative west of UTC) at an instant, read from
 * the platform's Intl time zone data.
 *
 * Note: date-fns-tz 3.2.0 `getTimezoneOffset` returned wrong offsets at DST
 * boundaries in our tests, so it is deliberately not used here.
 */
export function torontoOffsetMs(instantMs: number): number {
  const parts: Record<string, number> = {};
  for (const p of offsetFormatter.formatToParts(new Date(instantMs))) {
    if (p.type !== 'literal') parts[p.type] = Number(p.value);
  }
  const asUtc = Date.UTC(
    parts.year!,
    parts.month! - 1,
    parts.day!,
    parts.hour!,
    parts.minute!,
    parts.second!,
  );
  return asUtc - Math.floor(instantMs / 1000) * 1000;
}

export function isIsoDate(value: string): boolean {
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const probe = new Date(Date.UTC(y, mo - 1, d));
  return probe.getUTCFullYear() === y && probe.getUTCMonth() === mo - 1 && probe.getUTCDate() === d;
}

export function isWallTime(value: string): boolean {
  return TIME_RE.test(value);
}

/** Minutes since midnight for an `HH:mm` wall time. */
export function wallTimeToMinutes(time: WallTime): number {
  const m = TIME_RE.exec(time);
  if (!m) throw new Error(`Invalid wall time "${time}"`);
  return Number(m[1]) * 60 + Number(m[2]);
}

export function minutesToWallTime(minutes: number): WallTime {
  const h = Math.floor(minutes / 60);
  const mi = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
}

function parseIsoDate(date: IsoDate): [number, number, number] {
  const m = DATE_RE.exec(date);
  if (!m || !isIsoDate(date)) throw new Error(`Invalid date "${date}"`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** Calendar arithmetic on date-only values (no time zone involved). */
export function addDaysToIsoDate(date: IsoDate, days: number): IsoDate {
  const [y, mo, d] = parseIsoDate(date);
  const next = new Date(Date.UTC(y, mo - 1, d + days));
  return next.toISOString().slice(0, 10);
}

export function weekdayOfIsoDate(date: IsoDate): Weekday {
  const [y, mo, d] = parseIsoDate(date);
  return new Date(Date.UTC(y, mo - 1, d)).getUTCDay() as Weekday;
}

/** Whole days from `a` to `b` (positive when b is later). */
export function diffIsoDates(a: IsoDate, b: IsoDate): number {
  const [ay, am, ad] = parseIsoDate(a);
  const [by, bm, bd] = parseIsoDate(b);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / DAY_MS);
}

/** Monday of the Toronto week containing `date`. */
export function startOfWeekIsoDate(date: IsoDate): IsoDate {
  const weekday = weekdayOfIsoDate(date);
  const sinceMonday = (weekday + 6) % 7;
  return addDaysToIsoDate(date, -sinceMonday);
}

export function startOfMonthIsoDate(date: IsoDate): IsoDate {
  return `${date.slice(0, 7)}-01`;
}

export function addMonthsToIsoDate(date: IsoDate, months: number): IsoDate {
  const [y, mo, d] = parseIsoDate(date);
  const target = new Date(Date.UTC(y, mo - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

/**
 * Converts a Toronto wall-clock time on a date to a UTC instant.
 * Rejects times that do not exist (spring-forward gap) or occur twice
 * (fall-back overlap), because storing either would be ambiguous.
 */
export function torontoWallTimeToUtc(date: IsoDate, time: WallTime): Result<IsoInstant> {
  if (!isIsoDate(date)) return fail('VALIDATION', `"${date}" is not a valid date.`);
  if (!isWallTime(time)) return fail('VALIDATION', `"${time}" is not a valid time (use HH:mm).`);

  const [y, mo, d] = parseIsoDate(date);
  const minutes = wallTimeToMinutes(time);
  const naive = Date.UTC(y, mo - 1, d, Math.floor(minutes / 60), minutes % 60);

  // The offset either side of the date covers both possible offsets on a transition day.
  const offsets = new Set([torontoOffsetMs(naive - 12 * HOUR_MS), torontoOffsetMs(naive + 12 * HOUR_MS)]);
  // A candidate is valid when Toronto's offset at that instant maps it back to the wall time.
  const candidates = [...offsets]
    .map((offset) => naive - offset)
    .filter((instant) => torontoOffsetMs(instant) === naive - instant);

  if (candidates.length === 0) {
    return fail(
      'NONEXISTENT_TIME',
      `${time} on ${date} does not exist in Toronto because clocks move forward for daylight saving time. Choose a different time.`,
    );
  }
  if (candidates.length > 1) {
    return fail(
      'AMBIGUOUS_TIME',
      `${time} on ${date} occurs twice in Toronto because clocks move back for daylight saving time. Choose a different time.`,
    );
  }
  return ok(new Date(candidates[0]!).toISOString());
}

/** Like torontoWallTimeToUtc but throws; for trusted inputs such as seeds. */
export function torontoWallTimeToUtcOrThrow(date: IsoDate, time: WallTime): IsoInstant {
  const result = torontoWallTimeToUtc(date, time);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

export function toInstant(value: Date | IsoInstant): Date {
  return typeof value === 'string' ? new Date(value) : value;
}

/** The Toronto calendar date of an instant. */
export function torontoDateOf(instant: Date | IsoInstant): IsoDate {
  return formatInTimeZone(toInstant(instant), ACADEMY_TIME_ZONE, 'yyyy-MM-dd');
}

/** The Toronto wall-clock time of an instant. */
export function torontoTimeOf(instant: Date | IsoInstant): WallTime {
  return formatInTimeZone(toInstant(instant), ACADEMY_TIME_ZONE, 'HH:mm');
}

/** Formats an instant in Toronto time with a date-fns pattern. */
export function formatToronto(instant: Date | IsoInstant, pattern: string): string {
  return formatInTimeZone(toInstant(instant), ACADEMY_TIME_ZONE, pattern);
}

/** Half-open UTC range [start, end) covering a Toronto calendar day. */
export function torontoDayRangeUtc(date: IsoDate): { startUtc: IsoInstant; endUtc: IsoInstant } {
  // Toronto DST transitions happen at 02:00, so midnight always exists once.
  return {
    startUtc: torontoWallTimeToUtcOrThrow(date, '00:00'),
    endUtc: torontoWallTimeToUtcOrThrow(addDaysToIsoDate(date, 1), '00:00'),
  };
}

/** Half-open UTC range covering `days` Toronto days starting at `startDate`. */
export function torontoRangeUtc(
  startDate: IsoDate,
  days: number,
): { startUtc: IsoInstant; endUtc: IsoInstant } {
  return {
    startUtc: torontoWallTimeToUtcOrThrow(startDate, '00:00'),
    endUtc: torontoWallTimeToUtcOrThrow(addDaysToIsoDate(startDate, days), '00:00'),
  };
}

export function addMinutes(instant: IsoInstant, minutes: number): IsoInstant {
  return new Date(new Date(instant).getTime() + minutes * MINUTE_MS).toISOString();
}

export function minutesBetween(startUtc: IsoInstant, endUtc: IsoInstant): number {
  return Math.round((new Date(endUtc).getTime() - new Date(startUtc).getTime()) / MINUTE_MS);
}

/** Half-open interval overlap: touching endpoints do not overlap. */
export function intervalsOverlap(
  a: { startsAtUtc: IsoInstant; endsAtUtc: IsoInstant },
  b: { startsAtUtc: IsoInstant; endsAtUtc: IsoInstant },
): boolean {
  const aStart = new Date(a.startsAtUtc).getTime();
  const aEnd = new Date(a.endsAtUtc).getTime();
  const bStart = new Date(b.startsAtUtc).getTime();
  const bEnd = new Date(b.endsAtUtc).getTime();
  return aStart < bEnd && bStart < aEnd;
}

export const WEEKDAY_LABELS: Record<Weekday, string> = {
  0: 'Sunday',
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
};
