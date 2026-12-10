import type { AvailabilityWindowInput } from '@/domain/teachers';
import { wallTimeToMinutes } from '@/domain/time';
import type { Weekday } from '@/domain/types';

/** Monday-first display order. */
export const WEEK_ORDER: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

/** Total working hours per week across windows. */
export function weeklyHours(windows: AvailabilityWindowInput[]): number {
  return (
    windows.reduce((sum, w) => {
      try {
        return sum + Math.max(0, wallTimeToMinutes(w.end) - wallTimeToMinutes(w.start));
      } catch {
        return sum;
      }
    }, 0) / 60
  );
}
