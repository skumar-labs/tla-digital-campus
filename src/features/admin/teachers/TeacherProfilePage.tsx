import { PersonAvatar } from '@/components/common/PersonAvatar';
import { CalendarPlus, CalendarRange, Clock, GraduationCap, Pencil, UserX, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { PageHeader } from '@/components/common/PageHeader';
import { SessionList } from '@/components/common/SessionList';
import { StatCard } from '@/components/common/StatCard';
import { StudentStatusBadge, TeacherStatusBadge } from '@/components/common/StatusBadges';
import { EmptyState } from '@/components/common/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { fullName } from '@/domain/names';
import { futureScheduledSessionsForTeacher } from '@/domain/teachers';
import { startOfWeekIsoDate, torontoDateOf, torontoRangeUtc } from '@/domain/time';
import { LANGUAGE_LABELS } from '@/domain/types';
import { useCampusData, useNow } from '@/store/hooks';
import { ScheduleClassDialog } from '../sessions/ScheduleClassDialog';
import { SessionDetailDialog } from '../sessions/SessionDetailDialog';
import { AvailabilityEditor } from './AvailabilityEditor';
import { weeklyHours } from './availability';
import { TeacherForm } from './TeacherForm';

export function TeacherProfilePage() {
  const { teacherId = '' } = useParams();
  const data = useCampusData();
  const now = useNow();
  const teacher = data.teachers[teacherId];
  const [editing, setEditing] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);

  const view = useMemo(() => {
    if (!teacher) return null;
    const enrolments = Object.values(data.enrolments).filter(
      (e) => e.teacherId === teacher.id && e.status === 'active',
    );
    const studentIds = [...new Set(enrolments.map((e) => e.studentId))];
    const courseIds = [...new Set(enrolments.map((e) => e.courseId))];
    const upcoming = futureScheduledSessionsForTeacher(data, teacher.id, now);
    const weekStart = startOfWeekIsoDate(torontoDateOf(now));
    const range = torontoRangeUtc(weekStart, 7);
    const thisWeek = Object.values(data.sessions).filter(
      (s) =>
        s.teacherId === teacher.id &&
        s.status !== 'cancelled' &&
        s.startsAtUtc >= range.startUtc &&
        s.startsAtUtc < range.endUtc,
    );
    const weekMinutes = thisWeek.reduce(
      (sum, s) => sum + (new Date(s.endsAtUtc).getTime() - new Date(s.startsAtUtc).getTime()) / 60_000,
      0,
    );
    return { enrolments, studentIds, courseIds, upcoming, thisWeek, weekMinutes };
  }, [data, teacher, now]);

  if (!teacher || !view) {
    return (
      <Card>
        <EmptyState
          icon={UserX}
          title="Teacher not found"
          description="This teacher does not exist in the demo data."
          action={
            <Button asChild variant="secondary">
              <Link to="/admin/teachers">Back to teachers</Link>
            </Button>
          }
        />
      </Card>
    );
  }

  const available = weeklyHours(teacher.availability);

  return (
    <>
      <PageHeader
        leading={<PersonAvatar personId={teacher.id} className="size-12 sm:size-14" />}
        eyebrow={
          <Link to="/admin/teachers" className="underline-offset-4 hover:underline">
            Teachers
          </Link>
        }
        title={fullName(teacher)}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <TeacherStatusBadge status={teacher.status} />
            {teacher.languages.map((l) => (
              <Badge key={l} tone="forest">
                {LANGUAGE_LABELS[l]}
              </Badge>
            ))}
            <span>{teacher.email}</span>
          </span>
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditing(true)}>
              <Pencil aria-hidden />
              Edit details
            </Button>
            {view.enrolments.length > 0 && teacher.status === 'active' && (
              <Button onClick={() => setScheduling(true)}>
                <CalendarPlus aria-hidden />
                Schedule class
              </Button>
            )}
          </>
        }
      />

      <section aria-label="Workload" className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Active students" value={view.studentIds.length} icon={Users} />
        <StatCard label="Courses taught" value={view.courseIds.length} icon={GraduationCap} />
        <StatCard
          label="Classes this week"
          value={view.thisWeek.length}
          hint={`${Math.round((view.weekMinutes / 60) * 10) / 10} h teaching`}
          icon={CalendarRange}
        />
        <StatCard
          label="Weekly availability"
          value={`${available} h`}
          hint={
            available > 0
              ? `${Math.round((view.weekMinutes / 60 / available) * 100)}% booked this week`
              : 'No working hours set'
          }
          icon={Clock}
        />
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Weekly availability</CardTitle>
              <CardDescription>
                Toronto time. Classes are booked inside these windows unless the admin confirms an override.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <AvailabilityEditor key={teacher.availability.map((w) => w.id).join()} teacher={teacher} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Upcoming classes</CardTitle>
              <CardDescription>{view.upcoming.length} scheduled. Select one for details.</CardDescription>
            </CardHeader>
            <SessionList
              sessions={view.upcoming.slice(0, 10)}
              data={data}
              now={now}
              show="student"
              onSelect={(s) => setSessionId(s.id)}
              emptyTitle="No upcoming classes"
            />
          </Card>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Qualifications and bio</CardTitle>
            </CardHeader>
            <CardContent className="pt-2 text-sm">
              {teacher.bio || <span className="text-muted-foreground">Not recorded.</span>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Assigned students</CardTitle>
            </CardHeader>
            {view.enrolments.length === 0 ? (
              <EmptyState title="No active students" description="Assign students through a new enrolment." />
            ) : (
              <ul className="divide-y divide-border">
                {view.enrolments.map((e) => {
                  const student = data.students[e.studentId];
                  return (
                    <li key={e.id} className="flex items-start justify-between gap-2 px-5 py-3 text-sm">
                      <div className="min-w-0">
                        {student ? (
                          <Link
                            className="font-medium text-forest underline-offset-4 hover:underline"
                            to={`/admin/students/${student.id}`}
                          >
                            {fullName(student)}
                          </Link>
                        ) : (
                          'Unknown student'
                        )}
                        <p className="text-muted-foreground">{data.courses[e.courseId]?.name}</p>
                      </div>
                      {student && <StudentStatusBadge status={student.status} />}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Edit teacher</DialogTitle>
            <DialogDescription>
              Changes appear immediately in the persona switcher and dashboards.
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <TeacherForm
              teacher={teacher}
              onCancel={() => setEditing(false)}
              onSaved={() => setEditing(false)}
            />
          )}
        </DialogContent>
      </Dialog>
      <ScheduleClassDialog open={scheduling} onOpenChange={setScheduling} teacherId={teacher.id} />
      <SessionDetailDialog sessionId={sessionId} onOpenChange={(o) => !o && setSessionId(null)} />
    </>
  );
}
