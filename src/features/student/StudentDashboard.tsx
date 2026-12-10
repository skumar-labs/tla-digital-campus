import { CalendarClock, MessageSquareText, NotebookPen, Receipt } from 'lucide-react';
import { useMemo } from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { SessionList } from '@/components/common/SessionList';
import { StatCard } from '@/components/common/StatCard';
import { EmptyState } from '@/components/common/states';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { studentOverview } from '@/domain/metrics';
import { formatCad } from '@/domain/money';
import { fullName } from '@/domain/names';
import { formatToronto } from '@/domain/time';
import { formatDateTime } from '@/lib/format';
import { useCampusData, useClock, usePersona } from '@/store/hooks';

export function StudentDashboard() {
  const data = useCampusData();
  const studentId = usePersona((s) => s.studentId);
  const now = useClock().now();
  const nowMinute = Math.floor(now.getTime() / 60_000);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- recompute per minute, not per render
  const overview = useMemo(() => studentOverview(data, studentId, now), [data, studentId, nowMinute]);
  const student = data.students[studentId];
  if (!student) return null;
  const next = overview.nextSession;
  const nextTeacher = next ? data.teachers[next.teacherId] : undefined;
  const notes = overview.latestLessonNotes;
  const notesTeacher = notes ? data.teachers[notes.teacherId] : undefined;

  return (
    <>
      <PageHeader
        eyebrow={formatToronto(now, 'EEEE, MMMM d')}
        title={`Hello, ${student.firstName}`}
        description={student.goals}
      />

      <section aria-label="Key figures" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Next class"
          value={next ? formatToronto(next.startsAtUtc, 'EEE h:mm a') : 'None'}
          icon={CalendarClock}
          to="/student/classes"
          hint={
            next
              ? `${data.courses[next.courseId]?.name ?? ''}${nextTeacher ? ` · ${fullName(nextTeacher)}` : ''}`
              : 'No classes booked'
          }
        />
        <StatCard
          label="Homework to do"
          value={overview.homeworkOpen}
          icon={NotebookPen}
          to="/student/homework"
        />
        <StatCard
          label="Balance due"
          value={formatCad(overview.outstandingBalanceCents)}
          icon={Receipt}
          to="/student/payments"
          hint="Across all invoices"
        />
        <StatCard
          label="Feedback received"
          value={overview.homeworkReviewed}
          icon={MessageSquareText}
          to="/student/homework"
          hint="Reviewed homework"
        />
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle>Upcoming classes</CardTitle>
            <CardDescription>Times shown in Toronto time.</CardDescription>
          </CardHeader>
          <SessionList
            sessions={overview.upcomingSessions}
            data={data}
            now={now}
            show="teacher"
            emptyTitle="No upcoming classes"
            emptyDescription="Your academy will schedule classes after enrolment."
          />
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Latest feedback</CardTitle>
          </CardHeader>
          {overview.latestFeedback ? (
            <div className="px-5 pb-5">
              <p className="text-sm font-medium">{overview.latestFeedback.title}</p>
              <blockquote className="mt-2 border-l-2 border-gold pl-3 text-sm text-muted-foreground">
                {overview.latestFeedback.feedback}
              </blockquote>
              {next && (
                <p className="mt-4 text-xs text-muted-foreground">
                  Next class: {formatDateTime(next.startsAtUtc)}
                </p>
              )}
            </div>
          ) : (
            <EmptyState title="No feedback yet" description="Reviewed homework will appear here." />
          )}
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader className="pb-3">
            <CardTitle>Latest lesson notes</CardTitle>
            {notes && (
              <CardDescription>
                {data.courses[notes.courseId]?.name ?? 'Lesson'} ·{' '}
                {formatToronto(notes.startsAtUtc, 'EEE MMM d, h:mm a')}
                {notesTeacher && ` · ${fullName(notesTeacher)}`}
                {notes.attendance === 'absent' && ' · Marked absent'}
              </CardDescription>
            )}
          </CardHeader>
          {notes ? (
            <p className="whitespace-pre-line px-5 pb-5 text-sm">{notes.lessonNotes}</p>
          ) : (
            <EmptyState
              title="No lesson notes yet"
              description="Notes appear here after your teacher completes a lesson."
            />
          )}
        </Card>
      </div>
    </>
  );
}
