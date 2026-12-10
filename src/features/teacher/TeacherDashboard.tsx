import { CalendarDays, ClipboardCheck, ClipboardList, Users } from 'lucide-react';
import { useMemo } from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { SessionList } from '@/components/common/SessionList';
import { StatCard } from '@/components/common/StatCard';
import { Badge } from '@/components/ui/badge';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { teacherOverview } from '@/domain/metrics';
import { formatToronto } from '@/domain/time';
import { useCampusData, useClock, usePersona } from '@/store/hooks';

export function TeacherDashboard() {
  const data = useCampusData();
  const teacherId = usePersona((s) => s.teacherId);
  const now = useClock().now();
  const nowMinute = Math.floor(now.getTime() / 60_000);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- recompute per minute, not per render
  const overview = useMemo(() => teacherOverview(data, teacherId, now), [data, teacherId, nowMinute]);
  const teacher = data.teachers[teacherId];
  if (!teacher) return null;

  return (
    <>
      <PageHeader
        eyebrow={formatToronto(now, 'EEEE, MMMM d')}
        title={`Good to see you, ${teacher.firstName}`}
        description="Your classes and students for the selected teacher persona."
      />

      <section aria-label="Key figures" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Classes today"
          value={overview.todaySessions.length}
          icon={CalendarDays}
          to="/teacher/schedule"
        />
        <StatCard
          label="Awaiting completion"
          value={overview.awaitingCompletion.length}
          icon={ClipboardList}
          to="/teacher/schedule"
          emphasis={overview.awaitingCompletion.length > 0 ? 'warning' : undefined}
        />
        <StatCard
          label="Homework to review"
          value={overview.homeworkToReview}
          icon={ClipboardCheck}
          to="/teacher/homework"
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
            emptyTitle="No classes today"
          />
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Awaiting completion</CardTitle>
              <Badge tone="gold">Completion arrives in Phase 3</Badge>
            </div>
            <CardDescription>Classes that have started but have no attendance or notes yet.</CardDescription>
          </CardHeader>
          <SessionList
            sessions={overview.awaitingCompletion}
            data={data}
            now={now}
            show="student"
            emptyTitle="All caught up"
            emptyDescription="Every past class has been completed."
          />
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle>Coming up</CardTitle>
            <CardDescription>Your next classes after today.</CardDescription>
          </CardHeader>
          <SessionList
            sessions={overview.upcomingSessions}
            data={data}
            now={now}
            show="student"
            emptyTitle="No upcoming classes"
          />
        </Card>
      </div>
    </>
  );
}
