import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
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
import { Input, Textarea } from '@/components/ui/input';
import {
  checkStudentProposal,
  proposedSlot,
  REASON_MAX,
  REASON_MIN,
  suggestRescheduleSlots,
} from '@/domain/learning';
import { fullName } from '@/domain/names';
import { describeSessionTime } from '@/domain/scheduling';
import { torontoDateOf, torontoWallTimeToUtc, WEEKDAY_LABELS } from '@/domain/time';
import type { ClassSession, IsoInstant } from '@/domain/types';
import { fieldAria } from '@/lib/fieldAria';
import { cn } from '@/lib/utils';
import { WEEK_ORDER } from '@/features/admin/teachers/availability';
import { useCampusData, useCampusService, useNow } from '@/store/hooks';

const MANUAL = 'manual';

/**
 * Student asks for a new time: suggested free slots or a manual time inside
 * the teacher's hours, a reason, then a review step. The class itself only
 * moves if the academy approves.
 */
export function RescheduleDialog({
  session,
  open,
  onOpenChange,
}: {
  session: ClassSession;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        {open && <RescheduleForm session={session} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function RescheduleForm({ session, onDone }: { session: ClassSession; onDone: () => void }) {
  const data = useCampusData();
  const now = useNow();
  const service = useCampusService();
  const teacher = data.teachers[session.teacherId];
  const course = data.courses[session.courseId];
  const [suggestions] = useState(() => suggestRescheduleSlots(data, session, now));
  const [choice, setChoice] = useState<string>(suggestions[0]?.startsAtUtc ?? MANUAL);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [reason, setReason] = useState('');
  const [step, setStep] = useState<'choose' | 'review'>('choose');
  const [attempted, setAttempted] = useState(false);
  const { run, pending, error } = useCommand();

  // Resolve the chosen start, then check it with the same rule the command uses.
  let proposed: IsoInstant | null = null;
  let timeError: string | undefined;
  if (choice !== MANUAL) proposed = choice;
  else if (date && time) {
    const converted = torontoWallTimeToUtc(date, time);
    if (converted.ok) proposed = converted.value;
    else timeError = converted.error.message;
  } else timeError = 'Choose a date and a start time.';
  if (proposed) {
    const check = checkStudentProposal(data, session, proposed, now);
    if (!check.ok) timeError = [check.error.message, ...(check.error.details ?? [])].join(' ');
  }
  const reasonError =
    reason.trim().length < REASON_MIN
      ? `Give a short reason (at least ${REASON_MIN} characters).`
      : undefined;
  const showTimeError = choice === MANUAL && (attempted || (!!date && !!time)) ? timeError : undefined;
  const hours = teacher
    ? WEEK_ORDER.map((d) => ({
        day: WEEKDAY_LABELS[d],
        windows: teacher.availability
          .filter((w) => w.weekday === d)
          .sort((a, b) => a.start.localeCompare(b.start))
          .map((w) => `${w.start}–${w.end}`),
      })).filter((d) => d.windows.length > 0)
    : [];

  if (step === 'review' && proposed) {
    const slot = proposedSlot(session, proposed);
    return (
      <>
        <DialogHeader>
          <DialogTitle>Review your request</DialogTitle>
          <DialogDescription>
            {course?.name ?? 'Class'} with {teacher ? fullName(teacher) : 'your teacher'}. Times are Toronto
            time.
          </DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-1 gap-3 rounded-md border border-border p-4 text-sm sm:grid-cols-[1fr_auto_1fr] sm:items-center">
          <div>
            <dt className="text-muted-foreground">Current time</dt>
            <dd className="font-medium">{describeSessionTime(session)}</dd>
          </div>
          <ArrowRight className="hidden size-4 text-muted-foreground sm:block" aria-hidden />
          <div>
            <dt className="text-muted-foreground">Requested time</dt>
            <dd className="font-medium text-forest">{describeSessionTime(slot)}</dd>
          </div>
          <div className="sm:col-span-3">
            <dt className="text-muted-foreground">Reason</dt>
            <dd className="whitespace-pre-line">{reason.trim()}</dd>
          </div>
        </dl>
        <p className="text-sm text-muted-foreground">
          Your class stays at its current time until the academy approves. You will get a notification either
          way.
        </p>
        <DomainErrorAlert error={error} />
        <DialogFooter>
          <Button variant="secondary" onClick={() => setStep('choose')} disabled={pending}>
            Back
          </Button>
          <Button
            disabled={pending}
            onClick={() =>
              void run(
                () =>
                  service.requestReschedule({
                    sessionId: session.id,
                    proposedStartsAtUtc: proposed,
                    reason,
                  }),
                { onSuccess: onDone },
              )
            }
          >
            {pending ? 'Sending…' : 'Send request'}
          </Button>
        </DialogFooter>
      </>
    );
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        setAttempted(true);
        if (!timeError && !reasonError && proposed) setStep('review');
      }}
    >
      <DialogHeader>
        <DialogTitle>Request a new time</DialogTitle>
        <DialogDescription>
          Currently {describeSessionTime(session)} (Toronto time). New times must fit{' '}
          {teacher ? `${teacher.firstName}’s` : 'your teacher’s'} working hours and keep the same length.
        </DialogDescription>
      </DialogHeader>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">Choose a new time</legend>
        {suggestions.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No free times found in the next two weeks. Enter a time below.
          </p>
        )}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {suggestions.map((s) => (
            <label
              key={s.startsAtUtc}
              className={cn(
                'flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-sm',
                'has-[:checked]:border-forest has-[:checked]:bg-forest-soft has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
              )}
            >
              <input
                type="radio"
                name="slot"
                value={s.startsAtUtc}
                checked={choice === s.startsAtUtc}
                onChange={() => setChoice(s.startsAtUtc)}
                className="accent-forest"
              />
              {describeSessionTime(s)}
            </label>
          ))}
          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-sm has-[:checked]:border-forest has-[:checked]:bg-forest-soft has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
            <input
              type="radio"
              name="slot"
              value={MANUAL}
              checked={choice === MANUAL}
              onChange={() => setChoice(MANUAL)}
              className="accent-forest"
            />
            Another time
          </label>
        </div>
        {choice !== MANUAL && attempted && timeError && (
          <p role="alert" className="text-sm font-medium text-danger">
            {timeError} Choose another time.
          </p>
        )}
      </fieldset>

      {choice === MANUAL && (
        <div className="flex flex-col gap-3 rounded-md border border-border p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Date" htmlFor="rr-date" required>
              <Input
                {...fieldAria('rr-date', showTimeError)}
                type="date"
                min={torontoDateOf(now)}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </Field>
            <Field label="Start time" htmlFor="rr-time" required>
              <Input
                {...fieldAria('rr-time', showTimeError)}
                type="time"
                step={900}
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </Field>
          </div>
          {showTimeError ? (
            <p id="rr-date-error" role="alert" className="text-sm font-medium text-danger">
              {showTimeError}
            </p>
          ) : (
            date &&
            time &&
            proposed && (
              <p role="status" className="text-sm font-medium text-success">
                Available: {describeSessionTime(proposedSlot(session, proposed))}
              </p>
            )
          )}
          {hours.length > 0 && (
            <div className="text-xs text-muted-foreground">
              <p className="font-medium text-foreground">{teacher?.firstName}’s working hours</p>
              <ul className="mt-1 grid grid-cols-1 gap-x-4 sm:grid-cols-2">
                {hours.map((h) => (
                  <li key={h.day}>
                    {h.day}: {h.windows.join(', ')}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <Field
        label="Reason"
        htmlFor="rr-reason"
        required
        error={attempted ? reasonError : undefined}
        hint="Shared with the academy."
      >
        <Textarea
          {...fieldAria('rr-reason', attempted ? reasonError : undefined, true)}
          value={reason}
          maxLength={REASON_MAX}
          rows={3}
          onChange={(e) => setReason(e.target.value)}
        />
      </Field>

      <DialogFooter>
        <Button type="button" variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit">Review request</Button>
      </DialogFooter>
    </form>
  );
}
