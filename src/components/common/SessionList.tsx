import { MapPin, Video } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { fullName } from '@/domain/names';
import type { CampusData, ClassSession } from '@/domain/types';
import { formatToronto } from '@/domain/time';
import { formatTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { EmptyState } from './states';

export function SessionStatusBadge({ session, now }: { session: ClassSession; now: Date }) {
  if (session.status === 'completed') return <Badge tone="success">Completed</Badge>;
  if (session.status === 'cancelled') return <Badge tone="danger">Cancelled</Badge>;
  if (new Date(session.startsAtUtc).getTime() <= now.getTime())
    return <Badge tone="warning">Awaiting completion</Badge>;
  return <Badge tone="forest">Scheduled</Badge>;
}

/**
 * Compact, read-only class list. `show` picks which participant to name
 * (a teacher sees students, a student sees teachers, the admin sees both).
 */
export function SessionList({
  sessions,
  data,
  now,
  show,
  emptyTitle,
  emptyDescription,
  onSelect,
}: {
  sessions: ClassSession[];
  data: CampusData;
  now: Date;
  show: 'student' | 'teacher' | 'both';
  emptyTitle: string;
  emptyDescription?: string;
  /** Makes each row open the class (e.g. a details dialog). */
  onSelect?: (session: ClassSession) => void;
}) {
  if (sessions.length === 0) return <EmptyState title={emptyTitle} description={emptyDescription} />;
  return (
    <ul className="divide-y divide-border">
      {sessions.map((s) => {
        const course = data.courses[s.courseId];
        const student = data.students[s.studentId];
        const teacher = data.teachers[s.teacherId];
        const who = [
          show !== 'teacher' && student ? fullName(student) : null,
          show !== 'student' && teacher ? `with ${fullName(teacher)}` : null,
        ]
          .filter(Boolean)
          .join(' ');
        return (
          <li
            key={s.id}
            className={cn(
              'relative flex items-start gap-3 px-4 py-3 sm:items-center sm:gap-4 sm:px-5',
              onSelect &&
                'transition-colors hover:bg-muted/40 has-[:focus-visible]:bg-muted/60 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-ring',
            )}
          >
            <div className="w-12 shrink-0 text-center sm:w-14">
              <div className="text-[0.6875rem] font-medium uppercase tracking-wide text-muted-foreground">
                {formatToronto(s.startsAtUtc, 'EEE')}
              </div>
              <div className="text-lg font-semibold leading-tight tabular-nums">
                {formatToronto(s.startsAtUtc, 'd')}
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-medium sm:truncate">
                {onSelect ? (
                  <button
                    type="button"
                    onClick={() => onSelect(s)}
                    aria-label={`${course?.name ?? 'Unknown course'}: open class details`}
                    className="text-left after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
                  >
                    {course?.name ?? 'Unknown course'}
                  </button>
                ) : (
                  (course?.name ?? 'Unknown course')
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                <span className="tabular-nums">
                  {formatTime(s.startsAtUtc)}–{formatTime(s.endsAtUtc)}
                </span>
                {who && <span>· {who}</span>}
                <span className="inline-flex items-center gap-1">
                  ·{' '}
                  {s.mode === 'online' ? (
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
              <div className="mt-1.5 sm:hidden">
                <SessionStatusBadge session={s} now={now} />
              </div>
            </div>
            <div className="hidden shrink-0 sm:block">
              <SessionStatusBadge session={s} now={now} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
