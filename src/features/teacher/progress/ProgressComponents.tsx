import { ArrowDown, ArrowUp, Minus } from 'lucide-react';
import { EmptyState } from '@/components/common/states';
import { NativeSelect } from '@/components/ui/input';
import { RATING_LABELS, RATING_MAX, RATING_MIN, SKILL_LABELS, ratingChanges } from '@/domain/teaching';
import { SKILLS, type ProgressEntry, type Skill, type SkillRatings } from '@/domain/types';
import { formatIsoDate } from '@/lib/format';
import { cn } from '@/lib/utils';

const RATING_VALUES = Array.from({ length: RATING_MAX - RATING_MIN + 1 }, (_, i) => RATING_MIN + i);

/** Four 1–5 selects (speaking, listening, reading, writing). */
export function RatingFields({
  idPrefix,
  value,
  onChange,
  previous,
}: {
  idPrefix: string;
  value: SkillRatings;
  onChange: (next: SkillRatings) => void;
  /** Latest recorded ratings, shown as a reference. */
  previous?: SkillRatings | null;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {SKILLS.map((skill) => (
        <div key={skill} className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor={`${idPrefix}-${skill}`} className="text-sm font-medium">
            {SKILL_LABELS[skill]}
          </label>
          <NativeSelect
            id={`${idPrefix}-${skill}`}
            value={value[skill]}
            aria-describedby={previous ? `${idPrefix}-${skill}-prev` : undefined}
            onChange={(e) => onChange({ ...value, [skill]: Number(e.target.value) })}
          >
            {RATING_VALUES.map((n) => (
              <option key={n} value={n}>
                {RATING_LABELS[n]}
              </option>
            ))}
          </NativeSelect>
          {previous && (
            <p id={`${idPrefix}-${skill}-prev`} className="text-xs text-muted-foreground">
              Last recorded: {previous[skill]}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

function Change({ value, skill }: { value: number | null; skill: Skill }) {
  if (value === null || value === 0) {
    return value === 0 ? (
      <span
        role="img"
        className="inline-flex items-center text-muted-foreground"
        aria-label={`${SKILL_LABELS[skill]} unchanged`}
      >
        <Minus className="size-3" aria-hidden />
      </span>
    ) : null;
  }
  const up = value > 0;
  return (
    <span
      role="img"
      className={cn('inline-flex items-center text-xs font-medium', up ? 'text-success' : 'text-danger')}
      aria-label={`${SKILL_LABELS[skill]} ${up ? 'up' : 'down'} ${Math.abs(value)}`}
    >
      {up ? <ArrowUp className="size-3" aria-hidden /> : <ArrowDown className="size-3" aria-hidden />}
      {Math.abs(value)}
    </span>
  );
}

/** Progress entries newest first, with the change per skill against the previous entry. */
export function ProgressHistory({
  entries,
  emptyDescription = 'Record one after a lesson.',
}: {
  entries: ProgressEntry[];
  emptyDescription?: string;
}) {
  if (entries.length === 0)
    return <EmptyState title="No progress entries yet" description={emptyDescription} />;
  const rows = ratingChanges(entries).reverse();
  return (
    <ol className="divide-y divide-border" aria-label="Progress history">
      {rows.map(({ entry, change }) => (
        <li key={entry.id} className="px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm font-medium">{formatIsoDate(entry.date)}</p>
            <p className="text-xs text-muted-foreground">
              Average {(SKILLS.reduce((sum, s) => sum + entry.ratings[s], 0) / SKILLS.length).toFixed(1)} / 5
            </p>
          </div>
          <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
            {SKILLS.map((skill) => (
              <div key={skill} className="flex items-center gap-1.5">
                <dt className="text-muted-foreground">{SKILL_LABELS[skill]}</dt>
                <dd className="flex items-center gap-1 font-semibold tabular-nums">
                  {entry.ratings[skill]}
                  <Change value={change ? change[skill] : null} skill={skill} />
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-sm">{entry.note}</p>
          {entry.nextGoal && (
            <p className="mt-1 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">Next goal:</span> {entry.nextGoal}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
