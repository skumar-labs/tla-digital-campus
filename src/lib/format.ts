import { formatToronto, torontoWallTimeToUtcOrThrow } from '@/domain/time';
import type { IsoDate, IsoInstant } from '@/domain/types';

/** Display helpers. Every instant is shown in Toronto time. */

export function formatDateTime(instant: IsoInstant): string {
  return formatToronto(instant, 'EEE, MMM d · h:mm a');
}

export function formatTime(instant: IsoInstant): string {
  return formatToronto(instant, 'h:mm a');
}

export function formatSessionRange(startsAtUtc: IsoInstant, endsAtUtc: IsoInstant): string {
  return `${formatToronto(startsAtUtc, 'EEE, MMM d · h:mm')}–${formatToronto(endsAtUtc, 'h:mm a')}`;
}

/** A date-only value, formatted without any time-zone conversion. */
export function formatIsoDate(date: IsoDate, pattern = 'EEE, MMM d, yyyy'): string {
  return formatToronto(torontoWallTimeToUtcOrThrow(date, '12:00'), pattern);
}

export function formatRelativeTime(instant: IsoInstant, now: Date): string {
  const diffMinutes = Math.round((new Date(instant).getTime() - now.getTime()) / 60_000);
  const abs = Math.abs(diffMinutes);
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  if (abs < 1) return 'just now';
  if (abs < 60) return rtf.format(diffMinutes, 'minute');
  if (abs < 60 * 24) return rtf.format(Math.round(diffMinutes / 60), 'hour');
  if (abs < 60 * 24 * 14) return rtf.format(Math.round(diffMinutes / (60 * 24)), 'day');
  return formatToronto(instant, 'MMM d, yyyy');
}
