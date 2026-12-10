import { Plus, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { DomainErrorAlert } from '@/components/common/DomainErrorAlert';
import { useCommand } from '@/components/common/useCommand';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect } from '@/components/ui/input';
import { createId } from '@/data/ids';
import { teacherToInput, validateAvailabilityWindows, type AvailabilityWindowInput } from '@/domain/teachers';
import { WEEKDAY_LABELS } from '@/domain/time';
import type { Teacher, Weekday } from '@/domain/types';
import type { ServiceResult } from '@/services/campusService';
import { useCampusService } from '@/store/hooks';
import { WEEK_ORDER, weeklyHours } from './availability';

interface Row extends AvailabilityWindowInput {
  key: string;
}

function toRows(teacher: Teacher): Row[] {
  return [...teacher.availability]
    .sort(
      (a, b) =>
        WEEK_ORDER.indexOf(a.weekday) - WEEK_ORDER.indexOf(b.weekday) || a.start.localeCompare(b.start),
    )
    .map((w) => ({ key: w.id, weekday: w.weekday, start: w.start, end: w.end }));
}

/**
 * Weekly working windows (Toronto time). Overlaps are flagged live; saving is
 * rejected, with the affected classes listed, if a future class would fall
 * outside the new hours.
 */
export function AvailabilityEditor({
  teacher,
  save,
  preview,
}: {
  teacher: Teacher;
  /** Defaults to the admin command; the Teacher Portal passes its own scoped command. */
  save?: (windows: AvailabilityWindowInput[]) => Promise<ServiceResult<Teacher>>;
  /** Optional live preview (e.g. affected bookings) of the unsaved windows. */
  preview?: (windows: AvailabilityWindowInput[]) => ReactNode;
}) {
  const service = useCampusService();
  const [rows, setRows] = useState<Row[]>(() => toRows(teacher));
  const windows = rows.map(({ weekday, start, end }) => ({ weekday, start, end }));
  const persist =
    save ??
    ((w: AvailabilityWindowInput[]) =>
      service.updateTeacher(teacher.id, { ...teacherToInput(teacher), availability: w }));
  const { run, pending, error, clearError } = useCommand();
  const validation = validateAvailabilityWindows(rows);
  const saved = JSON.stringify(toRows(teacher).map(({ key: _k, ...w }) => w));
  const dirty = JSON.stringify(rows.map(({ key: _k, ...w }) => w)) !== saved;

  const update = (key: string, patch: Partial<AvailabilityWindowInput>) => {
    clearError();
    setRows((current) => current.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  return (
    <div className="flex flex-col gap-4">
      {rows.length === 0 ? (
        <p className="rounded-md border border-border bg-muted/50 p-3 text-sm">
          No working hours. The teacher cannot be booked without an admin override.
        </p>
      ) : (
        <ul className="flex flex-col gap-2" aria-label="Availability windows">
          {rows.map((r) => (
            <li
              key={r.key}
              className="grid grid-cols-[1fr_auto] items-end gap-2 sm:grid-cols-[10rem_1fr_1fr_auto]"
            >
              <div className="col-span-2 flex flex-col gap-1 sm:col-span-1">
                <label htmlFor={`avl-day-${r.key}`} className="text-xs text-muted-foreground">
                  Day
                </label>
                <NativeSelect
                  id={`avl-day-${r.key}`}
                  value={r.weekday}
                  onChange={(e) => update(r.key, { weekday: Number(e.target.value) as Weekday })}
                >
                  {WEEK_ORDER.map((d) => (
                    <option key={d} value={d}>
                      {WEEKDAY_LABELS[d]}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:contents">
                <div className="flex flex-col gap-1">
                  <label htmlFor={`avl-start-${r.key}`} className="text-xs text-muted-foreground">
                    From
                  </label>
                  <Input
                    id={`avl-start-${r.key}`}
                    type="time"
                    step={900}
                    value={r.start}
                    onChange={(e) => update(r.key, { start: e.target.value })}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor={`avl-end-${r.key}`} className="text-xs text-muted-foreground">
                    To
                  </label>
                  <Input
                    id={`avl-end-${r.key}`}
                    type="time"
                    step={900}
                    value={r.end}
                    onChange={(e) => update(r.key, { end: e.target.value })}
                  />
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remove ${WEEKDAY_LABELS[r.weekday]} ${r.start}–${r.end}`}
                onClick={() => {
                  clearError();
                  setRows((current) => current.filter((x) => x.key !== r.key));
                }}
              >
                <Trash2 aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {!validation.ok && (
        <div
          role="alert"
          className="rounded-md border border-danger/30 bg-danger-soft p-3 text-sm text-danger"
        >
          <p className="font-medium">{validation.error.message}</p>
          <ul className="mt-1 list-disc pl-4 text-foreground">
            {(validation.error.details ?? []).map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </div>
      )}
      {dirty && validation.ok && preview?.(windows)}
      <DomainErrorAlert error={error} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            clearError();
            setRows((current) => [
              ...current,
              { key: createId('row'), weekday: 1, start: '09:00', end: '17:00' },
            ]);
          }}
        >
          <Plus aria-hidden />
          Add window
        </Button>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground tabular-nums">{weeklyHours(rows)} h / week</span>
          {dirty && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                clearError();
                setRows(toRows(teacher));
              }}
            >
              Discard
            </Button>
          )}
          <Button
            size="sm"
            disabled={!dirty || !validation.ok || pending}
            onClick={() => void run(() => persist(windows))}
          >
            {pending ? 'Saving…' : 'Save availability'}
          </Button>
        </div>
      </div>
    </div>
  );
}
