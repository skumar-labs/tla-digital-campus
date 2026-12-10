import { AlertTriangle } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SessionList } from '@/components/common/SessionList';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { classesLeftOutsideAvailability, type AvailabilityWindowInput } from '@/domain/teachers';
import { WEEKDAY_LABELS } from '@/domain/time';
import { AvailabilityEditor } from '@/features/admin/teachers/AvailabilityEditor';
import { WEEK_ORDER, weeklyHours } from '@/features/admin/teachers/availability';
import { formatSessionRange } from '@/lib/format';
import { useCampusData, useCampusService, useNow, usePersona } from '@/store/hooks';

/** The teacher edits their own weekly hours; classes that would be stranded block the save. */
export function TeacherAvailabilityPage() {
  const data = useCampusData();
  const now = useNow();
  const service = useCampusService();
  const teacherId = usePersona((s) => s.teacherId);
  const teacher = data.teachers[teacherId];
  if (!teacher) return null;

  const upcoming = Object.values(data.sessions)
    .filter(
      (s) =>
        s.teacherId === teacherId &&
        s.status === 'scheduled' &&
        new Date(s.startsAtUtc).getTime() > now.getTime(),
    )
    .sort((a, b) => a.startsAtUtc.localeCompare(b.startsAtUtc));

  const preview = (windows: AvailabilityWindowInput[]) => {
    const affected = classesLeftOutsideAvailability(data, teacher, windows, now);
    if (affected.length === 0) {
      return (
        <p role="status" className="rounded-md border border-success/30 bg-success-soft p-3 text-sm">
          No booked lessons are affected by these changes.
        </p>
      );
    }
    return (
      <div role="alert" className="rounded-md border border-warning/40 bg-warning-soft p-3 text-sm">
        <p className="flex items-center gap-2 font-medium">
          <AlertTriangle className="size-4 text-warning" aria-hidden />
          {affected.length} booked lesson{affected.length === 1 ? '' : 's'} would fall outside these hours
        </p>
        <p className="mt-1">
          Ask the academy to move these lessons first, or keep the hours that cover them.
        </p>
        <ul className="mt-2 list-disc pl-5" aria-label="Affected lessons">
          {affected.map((s) => {
            const student = data.students[s.studentId];
            return (
              <li key={s.id}>
                {formatSessionRange(s.startsAtUtc, s.endsAtUtc)} ·{' '}
                {student ? `${student.firstName} ${student.lastName}` : 'Student'}
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  return (
    <>
      <PageHeader
        title="Availability"
        description="Your weekly working hours in Toronto time (ET). The academy books lessons inside these hours; students can only propose new times inside them."
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[3fr_2fr]">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Weekly hours</CardTitle>
            <CardDescription>
              Changes are checked against your booked lessons before they are saved. The academy is notified
              of changes.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AvailabilityEditor
              key={teacher.availability.map((w) => w.id).join()}
              teacher={teacher}
              save={(windows) => service.updateMyAvailability(windows)}
              preview={preview}
            />
          </CardContent>
        </Card>
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Current week at a glance</CardTitle>
              <CardDescription>{weeklyHours(teacher.availability)} hours per week</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-1.5 text-sm">
                {WEEK_ORDER.map((d) => {
                  const ws = teacher.availability
                    .filter((w) => w.weekday === d)
                    .sort((a, b) => a.start.localeCompare(b.start));
                  return (
                    <div key={d} className="contents">
                      <dt className="text-muted-foreground">{WEEKDAY_LABELS[d]}</dt>
                      <dd>{ws.length ? ws.map((w) => `${w.start}–${w.end}`).join(', ') : 'Unavailable'}</dd>
                    </div>
                  );
                })}
              </dl>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Booked lessons</CardTitle>
              <CardDescription>Upcoming lessons your hours must keep covering.</CardDescription>
            </CardHeader>
            <SessionList
              sessions={upcoming.slice(0, 8)}
              data={data}
              now={now}
              show="student"
              emptyTitle="No upcoming lessons"
            />
          </Card>
        </div>
      </div>
    </>
  );
}
