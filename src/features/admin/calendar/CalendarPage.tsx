import { CalendarPlus, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { PageHeader } from '@/components/common/PageHeader';
import { SessionList } from '@/components/common/SessionList';
import { EmptyState } from '@/components/common/states';
import { WeekGrid } from '@/components/common/WeekCalendar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label, NativeSelect } from '@/components/ui/input';
import { fullName } from '@/domain/names';
import {
  addDaysToIsoDate,
  isIsoDate,
  startOfWeekIsoDate,
  torontoDateOf,
  torontoRangeUtc,
} from '@/domain/time';
import { LANGUAGE_LABELS, LANGUAGES } from '@/domain/types';
import { groupByDay, weekDays } from '@/lib/calendar';
import { formatIsoDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useCampusData, useNow } from '@/store/hooks';
import { ScheduleClassDialog } from '../sessions/ScheduleClassDialog';
import { SessionDetailDialog } from '../sessions/SessionDetailDialog';

const STATUS_LABELS = { scheduled: 'Scheduled', completed: 'Completed', cancelled: 'Cancelled' } as const;

export function CalendarPage() {
  const data = useCampusData();
  const now = useNow();
  const today = torontoDateOf(now);
  const [params, setParams] = useSearchParams();
  const [scheduling, setScheduling] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);

  const dateParam = params.get('date');
  const focusDate = dateParam && isIsoDate(dateParam) ? dateParam : null;
  const weekParam = params.get('week');
  const weekStart = startOfWeekIsoDate(focusDate ?? (weekParam && isIsoDate(weekParam) ? weekParam : today));
  const teacherId = params.get('teacher') ?? '';
  const language = params.get('language') ?? '';
  const courseId = params.get('course') ?? '';
  const status = params.get('status') ?? '';
  const view = params.get('view') === 'agenda' ? 'agenda' : 'week';

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true });
  };

  const days = weekDays(weekStart);
  const range = torontoRangeUtc(weekStart, 7);
  const sessions = Object.values(data.sessions)
    .filter((s) => {
      const course = data.courses[s.courseId];
      return (
        s.startsAtUtc >= range.startUtc &&
        s.startsAtUtc < range.endUtc &&
        (!teacherId || s.teacherId === teacherId) &&
        (!courseId || s.courseId === courseId) &&
        (!language || course?.language === language) &&
        (!status || s.status === status) &&
        (!focusDate || torontoDateOf(s.startsAtUtc) === focusDate)
      );
    })
    .sort((a, b) => a.startsAtUtc.localeCompare(b.startsAtUtc));
  const byDay = groupByDay(sessions, days);

  const teachers = Object.values(data.teachers).sort((a, b) => a.lastName.localeCompare(b.lastName));
  const courses = Object.values(data.courses)
    .filter((c) => !language || c.language === language)
    .sort((a, b) => a.name.localeCompare(b.name));
  const weekLabel = `${formatIsoDate(days[0]!, 'MMM d')} – ${formatIsoDate(days[6]!, 'MMM d, yyyy')}`;

  const agenda = (
    <div className="flex flex-col gap-4">
      {days
        .filter((d) => !focusDate || d === focusDate)
        .map((d) => {
          const list = byDay.get(d) ?? [];
          return (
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
                sessions={list}
                data={data}
                now={now}
                show="both"
                onSelect={(s) => setSessionId(s.id)}
                emptyTitle="No classes"
              />
            </Card>
          );
        })}
    </div>
  );

  return (
    <>
      <PageHeader
        title="Calendar"
        description="All classes in Toronto time. Select a class to view, reschedule or cancel it."
        actions={
          <Button onClick={() => setScheduling(true)}>
            <CalendarPlus aria-hidden />
            Schedule class
          </Button>
        }
      />

      <Card className="mb-4 flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            <Button
              variant="secondary"
              size="icon"
              aria-label="Previous week"
              onClick={() => update({ week: addDaysToIsoDate(weekStart, -7), date: null })}
            >
              <ChevronLeft aria-hidden />
            </Button>
            <Button variant="secondary" size="sm" onClick={() => update({ week: null, date: null })}>
              Today
            </Button>
            <Button
              variant="secondary"
              size="icon"
              aria-label="Next week"
              onClick={() => update({ week: addDaysToIsoDate(weekStart, 7), date: null })}
            >
              <ChevronRight aria-hidden />
            </Button>
            <h2 className="ml-2 text-base font-semibold" aria-live="polite">
              {focusDate ? formatIsoDate(focusDate, 'EEEE, MMMM d, yyyy') : weekLabel}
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
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cal-teacher">Teacher</Label>
            <NativeSelect
              id="cal-teacher"
              value={teacherId}
              onChange={(e) => update({ teacher: e.target.value })}
            >
              <option value="">All teachers</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {fullName(t)}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cal-language">Language</Label>
            <NativeSelect
              id="cal-language"
              value={language}
              onChange={(e) => update({ language: e.target.value, course: null })}
            >
              <option value="">All languages</option>
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {LANGUAGE_LABELS[l]}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cal-course">Course</Label>
            <NativeSelect
              id="cal-course"
              value={courseId}
              onChange={(e) => update({ course: e.target.value })}
            >
              <option value="">All courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cal-status">Status</Label>
            <NativeSelect id="cal-status" value={status} onChange={(e) => update({ status: e.target.value })}>
              <option value="">All statuses</option>
              {Object.entries(STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <p role="status" aria-live="polite">
            {sessions.length} class{sessions.length === 1 ? '' : 'es'}{' '}
            {focusDate ? 'on this day' : 'this week'}
          </p>
          {focusDate && (
            <Button variant="link" size="sm" onClick={() => update({ date: null, week: weekStart })}>
              Show the whole week
            </Button>
          )}
        </div>
      </Card>

      {sessions.length === 0 && (
        <Card className="mb-4">
          <EmptyState
            title="No classes match"
            description="Try another week or clear the filters."
            action={
              <Button variant="secondary" onClick={() => setScheduling(true)}>
                Schedule class
              </Button>
            }
          />
        </Card>
      )}

      {view === 'agenda' || focusDate ? (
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
            showTeacher
            onSelect={(s) => setSessionId(s.id)}
          />
        </>
      )}

      <ScheduleClassDialog
        open={scheduling}
        onOpenChange={setScheduling}
        teacherId={teacherId || undefined}
      />
      <SessionDetailDialog sessionId={sessionId} onOpenChange={(o) => !o && setSessionId(null)} />
    </>
  );
}
