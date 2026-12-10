import { MapPin, Video } from 'lucide-react';
import { fullName } from '@/domain/names';
import type { CampusData, ClassSession, IsoDate } from '@/domain/types';
import { formatIsoDate, formatTime } from '@/lib/format';
import { cn } from '@/lib/utils';

const STATUS_LABELS = { scheduled: 'Scheduled', completed: 'Completed', cancelled: 'Cancelled' } as const;

/**
 * Seven-column week grid (desktop/tablet). Shared by the admin calendar and
 * the teacher schedule; `showTeacher` adds the teacher's first name.
 */
export function WeekGrid({
  days,
  byDay,
  today,
  data,
  now,
  showTeacher,
  onSelect,
}: {
  days: IsoDate[];
  byDay: Map<IsoDate, ClassSession[]>;
  today: IsoDate;
  data: CampusData;
  now: Date;
  showTeacher: boolean;
  onSelect: (session: ClassSession) => void;
}) {
  return (
    <div className="hidden grid-cols-7 gap-2 md:grid" aria-label="Week view">
      {days.map((d) => {
        const list = byDay.get(d) ?? [];
        return (
          <section key={d} aria-label={formatIsoDate(d, 'EEEE, MMMM d')} className="min-w-0">
            <h3
              className={cn(
                'mb-2 rounded-md px-2 py-1.5 text-center text-sm',
                d === today ? 'bg-forest text-primary-foreground' : 'bg-card text-foreground',
              )}
            >
              <span className="block text-xs uppercase tracking-wide opacity-80">
                {formatIsoDate(d, 'EEE')}
              </span>
              <span className="text-lg font-semibold tabular-nums">{formatIsoDate(d, 'd')}</span>
            </h3>
            <ul className="flex flex-col gap-1.5">
              {list.map((s) => {
                const course = data.courses[s.courseId];
                const student = data.students[s.studentId];
                const teacher = data.teachers[s.teacherId];
                const awaiting =
                  s.status === 'scheduled' && new Date(s.startsAtUtc).getTime() <= now.getTime();
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => onSelect(s)}
                      className={cn(
                        'w-full rounded-md border-l-4 bg-card p-2 text-left text-xs shadow-card transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring',
                        s.status === 'scheduled' && (awaiting ? 'border-warning' : 'border-forest'),
                        // Past and cancelled classes recede through a muted background, not
                        // opacity, so their text keeps AA contrast.
                        s.status === 'completed' && 'border-success bg-muted/70',
                        s.status === 'cancelled' && 'border-danger bg-muted/70',
                      )}
                    >
                      <span className="flex items-center gap-1 font-semibold tabular-nums">
                        {formatTime(s.startsAtUtc)}
                        {s.mode === 'online' ? (
                          <Video className="size-3" aria-label="online" />
                        ) : (
                          <MapPin className="size-3" aria-label="in person" />
                        )}
                      </span>
                      <span
                        className={cn(
                          'block truncate font-medium',
                          s.status === 'cancelled' && 'line-through',
                        )}
                      >
                        {course?.name}
                      </span>
                      <span className="block truncate text-muted-foreground">
                        {student ? fullName(student) : ''}
                      </span>
                      {showTeacher && (
                        <span className="block truncate text-muted-foreground">
                          {teacher ? teacher.firstName : ''}
                        </span>
                      )}
                      {s.status !== 'scheduled' ? (
                        <span className="block text-muted-foreground">{STATUS_LABELS[s.status]}</span>
                      ) : (
                        awaiting && (
                          <span className="block font-medium text-warning">Awaiting completion</span>
                        )
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
