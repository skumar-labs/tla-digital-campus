import { CalendarDays, ClipboardCheck, ClipboardList, Clock, Users } from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/common/PageHeader';
import { SessionList } from '@/components/common/SessionList';
import { StatCard } from '@/components/common/StatCard';
import { EmptyState } from '@/components/common/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { teacherOverview } from '@/domain/metrics';
import { fullName } from '@/domain/names';
import { formatToronto, torontoDateOf } from '@/domain/time';
import { formatIsoDate } from '@/lib/format';
import { useCampusData, useNow, usePersona } from '@/store/hooks';

/** Teacher home: next lesson, the work waiting on them, and today's lessons. */
export function TeacherDashboard() {
  const data = useCampusData();
  const teacherId = usePersona((s) => s.teacherId);
  const now = useNow();
  const overview = teacherOverview(data, teacherId, now);
  const teacher = data.teachers[teacherId];
  if (!teacher) return null;

  const today = torontoDateOf(now);
  const next = overview.nextSession;
  const nextStudent = next ? data.students[next.studentId] : undefined;
  const nextCourse = next ? data.courses[next.courseId] : undefined;
  const toReview = Object.values(data.homework)
    .filter((h) => h.teacherId === teacherId && h.status === 'submitted')
    .sort((a, b) => (a.submittedAtUtc ?? '').localeCompare(b.submittedAtUtc ?? ''));

  return (
    <>
      <PageHeader
        eyebrow={formatToronto(now, 'EEEE, MMMM d')}
        title={`Good to see you, ${teacher.firstName}`}
        description="Your lessons, students and the work waiting on you. Times are Toronto time (ET)."
        actions={
          <>
            <Button asChild variant="secondary">
              <Link to="/teacher/availability">
                <Clock aria-hidden /> Manage availability
              </Link>
            </Button>
            <Button asChild>
              <Link to="/teacher/schedule">
                <CalendarDays aria-hidden /> My schedule
              </Link>
            </Button>
          </>
        }
      />

      <section aria-label="Key figures" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Lessons today"
          value={overview.todaySessions.length}
          icon={CalendarDays}
          to="/teacher/schedule"
          hint={`${overview.completedThisWeek} completed this week`}
        />
        <StatCard
          label="Awaiting completion"
          value={overview.awaitingCompletion.length}
          icon={ClipboardList}
          to="/teacher/schedule?status=awaiting"
          emphasis={overview.awaitingCompletion.length > 0 ? 'warning' : undefined}
        />
        <StatCard
          label="Homework to review"
          value={overview.homeworkToReview}
          icon={ClipboardCheck}
          to="/teacher/homework?status=submitted"
          hint={
            overview.homeworkOverdue > 0 ? `${overview.homeworkOverdue} overdue with students` : undefined
          }
        />
        <StatCard
          label="My students"
          value={overview.assignedStudentIds.length}
          icon={Users}
          to="/teacher/students"
          hint="Active enrolments"
        />
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle>Next lesson</CardTitle>
          </CardHeader>
          <CardContent>
            {next && nextStudent ? (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-lg font-semibold">
                    {formatToronto(
                      next.startsAtUtc,
                      torontoDateOf(next.startsAtUtc) === today ? "'Today,' h:mm a" : 'EEE MMM d, h:mm a',
                    )}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {fullName(nextStudent)} · {nextCourse?.name ?? 'Course'} ·{' '}
                    {next.mode === 'online' ? 'Online (simulated room)' : 'In person'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="secondary">
                    <Link to={`/teacher/students/${nextStudent.id}`}>Student file</Link>
                  </Button>
                  <Button asChild>
                    <Link to={`/teacher/schedule?lesson=${next.id}`}>View lesson</Link>
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No upcoming lessons are scheduled.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Awaiting completion</CardTitle>
              {overview.awaitingCompletion.length > 0 && (
                <Badge tone="warning">{overview.awaitingCompletion.length} to complete</Badge>
              )}
            </div>
            <CardDescription>Lessons that have started but have no attendance or notes yet.</CardDescription>
          </CardHeader>
          {overview.awaitingCompletion.length === 0 ? (
            <EmptyState title="All caught up" description="Every lesson that has started is completed." />
          ) : (
            <ul className="divide-y divide-border border-t border-border">
              {overview.awaitingCompletion.map((s) => {
                const student = data.students[s.studentId];
                return (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="font-medium">{student ? fullName(student) : 'Student'}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatToronto(s.startsAtUtc, 'EEE MMM d, h:mm a')} · {data.courses[s.courseId]?.name}
                      </p>
                    </div>
                    <Button asChild size="sm">
                      <Link to={`/teacher/schedule?lesson=${s.id}&complete=1`}>Complete lesson</Link>
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Homework to review</CardTitle>
            <CardDescription>Submitted by your students, oldest first.</CardDescription>
          </CardHeader>
          {toReview.length === 0 ? (
            <EmptyState title="Nothing to review" description="Submitted homework will appear here." />
          ) : (
            <ul className="divide-y divide-border border-t border-border">
              {toReview.map((h) => {
                const student = data.students[h.studentId];
                return (
                  <li key={h.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="font-medium">{h.title}</p>
                      <p className="text-sm text-muted-foreground">
                        {student ? fullName(student) : 'Student'} · due {formatIsoDate(h.dueDate, 'MMM d')}
                      </p>
                    </div>
                    <Button asChild size="sm" variant="secondary">
                      <Link to={`/teacher/homework?homework=${h.id}`}>Review</Link>
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Today</CardTitle>
            <CardDescription>Times shown in Toronto time.</CardDescription>
          </CardHeader>
          <SessionList
            sessions={overview.todaySessions}
            data={data}
            now={now}
            show="student"
            emptyTitle="No lessons today"
          />
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Coming up</CardTitle>
            <CardDescription>Your next lessons after today.</CardDescription>
          </CardHeader>
          <SessionList
            sessions={overview.upcomingSessions}
            data={data}
            now={now}
            show="student"
            emptyTitle="No upcoming lessons"
          />
        </Card>
      </div>
    </>
  );
}
