import { ChevronLeft, ChevronRight, ClipboardList } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { PageHeader } from '@/components/common/PageHeader';
import { SessionList } from '@/components/common/SessionList';
import { EmptyState } from '@/components/common/states';
import { WeekGrid } from '@/components/common/WeekCalendar';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label, NativeSelect } from '@/components/ui/input';
import { fullName } from '@/domain/names';
import { isIsoDate, startOfWeekIsoDate, torontoDateOf, torontoRangeUtc } from '@/domain/time';
import type { ClassSession } from '@/domain/types';
import { groupByDay, weekDays } from '@/lib/calendar';
import { formatIsoDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useCampusData, useNow, usePersona } from '@/store/hooks';
import { TeacherSessionDialog } from '../sessions/TeacherSessionDialog';

const STATUS_OPTIONS = {
  scheduled: 'Upcoming',
  awaiting: 'Awaiting completion',
  completed: 'Completed',
  cancelled: 'Cancelled',
} as const;
type StatusFilter = keyof typeof STATUS_OPTIONS | '';

function isAwaiting(s: ClassSession, now: Date): boolean {
  return s.status === 'scheduled' && new Date(s.startsAtUtc).getTime() <= now.getTime();
}

function matchesStatus(s: ClassSession, status: StatusFilter, now: Date): boolean {
  if (!status) return true;
  if (status === 'awaiting') return isAwaiting(s, now);
  if (status === 'scheduled') return s.status === 'scheduled' && !isAwaiting(s, now);
  return s.status === status;
}

