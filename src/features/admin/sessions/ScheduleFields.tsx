import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { Field } from '@/components/common/Field';
import { Input, NativeSelect } from '@/components/ui/input';
import { MAX_WEEKLY_OCCURRENCES } from '@/domain/scheduling';
import type { PlannedOccurrence } from '@/domain/sessions';
import type { CourseFormat, SessionMode } from '@/domain/types';
import { formatIsoDate, formatTime } from '@/lib/format';
import { SESSION_MODE_LABELS, modesFor } from '../labels';

export interface ScheduleDraft {
  startDate: string;
  time: string;
  count: number;
  mode: SessionMode;
}

/** Date, time, repeat and format inputs shared by the schedule dialog and the enrolment wizard. */
export function ScheduleFields({
  idPrefix,
  draft,
  onChange,
  format,
  minDate,
}: {
  idPrefix: string;
  draft: ScheduleDraft;
  onChange: (draft: ScheduleDraft) => void;
  format: CourseFormat | undefined;
  minDate: string;
}) {
  const modes = modesFor(format);
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Field label="First class date" htmlFor={`${idPrefix}-date`} required hint="Toronto date">
        <Input
          id={`${idPrefix}-date`}
          type="date"
          min={minDate}
          value={draft.startDate}
          aria-describedby={`${idPrefix}-date-hint`}
          onChange={(e) => onChange({ ...draft, startDate: e.target.value })}
        />
      </Field>
      <Field label="Start time" htmlFor={`${idPrefix}-time`} required hint="Toronto time (ET)">
        <Input
          id={`${idPrefix}-time`}
          type="time"
          step={900}
          value={draft.time}
          aria-describedby={`${idPrefix}-time-hint`}
          onChange={(e) => onChange({ ...draft, time: e.target.value })}
        />
      </Field>
      <Field label="Repeat" htmlFor={`${idPrefix}-count`}>
        <NativeSelect
          id={`${idPrefix}-count`}
          value={draft.count}
          onChange={(e) => onChange({ ...draft, count: Number(e.target.value) })}
        >
          <option value={1}>One class only</option>
          {Array.from({ length: MAX_WEEKLY_OCCURRENCES - 1 }, (_, i) => i + 2).map((n) => (
            <option key={n} value={n}>
              Weekly · {n} classes
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Format" htmlFor={`${idPrefix}-mode`}>
        <NativeSelect
          id={`${idPrefix}-mode`}
          value={modes.includes(draft.mode) ? draft.mode : modes[0]}
          onChange={(e) => onChange({ ...draft, mode: e.target.value as SessionMode })}
        >
          {modes.map((m) => (
            <option key={m} value={m}>
              {SESSION_MODE_LABELS[m]}
            </option>
          ))}
        </NativeSelect>
      </Field>
    </div>
  );
}

/** Live per-class validation of a proposed schedule. */
export function SchedulePreview({ plan, error }: { plan: PlannedOccurrence[] | null; error: string | null }) {
  if (error) {
    return (
      <p
        role="status"
        className="rounded-md border border-border bg-muted/50 p-3 text-sm text-muted-foreground"
      >
        {error}
      </p>
    );
  }
  if (!plan || plan.length === 0) return null;
  const blocked = plan.filter((p) => p.status === 'blocked').length;
  const outside = plan.filter((p) => p.status === 'needsOverride').length;
  return (
    <div className="rounded-md border border-border">
      <p className="border-b border-border bg-muted/50 px-3 py-2 text-sm font-medium" role="status">
        {blocked > 0
          ? `${blocked} of ${plan.length} classes conflict — nothing will be booked until fixed.`
          : outside > 0
            ? `${outside} of ${plan.length} classes are outside the teacher’s working hours.`
            : `${plan.length} class${plan.length === 1 ? '' : 'es'} ready to book.`}
      </p>
      <ul className="max-h-56 divide-y divide-border overflow-y-auto text-sm">
        {plan.map((p) => (
          <li key={p.startsAtUtc} className="flex items-start gap-2 px-3 py-2">
            {p.status === 'ok' && (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
            )}
            {p.status === 'needsOverride' && (
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            )}
            {p.status === 'blocked' && <XCircle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />}
            <div className="min-w-0">
              <span className="font-medium tabular-nums">
                {formatIsoDate(p.date)} · {formatTime(p.startsAtUtc)}–{formatTime(p.endsAtUtc)}
              </span>
              <span className="sr-only">
                {p.status === 'ok'
                  ? ' — available'
                  : p.status === 'blocked'
                    ? ' — conflict'
                    : ' — needs override'}
              </span>
              {p.messages.length > 0 && (
                <p className={p.status === 'blocked' ? 'text-danger' : 'text-muted-foreground'}>
                  {p.messages.join(' ')}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function OverrideCheckbox({
  id,
  checked,
  onChange,
  label = 'I confirm booking outside the teacher’s usual working hours.',
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
}) {
  return (
    <div className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning-soft p-3 text-sm">
      <input
        id={id}
        type="checkbox"
        className="mt-0.5 size-4 accent-forest"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <label htmlFor={id}>
        {label} <span className="text-muted-foreground">Double-booking is never allowed.</span>
      </label>
    </div>
  );
}
