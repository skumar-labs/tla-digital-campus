import { MapPin, NotebookPen, Receipt, Video } from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { invoiceStatus } from '@/domain/invoices';
import { checkRescheduleEligibility, pendingRequestFor, studentLearningSummary } from '@/domain/learning';
import { studentOverview } from '@/domain/metrics';
import { formatCad } from '@/domain/money';
import { fullName } from '@/domain/names';
import { describeSessionTime } from '@/domain/scheduling';
import { isHomeworkOverdue, progressHistory, SKILL_LABELS } from '@/domain/teaching';
import { diffIsoDates, formatToronto, minutesBetween, torontoDateOf } from '@/domain/time';
import { SKILLS } from '@/domain/types';
import { formatIsoDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useCampusData, useNow, usePersona } from '@/store/hooks';
import { STUDENT_RUBRIC_NOTE } from './copy';

/** A learning workspace: next lesson, then tasks, then feedback and progress; fees last. */
export function StudentDashboard() {
  const data = useCampusData();
  const studentId = usePersona((s) => s.studentId);
  const now = useNow();
  const student = data.students[studentId];
  if (!student) return null;

  const today = torontoDateOf(now);
  const overview = studentOverview(data, studentId, now);
  const summary = studentLearningSummary(data, studentId, now);
  const next = overview.nextSession;
  const nextCourse = next ? data.courses[next.courseId] : undefined;
  const nextTeacher = next ? data.teachers[next.teacherId] : undefined;
  const nextPending = next ? pendingRequestFor(data, next.id) : undefined;
  const canReschedule = next ? checkRescheduleEligibility(data, next, studentId, now).ok : false;
  const nextStarted = next ? new Date(next.startsAtUtc).getTime() <= now.getTime() : false;
  const todo = Object.values(data.homework)
    .filter((h) => h.studentId === studentId && h.status === 'assigned')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const pendingRequests = Object.values(data.rescheduleRequests).filter(
    (r) => r.requestedByStudentId === studentId && r.status === 'pending',
  );
  const reviewed = Object.values(data.homework)
    .filter((h) => h.studentId === studentId && h.status === 'reviewed' && h.teacherFeedback)
    .sort((a, b) => (b.reviewedAtUtc ?? '').localeCompare(a.reviewedAtUtc ?? ''))[0];
  const latestProgress = progressHistory(data, studentId).at(-1);
  const notes = overview.latestLessonNotes;
  const overdueInvoices = Object.values(data.invoices).filter(
    (i) => i.studentId === studentId && invoiceStatus(data, i, today) === 'overdue',
  ).length;

  return (
    <>
      <PageHeader
        eyebrow={formatToronto(now, 'EEEE, MMMM d')}
        title={`Hello, ${student.firstName}`}
        description={student.goals ? `Your goal: ${student.goals}` : 'Welcome to your learning space.'}
      />

      {/* 1. Next lesson */}
      <section
        aria-labelledby="next-lesson"
        className="rounded-lg bg-forest p-5 text-white shadow-card sm:p-6"
      >
        <h2 id="next-lesson" className="text-xs font-semibold uppercase tracking-wide text-white/75">
          Next lesson
        </h2>
        {next ? (
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="font-serif text-2xl leading-tight">{nextCourse?.name ?? 'Class'}</p>
              <p className="mt-1 text-lg font-medium">
                {torontoDateOf(next.startsAtUtc) === today
                  ? `Today, ${formatToronto(next.startsAtUtc, 'h:mm a')}`
                  : formatToronto(next.startsAtUtc, 'EEEE, MMMM d · h:mm a')}{' '}
                <span className="text-sm font-normal text-white/75">Toronto time</span>
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-white/85">
                {nextTeacher && <span>with {fullName(nextTeacher)}</span>}
                <span>· {minutesBetween(next.startsAtUtc, next.endsAtUtc)} min</span>
                <span className="inline-flex items-center gap-1">
                  ·{' '}
                  {next.mode === 'online' ? (
                    <>
                      <Video className="size-3.5" aria-hidden /> Online
                    </>
                  ) : (
                    <>
                      <MapPin className="size-3.5" aria-hidden /> In person
                    </>
                  )}
                </span>
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {nextStarted && <Badge tone="info">In progress</Badge>}
                {nextPending && (
                  <Badge tone="gold">
                    New time requested:{' '}
                    {describeSessionTime({
                      startsAtUtc: nextPending.proposedStartsAtUtc,
                      endsAtUtc: nextPending.proposedEndsAtUtc,
                    })}
                  </Badge>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {canReschedule && (
                <Button
                  asChild
                  variant="secondary"
                  className="border-white/40 bg-transparent text-white hover:bg-white/10"
                >
                  <Link to={`/student/classes/${next.id}?reschedule=1`}>Request reschedule</Link>
                </Button>
              )}
              <Button asChild className="bg-white text-forest hover:bg-white/90">
                <Link to={`/student/classes/${next.id}`}>View lesson details</Link>
              </Button>
            </div>
          </div>
        ) : (
          <p className="mt-2 text-white/85">
            No lessons are scheduled yet. The academy will add your classes after enrolment.
          </p>
        )}
      </section>

      {/* Learning summary derived from records */}
      <section aria-label="Learning summary" className="mt-4 grid grid-cols-3 gap-3">
        {[
          {
            label: 'Lessons completed',
            value: summary.completedLessons,
            to: '/student/classes?show=previous',
          },
          { label: 'Homework to do', value: summary.homework.assigned, to: '/student/homework' },
          {
            label: 'Feedback received',
            value: summary.homework.reviewed,
            to: '/student/homework?show=reviewed',
          },
        ].map((m) => (
          <Link
            key={m.label}
            to={m.to}
            className="rounded-lg border border-border bg-card p-3 shadow-card transition-colors hover:border-forest/40 focus-visible:outline-2 focus-visible:outline-ring sm:p-4"
          >
            <span className="block text-2xl font-semibold tabular-nums">{m.value}</span>
            <span className="block text-xs text-muted-foreground sm:text-sm">{m.label}</span>
          </Link>
        ))}
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 2. Learning tasks */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Your tasks</CardTitle>
            <CardDescription>Homework due soonest first.</CardDescription>
          </CardHeader>
          {todo.length === 0 && pendingRequests.length === 0 ? (
            <EmptyState
              icon={NotebookPen}
              title="Nothing to do"
              description="New homework will appear here."
            />
          ) : (
            <ul className="divide-y divide-border border-t border-border">
              {todo.map((h) => {
                const late = isHomeworkOverdue(h, today);
                const days = diffIsoDates(today, h.dueDate);
                return (
                  <li key={h.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="font-medium">{h.title}</p>
                      <p
                        className={cn('text-sm', late ? 'font-medium text-danger' : 'text-muted-foreground')}
                      >
                        {late
                          ? `Overdue · was due ${formatIsoDate(h.dueDate, 'MMM d')}`
                          : days === 0
                            ? 'Due today'
                            : days === 1
                              ? 'Due tomorrow'
                              : `Due ${formatIsoDate(h.dueDate, 'EEE MMM d')}`}
                      </p>
                    </div>
                    <Button asChild size="sm">
                      <Link to={`/student/homework?homework=${h.id}`}>Start</Link>
                    </Button>
                  </li>
                );
              })}
              {pendingRequests.map((r) => {
                const session = data.sessions[r.sessionId];
                return (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="font-medium">Reschedule request pending</p>
                      <p className="text-sm text-muted-foreground">
                        {session ? describeSessionTime(session) : 'Class'} → waiting for the academy
                      </p>
                    </div>
                    <Button asChild size="sm" variant="secondary">
                      <Link to={`/student/classes/${r.sessionId}`}>Track</Link>
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* 3. Feedback */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Latest feedback</CardTitle>
            {reviewed && <CardDescription>On “{reviewed.title}”</CardDescription>}
          </CardHeader>
          {reviewed ? (
            <CardContent className="flex flex-col gap-3">
              <blockquote className="border-l-2 border-gold pl-3 text-sm">
                {reviewed.teacherFeedback}
              </blockquote>
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>{reviewed.score !== null ? `Teacher’s mark ${reviewed.score}/100` : ''}</span>
                <Link
                  to={`/student/homework?homework=${reviewed.id}`}
                  className="font-medium text-forest underline-offset-4 hover:underline"
                >
                  Open
                </Link>
              </div>
            </CardContent>
          ) : (
            <EmptyState title="No feedback yet" description="Reviewed homework will appear here." />
          )}
        </Card>

        {/* 3. Progress */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Latest progress check</CardTitle>
            <CardDescription>{STUDENT_RUBRIC_NOTE}</CardDescription>
          </CardHeader>
          {latestProgress ? (
            <CardContent className="flex flex-col gap-3">
              <p className="text-xs text-muted-foreground">{formatIsoDate(latestProgress.date)}</p>
              <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                {SKILLS.map((s) => (
                  <div key={s} className="rounded-md bg-muted/50 px-3 py-2">
                    <dt className="text-xs text-muted-foreground">{SKILL_LABELS[s]}</dt>
                    <dd className="font-semibold tabular-nums">{latestProgress.ratings[s]} / 5</dd>
                  </div>
                ))}
              </dl>
              {latestProgress.nextGoal && (
                <p className="text-sm">
                  <span className="font-medium">Next goal:</span> {latestProgress.nextGoal}
                </p>
              )}
              <Link
                to="/student/progress"
                className="self-start text-sm font-medium text-forest underline-offset-4 hover:underline"
              >
                See all progress
              </Link>
            </CardContent>
          ) : (
            <EmptyState
              title="No progress checks yet"
              description="Your teacher records them after lessons."
            />
          )}
        </Card>

        {/* Lesson notes */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Latest lesson notes</CardTitle>
            {notes && (
              <CardDescription>
                {data.courses[notes.courseId]?.name ?? 'Lesson'} ·{' '}
                {formatToronto(notes.startsAtUtc, 'EEE MMM d, h:mm a')}
                {data.teachers[notes.teacherId] && ` · ${fullName(data.teachers[notes.teacherId]!)}`}
                {notes.attendance === 'absent' && ' · Marked absent'}
              </CardDescription>
            )}
          </CardHeader>
          {notes ? (
            <CardContent className="flex flex-col gap-2">
              <p className="line-clamp-6 whitespace-pre-line text-sm">{notes.lessonNotes}</p>
              <Link
                to={`/student/classes/${notes.id}`}
                className="self-start text-sm font-medium text-forest underline-offset-4 hover:underline"
              >
                Open lesson
              </Link>
            </CardContent>
          ) : (
            <EmptyState
              title="No lesson notes yet"
              description="Notes appear here after your teacher completes a lesson."
            />
          )}
        </Card>
      </div>

      {/* 4. Fees, kept secondary */}
      <Card className="mt-6 flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-3">
          <Receipt className="size-5 text-muted-foreground" aria-hidden />
          <div>
            <p className="text-sm font-medium">
              Balance due: <span className="tabular-nums">{formatCad(overview.outstandingBalanceCents)}</span>
            </p>
            <p className="text-xs text-muted-foreground">
              {overdueInvoices > 0
                ? `${overdueInvoices} invoice${overdueInvoices === 1 ? '' : 's'} past due`
                : 'Payments are recorded by the academy.'}
            </p>
          </div>
        </div>
        <Button asChild variant="secondary" size="sm">
          <Link to="/student/payments">View payments</Link>
        </Button>
      </Card>
    </>
  );
}