/** The selected teacher's lessons only, in week or agenda form. Teachers cannot move or cancel classes. */
export function TeacherSchedulePage() {
  const data = useCampusData();
  const now = useNow();
  const teacherId = usePersona((s) => s.teacherId);
  const today = torontoDateOf(now);
  const [params, setParams] = useSearchParams();

  const weekParam = params.get('week');
  const weekStart = startOfWeekIsoDate(weekParam && isIsoDate(weekParam) ? weekParam : today);
  const rawStatus = params.get('status') ?? '';
  const status: StatusFilter = rawStatus in STATUS_OPTIONS ? (rawStatus as StatusFilter) : '';
  const studentId = params.get('student') ?? '';
  const courseId = params.get('course') ?? '';
  const view = params.get('view') === 'agenda' ? 'agenda' : 'week';
  const lessonId = params.get('lesson');
  const completeNow = params.get('complete') === '1';

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true });
  };

  const mine = Object.values(data.sessions).filter((s) => s.teacherId === teacherId);
  const filtered = mine
    .filter(
      (s) =>
        matchesStatus(s, status, now) &&
        (!studentId || s.studentId === studentId) &&
        (!courseId || s.courseId === courseId),
    )
    .sort((a, b) => a.startsAtUtc.localeCompare(b.startsAtUtc));
  // "Awaiting completion" spans weeks: it is a task list, not a calendar slice.
  const allWeeks = status === 'awaiting';
  const days = weekDays(weekStart);
  const range = torontoRangeUtc(weekStart, 7);
  const sessions = allWeeks
    ? filtered
    : filtered.filter((s) => s.startsAtUtc >= range.startUtc && s.startsAtUtc < range.endUtc);
  const byDay = groupByDay(sessions, days);
  const awaitingCount = mine.filter((s) => isAwaiting(s, now)).length;

  const studentOptions = [...new Set(mine.map((s) => s.studentId))]
    .map((id) => data.students[id])
    .filter((s) => s !== undefined)
    .sort((a, b) => fullName(a).localeCompare(fullName(b)));
  const courseOptions = [...new Set(mine.map((s) => s.courseId))]
    .map((id) => data.courses[id])
    .filter((c) => c !== undefined)
    .sort((a, b) => a.name.localeCompare(b.name));
  const weekLabel = `${formatIsoDate(days[0]!, 'MMM d')} – ${formatIsoDate(days[6]!, 'MMM d, yyyy')}`;
  const open = (s: ClassSession) => update({ lesson: s.id, complete: null });

  const agenda = (
    <div className="flex flex-col gap-4">
      {days.map((d) => (
        <Card key={d}>
          <h3
            className={cn(
              'border-b border-border px-5 py-2.5 text-sm font-semibold',
              d === today && 'text-forest',
            )}
          >
            {formatIsoDate(d, 'EEEE, MMMM d')}
            {d === today && <span className="ml-2 text-xs font-medium">(today)</span>}
          </h3>
          <SessionList
            sessions={byDay.get(d) ?? []}
            data={data}
            now={now}
            show="student"
            onSelect={open}
            emptyTitle="No lessons"
          />
        </Card>
      ))}
    </div>
  );

  return (
    <>
      <PageHeader
        title="My schedule"
        description="Your lessons in Toronto time (ET). Select a lesson for details or to complete it. The academy schedules, moves and cancels classes."
      />

      {awaitingCount > 0 && status !== 'awaiting' && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/40 bg-warning-soft px-4 py-3 text-sm">
          <span className="flex items-center gap-2">
            <ClipboardList className="size-4 text-warning" aria-hidden />
            {awaitingCount} lesson{awaitingCount === 1 ? '' : 's'} awaiting completion
          </span>
          <Button size="sm" variant="secondary" onClick={() => update({ status: 'awaiting' })}>
            Show lessons to complete
          </Button>
        </div>
      )}

      <Card className="mb-4 flex flex-col gap-3 p-4">
        {!allWeeks && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1">
              <Button
                variant="secondary"
                size="icon"
                aria-label="Previous week"
                onClick={() => update({ week: addWeek(weekStart, -7) })}
              >
                <ChevronLeft aria-hidden />
              </Button>
              <Button variant="secondary" size="sm" onClick={() => update({ week: null })}>
                Today
              </Button>
              <Button
                variant="secondary"
                size="icon"
                aria-label="Next week"
                onClick={() => update({ week: addWeek(weekStart, 7) })}
              >
                <ChevronRight aria-hidden />
              </Button>
              <h2 className="ml-2 text-base font-semibold" aria-live="polite">
                {weekLabel}
              </h2>
            </div>
            <div
              className="hidden items-center gap-1 rounded-md border border-border p-0.5 md:flex"
              role="group"
              aria-label="View"
            >
              {(['week', 'agenda'] as const).map((v) => (
                <Button
                  key={v}
                  size="sm"
                  variant={view === v ? 'default' : 'ghost'}
                  aria-pressed={view === v}
                  onClick={() => update({ view: v === 'week' ? null : v })}
                >
                  {v === 'week' ? 'Week' : 'Agenda'}
                </Button>
              ))}
            </div>
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sch-status">Status</Label>
            <NativeSelect id="sch-status" value={status} onChange={(e) => update({ status: e.target.value })}>
              <option value="">All statuses</option>
              {Object.entries(STATUS_OPTIONS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sch-student">Student</Label>
            <NativeSelect
              id="sch-student"
              value={studentId}
              onChange={(e) => update({ student: e.target.value })}
            >
              <option value="">All my students</option>
              {studentOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {fullName(s)}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sch-course">Course</Label>
            <NativeSelect
              id="sch-course"
              value={courseId}
              onChange={(e) => update({ course: e.target.value })}
            >
              <option value="">All my courses</option>
              {courseOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <p role="status" aria-live="polite">
            {sessions.length} lesson{sessions.length === 1 ? '' : 's'}{' '}
            {allWeeks ? 'awaiting completion' : 'this week'}
          </p>
          {(status || studentId || courseId) && (
            <Button
              variant="link"
              size="sm"
              onClick={() => update({ status: null, student: null, course: null })}
            >
              Clear filters
            </Button>
          )}
        </div>
      </Card>

      {allWeeks ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Lessons awaiting completion</CardTitle>
            <CardDescription>
              Started lessons with no attendance or notes yet, across all weeks.
            </CardDescription>
          </CardHeader>
          <SessionList
            sessions={sessions}
            data={data}
            now={now}
            show="student"
            onSelect={open}
            emptyTitle="All caught up"
            emptyDescription="Every lesson that has started is completed."
          />
        </Card>
      ) : (
        <>
          {sessions.length === 0 && (
            <Card className="mb-4">
              <EmptyState title="No lessons match" description="Try another week or clear the filters." />
            </Card>
          )}
          {view === 'agenda' ? (
            agenda
          ) : (
            <>
              <div className="md:hidden">{agenda}</div>
              <WeekGrid
                days={days}
                byDay={byDay}
                today={today}
                data={data}
                now={now}
                showTeacher={false}
                onSelect={open}
              />
            </>
          )}
        </>
      )}

      <TeacherSessionDialog
        sessionId={lessonId}
        startCompleting={completeNow}
        onOpenChange={(o) => !o && update({ lesson: null, complete: null })}
      />
    </>
  );
}

function addWeek(weekStart: string, days: number): string {
  const d = new Date(`${weekStart}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
