import { CheckCircle2, MapPin, NotebookPen, Video } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { SessionStatusBadge } from '@/components/common/SessionList';
import { HomeworkStatusBadge } from '@/components/common/StatusBadges';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { IN_PERSON_LOCATION } from '@/data/seed';
import { fullName } from '@/domain/names';
import { checkCompletionEligibility } from '@/domain/teaching';
import { formatToronto, minutesBetween } from '@/domain/time';
import { LANGUAGE_LABELS, type ClassSession } from '@/domain/types';
import { formatSessionRange } from '@/lib/format';
import { useCampusData, useNow, usePersona } from '@/store/hooks';
import { SIMULATED_ROOM_NOTE } from '../copy';
import { CompleteLessonForm } from './CompleteLessonForm';

/**
 * Lesson details for the teacher persona, with the completion workflow.
 * Teachers cannot move or cancel classes; that stays with the academy admin.
 */
export function TeacherSessionDialog({
  sessionId,
  onOpenChange,
  startCompleting = false,
}: {
  sessionId: string | null;
  onOpenChange: (open: boolean) => void;
  /** Open straight on the completion form. */
  startCompleting?: boolean;
}) {
  const data = useCampusData();
  const teacherId = usePersona((s) => s.teacherId);
  const session = sessionId ? data.sessions[sessionId] : undefined;
  const visible = session && session.teacherId === teacherId;
  return (
    <Dialog open={!!sessionId} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        {visible ? (
          <TeacherSessionBody
            key={session.id}
            session={session}
            startCompleting={startCompleting}
            onClose={() => onOpenChange(false)}
          />
        ) : (
          <DialogHeader>
            <DialogTitle>Lesson not available</DialogTitle>
            <DialogDescription>This lesson does not exist or is not assigned to you.</DialogDescription>
          </DialogHeader>
        )}
      </DialogContent>
    </Dialog>
  );
}

function TeacherSessionBody({
  session,
  startCompleting,
  onClose,
}: {
  session: ClassSession;
  startCompleting: boolean;
  onClose: () => void;
}) {
  const data = useCampusData();
  const now = useNow();
  const teacherId = usePersona((s) => s.teacherId);
  const eligibility = checkCompletionEligibility(session, teacherId, now);
  const [completing, setCompleting] = useState(startCompleting && eligibility.ok);
  const course = data.courses[session.courseId];
  const student = data.students[session.studentId];
  const homework = Object.values(data.homework).filter((h) => h.sessionId === session.id);
  const pendingRequest = Object.values(data.rescheduleRequests).some(
    (r) => r.sessionId === session.id && r.status === 'pending',
  );

  if (completing)
    return <CompleteLessonForm session={session} onBack={() => setCompleting(false)} onDone={onClose} />;

  return (
    <>
      <DialogHeader>
        <DialogTitle>{course?.name ?? 'Lesson'}</DialogTitle>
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
              to={`/teacher/students/${student.id}`}
            >
              {fullName(student)}
            </Link>
          ) : (
            'Unknown'
          )}
        </dd>
        <dt className="text-muted-foreground">Language and level</dt>
        <dd>
          {course ? `${LANGUAGE_LABELS[course.language]}${course.level ? ` · ${course.level}` : ''}` : '—'}
        </dd>
        <dt className="text-muted-foreground">Duration</dt>
        <dd>{minutesBetween(session.startsAtUtc, session.endsAtUtc)} minutes</dd>
        <dt className="text-muted-foreground">Format</dt>
        <dd>
          {session.mode === 'online' ? (
            <span className="flex flex-col gap-0.5">
              <span className="flex items-center gap-1.5">
                <Video className="size-4" aria-hidden /> Online · room {session.meetingReference ?? '—'}
              </span>
              <span className="text-xs text-muted-foreground">{SIMULATED_ROOM_NOTE}</span>
            </span>
          ) : (
            <span className="flex items-center gap-1.5">
              <MapPin className="size-4" aria-hidden /> {IN_PERSON_LOCATION}
            </span>
          )}
        </dd>
        {session.status === 'cancelled' && (
          <>
            <dt className="text-muted-foreground">Reason</dt>
            <dd>{session.cancellationReason}</dd>
          </>
        )}
        {session.status === 'completed' && (
          <>
            <dt className="text-muted-foreground">Attendance</dt>
            <dd>
              {session.attendance === 'present'
                ? 'Present'
                : session.attendance === 'absent'
                  ? 'Absent'
                  : 'Not recorded'}
            </dd>
            <dt className="text-muted-foreground">Lesson notes</dt>
            <dd className="whitespace-pre-line">{session.lessonNotes || '—'}</dd>
          </>
        )}
      </dl>
      {pendingRequest && (
        <p className="rounded-md border border-warning/40 bg-warning-soft p-3 text-sm">
          The student has asked the academy to reschedule this lesson. The time changes only if the admin
          approves.
        </p>
      )}
      {homework.length > 0 && (
        <div className="rounded-md border border-border p-3 text-sm">
          <p className="mb-2 font-medium">Homework from this lesson</p>
          <ul className="flex flex-col gap-1.5">
            {homework.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center gap-2">
                <HomeworkStatusBadge status={h.status} />
                <Link
                  className="text-forest underline-offset-4 hover:underline"
                  to={`/teacher/homework?homework=${h.id}`}
                >
                  {h.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <DialogFooter>
        {eligibility.ok ? (
          <Button onClick={() => setCompleting(true)}>
            <CheckCircle2 aria-hidden />
            Complete lesson
          </Button>
        ) : (
          <p className="mr-auto self-center text-xs text-muted-foreground">
            {session.status === 'scheduled'
              ? 'You can complete this lesson once it starts. Only the academy can move or cancel it.'
              : session.status === 'completed'
                ? `Completed${session.completedAtUtc ? ` on ${formatToronto(session.completedAtUtc, 'MMM d, h:mm a')}` : ''}.`
                : 'Cancelled lessons cannot be completed.'}
          </p>
        )}
        {session.status === 'completed' && (
          <Link
            to={`/teacher/homework?assign=${session.id}`}
            className={buttonVariants({ variant: 'secondary' })}
          >
            <NotebookPen aria-hidden />
            Assign homework
          </Link>
        )}
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      </DialogFooter>
    </>
  );
}
