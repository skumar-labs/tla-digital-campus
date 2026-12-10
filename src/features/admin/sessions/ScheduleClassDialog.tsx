import { useMemo, useState } from 'react';
import { DomainErrorAlert } from '@/components/common/DomainErrorAlert';
import { Field } from '@/components/common/Field';
import { useCommand } from '@/components/common/useCommand';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { NativeSelect } from '@/components/ui/input';
import { planSessions } from '@/domain/sessions';
import { addDaysToIsoDate, torontoDateOf } from '@/domain/time';
import { useCampusData, useCampusService, useNow } from '@/store/hooks';
import { activeEnrolments, enrolmentLabel, modesFor } from '../labels';
import { OverrideCheckbox, SchedulePreview, ScheduleFields, type ScheduleDraft } from './ScheduleFields';

/** Schedule one class or a weekly series for an existing active enrolment. */
export function ScheduleClassDialog({
  open,
  onOpenChange,
  studentId,
  teacherId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  studentId?: string;
  teacherId?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        {open && (
          <ScheduleClassForm studentId={studentId} teacherId={teacherId} onDone={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ScheduleClassForm({
  studentId,
  teacherId,
  onDone,
}: {
  studentId?: string;
  teacherId?: string;
  onDone: () => void;
}) {
  const data = useCampusData();
  const service = useCampusService();
  const now = useNow();
  const today = torontoDateOf(now);
  const options = activeEnrolments(data, { studentId, teacherId });
  const [enrolmentId, setEnrolmentId] = useState(options[0]?.id ?? '');
  const enrolment = data.enrolments[enrolmentId];
  const course = enrolment ? data.courses[enrolment.courseId] : undefined;
  const [draft, setDraft] = useState<ScheduleDraft>({
    startDate: addDaysToIsoDate(today, 1),
    time: '10:00',
    count: 1,
    mode: modesFor(course?.format)[0]!,
  });
  const [override, setOverride] = useState(false);
  const { run, pending, error } = useCommand();

  const mode = modesFor(course?.format).includes(draft.mode) ? draft.mode : modesFor(course?.format)[0]!;
  const input = { enrolmentId, ...draft, mode, allowOutsideAvailability: override };
  const plan = useMemo(
    () => (enrolment && draft.startDate && draft.time ? planSessions(data, input, now) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- input is derived from these
    [data, enrolmentId, draft, mode, override, now],
  );
  const planned = plan?.ok ? plan.value : null;
  const blocked = planned?.some((p) => p.status === 'blocked') ?? false;
  const needsOverride = planned?.some((p) => p.status === 'needsOverride') ?? false;
  const canSubmit = !!planned && !blocked && (!needsOverride || override) && !pending;

  async function submit() {
    await run(() => service.scheduleSessions(input), { onSuccess: onDone });
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <DialogHeader>
        <DialogTitle>Schedule class</DialogTitle>
        <DialogDescription>
          Times are in Toronto time. Each class is checked for conflicts and teacher availability before
          anything is saved.
        </DialogDescription>
      </DialogHeader>

      {options.length === 0 ? (
        <p className="rounded-md border border-border bg-muted/50 p-3 text-sm">
          There is no active enrolment to schedule. Create an enrolment first.
        </p>
      ) : (
        <>
          <Field label="Enrolment" htmlFor="schedule-enrolment" required>
            <NativeSelect
              id="schedule-enrolment"
              value={enrolmentId}
              onChange={(e) => {
                setEnrolmentId(e.target.value);
                setOverride(false);
              }}
            >
              {options.map((e) => (
                <option key={e.id} value={e.id}>
                  {enrolmentLabel(data, e)}
                </option>
              ))}
            </NativeSelect>
          </Field>
          {course && (
            <p className="-mt-2 text-xs text-muted-foreground">
              {course.durationMinutes}-minute classes · enrolment starts {enrolment?.startDate}
            </p>
          )}
          <ScheduleFields
            idPrefix="schedule"
            draft={{ ...draft, mode }}
            onChange={(d) => {
              setDraft(d);
              setOverride(false);
            }}
            format={course?.format}
            minDate={today}
          />
          <SchedulePreview plan={planned} error={plan && !plan.ok ? plan.error.message : null} />
          {needsOverride && !blocked && (
            <OverrideCheckbox id="schedule-override" checked={override} onChange={setOverride} />
          )}
          <DomainErrorAlert error={error} />
        </>
      )}

      <DialogFooter>
        <Button variant="secondary" onClick={onDone}>
          Close
        </Button>
        {options.length > 0 && (
          <Button type="submit" disabled={!canSubmit}>
            {pending
              ? 'Scheduling…'
              : planned && planned.length > 1
                ? `Schedule ${planned.length} classes`
                : 'Schedule class'}
          </Button>
        )}
      </DialogFooter>
    </form>
  );
}
