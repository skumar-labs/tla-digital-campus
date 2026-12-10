import { ArrowLeft, CalendarClock, MapPin, Repeat, Video } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/common/PageHeader';
import { HomeworkStatusBadge, RequestStatusBadge } from '@/components/common/StatusBadges';
import { EmptyState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { IN_PERSON_LOCATION } from '@/data/seed';
import { checkRescheduleEligibility, requestsForSession } from '@/domain/learning';
import { fullName } from '@/domain/names';
import { describeSessionTime } from '@/domain/scheduling';
import { formatToronto, minutesBetween } from '@/domain/time';
import { LANGUAGE_LABELS } from '@/domain/types';
import { formatDateTime, formatIsoDate } from '@/lib/format';
import { useCampusData, useNow, usePersona } from '@/store/hooks';
import { SIMULATED_JOIN_NOTE } from '../copy';
import { StudentSessionBadge } from '../StudentBadges';
import { RescheduleDialog } from './RescheduleDialog';

/** One of the student's own classes. Other students' classes are never shown. */
export function StudentClassPage() {
  const { sessionId = '' } = useParams();
  const data = useCampusData();
  const now = useNow();
  const studentId = usePersona((s) => s.studentId);
  const [params, setParams] = useSearchParams();
  const [joinOpen, setJoinOpen] = useState(false);
  const session = data.sessions[sessionId];

  if (!session || session.studentId !== studentId) {
    return (
      <Card>
        <EmptyState
          icon={CalendarClock}
          title="Class not available"
          description="This class does not exist or belongs to another student."
          action={
            <Button asChild variant="secondary">
              <Link to="/student/classes">Back to my classes</Link>
            </Button>
          }
        />
      </Card>
    );
  }

  const course = data.courses[session.courseId];
  const teacher = data.teachers[session.teacherId];
  const requests = requestsForSession(data, session.id);
  const eligibility = checkRescheduleEligibility(data, session, studentId, now);
  const rescheduleOpen = params.get('reschedule') === '1' && eligibility.ok;
  const setReschedule = (open: boolean) => setParams(open ? { reschedule: '1' } : {}, { replace: true });
  const homework = Object.values(data.homework)
    .filter((h) => h.sessionId === session.id && h.studentId === studentId)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const upcomingOnline =
    session.mode === 'online' &&
    session.status === 'scheduled' &&
    new Date(session.endsAtUtc).getTime() > now.getTime();
  const pending = requests.find((r) => r.status === 'pending');

  return (
    <>
      <Link
        to="/student/classes"
        className="mb-3 inline-flex min-h-9 items-center gap-1 text-sm text-forest underline-offset-4 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden /> My classes
      </Link>
      <PageHeader
        eyebrow={formatToronto(session.startsAtUtc, 'EEEE, MMMM d, yyyy')}
        title={course?.name ?? 'Class'}
        description={teacher ? `with ${fullName(teacher)}` : undefined}
        actions={
          eligibility.ok ? (
            <Button onClick={() => setReschedule(true)}>
              <Repeat aria-hidden /> Request reschedule
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle>Class details</CardTitle>
              <StudentSessionBadge session={session} now={now} />
            </div>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">When (Toronto time)</dt>
                <dd className="font-medium">{describeSessionTime(session)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Duration</dt>
                <dd className="font-medium">
                  {minutesBetween(session.startsAtUtc, session.endsAtUtc)} minutes
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Course</dt>
                <dd className="font-medium">
                  {course
                    ? `${LANGUAGE_LABELS[course.language]}${course.level ? ` · ${course.level}` : ''}`
                    : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Teacher</dt>
                <dd className="font-medium">{teacher ? fullName(teacher) : '—'}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-muted-foreground">Format</dt>
                <dd className="font-medium">
                  {session.mode === 'online' ? (
                    <span className="inline-flex flex-wrap items-center gap-2">
                      <Video className="size-4" aria-hidden /> Online · room {session.meetingReference ?? '—'}
                      {upcomingOnline && (
                        <Button size="sm" variant="secondary" onClick={() => setJoinOpen(true)}>
                          Join class (simulated)
                        </Button>
                      )}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2">
                      <MapPin className="size-4" aria-hidden /> In person · {IN_PERSON_LOCATION}
                    </span>
                  )}
                </dd>
              </div>
              {session.status === 'completed' && (
                <div>
                  <dt className="text-muted-foreground">Attendance</dt>
                  <dd className="font-medium">{session.attendance === 'absent' ? 'Missed' : 'Attended'}</dd>
                </div>
              )}
              {session.status === 'cancelled' && (
                <div className="sm:col-span-2">
                  <dt className="text-muted-foreground">Cancelled</dt>
                  <dd className="font-medium">
                    {session.cancelledAtUtc ? `${formatDateTime(session.cancelledAtUtc)} · ` : ''}
                    {session.cancellationReason ?? 'No reason given'}
                  </dd>
                </div>
              )}
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Reschedule</CardTitle>
            <CardDescription>
              {pending
                ? 'Your request is waiting for the academy. The class keeps its current time until then.'
                : eligibility.ok
                  ? 'Need a different time? Ask the academy; the class only moves once approved.'
                  : eligibility.error.message}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {requests.length === 0 ? (
              <p className="text-sm text-muted-foreground">No requests for this class.</p>
            ) : (
              <ul className="flex flex-col gap-3" aria-label="Reschedule requests">
                {requests.map((r) => (
                  <li key={r.id} className="rounded-md border border-border p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">
                        Sent {formatDateTime(r.createdAtUtc)}
                      </span>
                      <RequestStatusBadge status={r.status} />
                    </div>
                    <p className="mt-1">
                      Requested:{' '}
                      <span className="font-medium">
                        {describeSessionTime({
                          startsAtUtc: r.proposedStartsAtUtc,
                          endsAtUtc: r.proposedEndsAtUtc,
                        })}
                      </span>
                    </p>
                    <p className="text-muted-foreground">Reason: {r.reason}</p>
                    {r.decisionNote && (
                      <p className="mt-1">
                        {r.status === 'declined' ? 'Academy’s reason' : 'Academy’s note'}: {r.decisionNote}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {eligibility.ok && (
              <Button variant="secondary" onClick={() => setReschedule(true)}>
                Request a new time
              </Button>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle>Lesson notes</CardTitle>
            <CardDescription>Written by your teacher after the lesson.</CardDescription>
          </CardHeader>
          <CardContent>
            {session.status === 'completed' && session.lessonNotes ? (
              <p className="whitespace-pre-line text-sm">{session.lessonNotes}</p>
            ) : (
              <p className="text-sm text-muted-foreground">
                {session.status === 'cancelled'
                  ? 'This class was cancelled.'
                  : 'Notes appear here after your teacher completes the lesson.'}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Homework from this lesson</CardTitle>
          </CardHeader>
          {homework.length === 0 ? (
            <CardContent>
              <p className="text-sm text-muted-foreground">No homework for this lesson.</p>
            </CardContent>
          ) : (
            <ul className="divide-y divide-border border-t border-border">
              {homework.map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <Link
                      to={`/student/homework?homework=${h.id}`}
                      className="font-medium text-forest underline-offset-4 hover:underline"
                    >
                      {h.title}
                    </Link>
                    <p className="text-xs text-muted-foreground">Due {formatIsoDate(h.dueDate, 'MMM d')}</p>
                  </div>
                  <HomeworkStatusBadge status={h.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {eligibility.ok && (
        <RescheduleDialog session={session} open={rescheduleOpen} onOpenChange={setReschedule} />
      )}
      <Dialog open={joinOpen} onOpenChange={setJoinOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Join class (simulated)</DialogTitle>
            <DialogDescription>
              {course?.name ?? 'Class'} · {describeSessionTime(session)} · room{' '}
              {session.meetingReference ?? '—'}
            </DialogDescription>
          </DialogHeader>
          <p className="rounded-md border border-gold/50 bg-gold-soft p-3 text-sm">{SIMULATED_JOIN_NOTE}</p>
          <DialogFooter>
            <DialogClose asChild>
              <Button>Close</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
