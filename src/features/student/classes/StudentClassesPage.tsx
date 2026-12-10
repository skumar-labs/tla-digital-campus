import { CalendarClock, MapPin, Video } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { pendingRequestFor, studentLearningSummary } from '@/domain/learning';
import { fullName } from '@/domain/names';
import { formatToronto, torontoDateOf } from '@/domain/time';
import type { CampusData, ClassSession } from '@/domain/types';
import { formatIsoDate, formatTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useCampusData, useNow, usePersona } from '@/store/hooks';
import { StudentSessionBadge } from '../StudentBadges';

const FILTERS = {
  upcoming: 'Upcoming',
  previous: 'Previous',
  cancelled: 'Cancelled',
  all: 'All',
} as const;
type Filter = keyof typeof FILTERS;

function matches(s: ClassSession, filter: Filter, now: Date): boolean {
  const ended = new Date(s.endsAtUtc).getTime() <= now.getTime();
  if (filter === 'upcoming') return s.status === 'scheduled' && !ended;
  if (filter === 'previous') return s.status === 'completed' || (s.status === 'scheduled' && ended);
  if (filter === 'cancelled') return s.status === 'cancelled';
  return true;
}

function ClassRow({ session, data, now }: { session: ClassSession; data: CampusData; now: Date }) {
  const course = data.courses[session.courseId];
  const teacher = data.teachers[session.teacherId];
  const pending = pendingRequestFor(data, session.id);
  return (
    <li className="relative flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-muted/40 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-ring sm:items-center sm:px-5">
      <div className="min-w-0 flex-1">
        <Link
          to={`/student/classes/${session.id}`}
          className="font-medium text-foreground after:absolute after:inset-0 focus-visible:outline-none"
        >
          {course?.name ?? 'Class'}
        </Link>
        <div className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
          <span className="tabular-nums">
            {formatTime(session.startsAtUtc)}–{formatTime(session.endsAtUtc)}
          </span>
          {teacher && <span>· with {fullName(teacher)}</span>}
          <span className="inline-flex items-center gap-1">
            ·{' '}
            {session.mode === 'online' ? (
              <>
                <Video className="size-3.5" aria-hidden /> Online
              </>
            ) : (
              <>
                <MapPin className="size-3.5" aria-hidden /> In person
              </>
            )}
          </span>
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center">
        {pending && <Badge tone="warning">Reschedule requested</Badge>}
        <StudentSessionBadge session={session} now={now} />
      </div>
    </li>
  );
}

/** The student's own classes as a chronological agenda grouped by day. */
export function StudentClassesPage() {
  const data = useCampusData();
  const now = useNow();
  const studentId = usePersona((s) => s.studentId);
  const [params, setParams] = useSearchParams();
  const raw = params.get('show') ?? 'upcoming';
  const filter: Filter = raw in FILTERS ? (raw as Filter) : 'upcoming';
  const today = torontoDateOf(now);

  const mine = Object.values(data.sessions).filter((s) => s.studentId === studentId);
  const counts = Object.fromEntries(
    (Object.keys(FILTERS) as Filter[]).map((f) => [f, mine.filter((s) => matches(s, f, now)).length]),
  ) as Record<Filter, number>;
  // Upcoming reads forwards; everything else newest first.
  const shown = mine
    .filter((s) => matches(s, filter, now))
    .sort((a, b) =>
      filter === 'upcoming'
        ? a.startsAtUtc.localeCompare(b.startsAtUtc)
        : b.startsAtUtc.localeCompare(a.startsAtUtc),
    );
  const groups: { date: string; sessions: ClassSession[] }[] = [];
  for (const s of shown) {
    const date = torontoDateOf(s.startsAtUtc);
    const last = groups.at(-1);
    if (last?.date === date) last.sessions.push(s);
    else groups.push({ date, sessions: [s] });
  }
  const summary = studentLearningSummary(data, studentId, now);

  return (
    <>
      <PageHeader
        title="My classes"
        description="Your lessons in Toronto time (ET). Open a class for details, lesson notes or to ask for a new time."
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Show classes"
          className="inline-flex flex-wrap rounded-md border border-border bg-card p-0.5 shadow-card"
        >
          {(Object.keys(FILTERS) as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setParams(f === 'upcoming' ? {} : { show: f }, { replace: true })}
              className={cn(
                'min-h-9 rounded px-3 py-1.5 text-sm transition-colors',
                filter === f ? 'bg-forest text-white' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {FILTERS[f]} ({counts[f]})
            </button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          {summary.completedLessons} lessons completed · {summary.present} attended
          {summary.absent > 0 && ` · ${summary.absent} missed`}
        </p>
      </div>

      {groups.length === 0 ? (
        <Card>
          <EmptyState
            icon={CalendarClock}
            title={
              filter === 'upcoming' ? 'No upcoming classes' : `No ${FILTERS[filter].toLowerCase()} classes`
            }
            description={
              filter === 'upcoming'
                ? 'The academy schedules your classes after enrolment. They will appear here.'
                : undefined
            }
            action={
              filter !== 'all' ? (
                <Button variant="secondary" onClick={() => setParams({ show: 'all' }, { replace: true })}>
                  Show all classes
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {groups.map((g) => (
            <Card key={g.date}>
              <h2
                className={cn(
                  'border-b border-border px-4 py-2.5 text-sm font-semibold sm:px-5',
                  g.date === today && 'text-forest',
                )}
              >
                {formatIsoDate(g.date, 'EEEE, MMMM d, yyyy')}
                {g.date === today && <span className="ml-2 text-xs font-medium">(today)</span>}
              </h2>
              <ul className="divide-y divide-border">
                {g.sessions.map((s) => (
                  <ClassRow key={s.id} session={s} data={data} now={now} />
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
      <p className="mt-4 text-xs text-muted-foreground">
        Times shown in Toronto time. Today is {formatToronto(now, 'EEEE, MMMM d')}.
      </p>
    </>
  );
}
