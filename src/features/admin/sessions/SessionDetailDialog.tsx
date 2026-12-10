import { CalendarClock, MapPin, Video } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { DomainErrorAlert } from '@/components/common/DomainErrorAlert';
import { Field } from '@/components/common/Field';
import { SessionStatusBadge } from '@/components/common/SessionList';
import { RequestStatusBadge } from '@/components/common/StatusBadges';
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
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { IN_PERSON_LOCATION } from '@/data/seed';
import { fullName } from '@/domain/names';
import { rescheduleSessionByAdmin } from '@/domain/sessions';
import { torontoDateOf, torontoTimeOf } from '@/domain/time';
import type { ClassSession, SessionMode } from '@/domain/types';
import { formatSessionRange } from '@/lib/format';
import { useCampusData, useCampusService, useNow } from '@/store/hooks';
import { OverrideCheckbox } from './ScheduleFields';
import { SESSION_MODE_LABELS, modesFor, previewContext } from '../labels';

type View = 'details' | 'move' | 'cancel';

/** Class details with admin actions: move (same class ID) and cancel (with reason). */
export function SessionDetailDialog({
  sessionId,
  onOpenChange,
}: {
  sessionId: string | null;
  onOpenChange: (open: boolean) => void;
}) {
  const data = useCampusData();
  const session = sessionId ? data.sessions[sessionId] : undefined;
  return (
    <Dialog open={!!sessionId} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        {session ? (
          <SessionDetailBody key={session.id} session={session} onClose={() => onOpenChange(false)} />
        ) : (
          <DialogHeader>
            <DialogTitle>Class not found</DialogTitle>
            <DialogDescription>This class no longer exists in the demo data.</DialogDescription>
          </DialogHeader>
        )}
      </DialogContent>
    </Dialog>
  );
}

