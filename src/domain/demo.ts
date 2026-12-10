import { diffIsoDates, torontoDateOf } from './time';
import type { CampusData, DemoSettings, EntityCollection } from './types';

/** Days between the seed's reference date and today (Toronto). */
export function seedAgeDays(settings: DemoSettings, now: Date): number {
  return diffIsoDates(settings.seedReferenceDate, torontoDateOf(now));
}

export function isSeedStale(settings: DemoSettings, now: Date): boolean {
  return seedAgeDays(settings, now) > settings.staleAfterDays;
}

export const ENTITY_COLLECTIONS: readonly EntityCollection[] = [
  'students',
  'teachers',
  'courses',
  'enrolments',
  'sessions',
  'rescheduleRequests',
  'homework',
  'progressEntries',
  'invoices',
  'payments',
  'notifications',
  'activity',
];

function isRecordOfEntities(value: unknown): boolean {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  return Object.entries(value).every(
    ([key, entity]) =>
      typeof entity === 'object' && entity !== null && (entity as { id?: unknown }).id === key,
  );
}

/**
 * Structural check for persisted data. It does not re-validate every field;
 * it guards against corrupt, truncated or foreign values in LocalStorage.
 */
export function isCampusData(value: unknown): value is CampusData {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  if (!ENTITY_COLLECTIONS.every((key) => isRecordOfEntities(candidate[key]))) return false;
  const settings = candidate.settings as Record<string, unknown> | undefined;
  return (
    typeof settings === 'object' &&
    settings !== null &&
    typeof settings.seedReferenceDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(settings.seedReferenceDate) &&
    typeof settings.seededAtUtc === 'string' &&
    typeof settings.staleAfterDays === 'number'
  );
}
