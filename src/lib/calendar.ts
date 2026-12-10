import { addDaysToIsoDate, torontoDateOf } from '@/domain/time';
import type { ClassSession, IsoDate } from '@/domain/types';

/** The seven Toronto dates of the week starting at `weekStart`. */
export function weekDays(weekStart: IsoDate): IsoDate[] {
  return Array.from({ length: 7 }, (_, i) => addDaysToIsoDate(weekStart, i));
}

export function groupByDay(sessions: ClassSession[], days: IsoDate[]): Map<IsoDate, ClassSession[]> {
  const grouped = new Map<IsoDate, ClassSession[]>();
  for (const day of days)
    grouped.set(
      day,
      sessions.filter((s) => torontoDateOf(s.startsAtUtc) === day),
    );
  return grouped;
}