function SessionDetailBody({ session, onClose }: { session: ClassSession; onClose: () => void }) {
  const data = useCampusData();
  const now = useNow();
  const [view, setView] = useState<View>('details');
  const course = data.courses[session.courseId];
  const student = data.students[session.studentId];
  const teacher = data.teachers[session.teacherId];
  const requests = Object.values(data.rescheduleRequests)
    .filter((r) => r.sessionId === session.id)
    .sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc));
  const changeable =
    session.status === 'scheduled' && new Date(session.startsAtUtc).getTime() > now.getTime();

  if (view === 'move')
    return <MoveSessionForm session={session} onBack={() => setView('details')} onDone={onClose} />;
  if (view === 'cancel')
    return (
      <CancelSessionForm
        session={session}
        pendingRequests={requests.filter((r) => r.status === 'pending').length}
        onBack={() => setView('details')}
        onDone={onClose}
      />
    );

  return (
    <>
      <DialogHeader>
        <DialogTitle>{course?.name ?? 'Class'}</DialogTitle>
        <DialogDescription>
          {formatSessionRange(session.startsAtUtc, session.endsAtUtc)} (Toronto time)
        </DialogDescription>
      </DialogHeader>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-muted-foreground">Status</dt>
        <dd>
          <SessionStatusBadge session={session} now={now} />
        </dd>
        <dt className="text-muted-foreground">Student</dt>
        <dd>
          {student ? (
            <Link
              className="text-forest underline-offset-4 hover:underline"
              to={`/admin/students/${student.id}`}
            >
              {fullName(student)}
            </Link>
          ) : (
            'Unknown'
          )}
        </dd>
        <dt className="text-muted-foreground">Teacher</dt>
        <dd>
          {teacher ? (
            <Link
              className="text-forest underline-offset-4 hover:underline"
              to={`/admin/teachers/${teacher.id}`}
            >
              {fullName(teacher)}
            </Link>
          ) : (
            'Unknown'
          )}
        </dd>
        <dt className="text-muted-foreground">Format</dt>
        <dd className="flex items-center gap-1.5">
          {session.mode === 'online' ? (
            <>
              <Video className="size-4" aria-hidden /> Online · simulated room{' '}
              {session.meetingReference ?? '—'}
            </>
          ) : (
            <>
              <MapPin className="size-4" aria-hidden /> {IN_PERSON_LOCATION}
            </>
          )}
        </dd>
        {session.seriesId && (
          <>
            <dt className="text-muted-foreground">Series</dt>
            <dd>Part of a weekly series</dd>
          </>
        )}
        {session.status === 'cancelled' && (
          <>
            <dt className="text-muted-foreground">Reason</dt>
            <dd>{session.cancellationReason}</dd>
          </>
        )}
        {session.status === 'completed' && (
          <>
            <dt className="text-muted-foreground">Attendance</dt>
            <dd className="capitalize">
              {session.attendance === 'notRecorded' ? 'Not recorded' : session.attendance}
            </dd>
            {session.lessonNotes && (
              <>
                <dt className="text-muted-foreground">Notes</dt>
                <dd>{session.lessonNotes}</dd>
              </>
            )}
          </>
        )}
      </dl>
      {requests.length > 0 && (
        <div className="rounded-md border border-border p-3 text-sm">
          <p className="mb-2 font-medium">Reschedule requests</p>
          <ul className="flex flex-col gap-2">
            {requests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2">
                <RequestStatusBadge status={r.status} />
                <span>Proposed {formatSessionRange(r.proposedStartsAtUtc, r.proposedEndsAtUtc)}</span>
                {r.status === 'pending' && (
                  <Link className="text-forest underline-offset-4 hover:underline" to="/admin/requests">
                    Review
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      <DialogFooter>
        {changeable ? (
          <>
            <Button variant="destructive" onClick={() => setView('cancel')}>
              Cancel class
            </Button>
            <Button onClick={() => setView('move')}>
              <CalendarClock aria-hidden />
              Edit or reschedule
            </Button>
          </>
        ) : (
          <p className="mr-auto self-center text-xs text-muted-foreground">
            {session.status === 'scheduled'
              ? 'This class has started; the teacher records attendance and notes in the Teacher Portal.'
              : 'Completed and cancelled classes cannot be changed.'}
          </p>
        )}
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      </DialogFooter>
    </>
  );
}

function MoveSessionForm({
  session,
  onBack,
  onDone,
}: {
  session: ClassSession;
  onBack: () => void;
  onDone: () => void;
}) {
  const data = useCampusData();
  const service = useCampusService();
  const now = useNow();
  const course = data.courses[session.courseId];
  const modes = modesFor(course?.format);
  const [date, setDate] = useState(torontoDateOf(session.startsAtUtc));
  const [time, setTime] = useState(torontoTimeOf(session.startsAtUtc));
  const [mode, setMode] = useState<SessionMode>(session.mode);
  const [override, setOverride] = useState(false);
  const { run, pending, error } = useCommand();
  const input = { sessionId: session.id, date, time, mode, allowOutsideAvailability: override };
  const preview = useMemo(
    () => rescheduleSessionByAdmin(data, previewContext(now), { ...input, allowOutsideAvailability: false }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- input derives from these
    [data, date, time, mode, now],
  );
  const needsOverride = !preview.ok && preview.error.code === 'OUTSIDE_AVAILABILITY';
  const unchanged =
    !preview.ok &&
    preview.error.code === 'VALIDATION' &&
    preview.error.message.startsWith('Choose a different');
  const canSubmit = (preview.ok || (needsOverride && override)) && !pending;

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => service.rescheduleSession(input), { onSuccess: onDone });
      }}
    >
      <DialogHeader>
        <DialogTitle>Edit or reschedule class</DialogTitle>
        <DialogDescription>
          {course?.name} · currently {formatSessionRange(session.startsAtUtc, session.endsAtUtc)}. The class
          keeps its length and identity; pending requests for it are closed.
        </DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field label="Date" htmlFor="move-date" required>
          <Input id="move-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Start time" htmlFor="move-time" required>
          <Input
            id="move-time"
            type="time"
            step={900}
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </Field>
        <Field label="Format" htmlFor="move-mode">
          <NativeSelect id="move-mode" value={mode} onChange={(e) => setMode(e.target.value as SessionMode)}>
            {modes.map((m) => (
              <option key={m} value={m}>
                {SESSION_MODE_LABELS[m]}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      {!preview.ok && !needsOverride && !unchanged && <DomainErrorAlert error={preview.error} />}
      {preview.ok && (
        <p
          role="status"
          className="rounded-md border border-success/30 bg-success-soft p-3 text-sm text-success"
        >
          Available: no conflicts and inside the teacher’s working hours.
        </p>
      )}
      {needsOverride && <OverrideCheckbox id="move-override" checked={override} onChange={setOverride} />}
      <DomainErrorAlert error={error} />
      <DialogFooter>
        <Button variant="secondary" onClick={onBack}>
          Back
        </Button>
        <Button type="submit" disabled={!canSubmit}>
          {pending ? 'Saving…' : 'Save new time'}
        </Button>
      </DialogFooter>
    </form>
  );
}

function CancelSessionForm({
  session,
  pendingRequests,
  onBack,
  onDone,
}: {
  session: ClassSession;
  pendingRequests: number;
  onBack: () => void;
  onDone: () => void;
}) {
  const data = useCampusData();
  const service = useCampusService();
  const [reason, setReason] = useState('');
  const { run, pending, error } = useCommand();
  const course = data.courses[session.courseId];
  const student = data.students[session.studentId];
  const tooShort = reason.trim().length < 3;
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => service.cancelSession(session.id, reason), { onSuccess: onDone });
      }}
    >
      <DialogHeader>
        <DialogTitle>Cancel this class?</DialogTitle>
        <DialogDescription>
          {course?.name} with {student ? fullName(student) : 'the student'},{' '}
          {formatSessionRange(session.startsAtUtc, session.endsAtUtc)}. This cannot be undone. The student and
          teacher get in-app notifications; no refund or credit rules are applied in this demo.
        </DialogDescription>
      </DialogHeader>
      {pendingRequests > 0 && (
        <p className="rounded-md border border-warning/40 bg-warning-soft p-3 text-sm">
          The pending reschedule request for this class will be declined automatically (“Session cancelled”).
        </p>
      )}
      <Field label="Reason" htmlFor="cancel-reason" required hint="Shown to the student and teacher.">
        <Textarea
          id="cancel-reason"
          value={reason}
          maxLength={300}
          aria-describedby="cancel-reason-hint"
          onChange={(e) => setReason(e.target.value)}
        />
      </Field>
      <DomainErrorAlert error={error} />
      <DialogFooter>
        <Button variant="secondary" onClick={onBack}>
          Keep class
        </Button>
        <Button type="submit" variant="destructive" disabled={tooShort || pending}>
          {pending ? 'Cancelling…' : 'Cancel class'}
        </Button>
      </DialogFooter>
    </form>
  );
}
