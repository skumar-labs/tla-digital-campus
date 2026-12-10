import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { SKILL_LABELS } from '@/domain/teaching';
import { SKILLS, type ProgressEntry } from '@/domain/types';
import { formatIsoDate } from '@/lib/format';

const LINE = '#173B35'; // forest: one series per panel, so identity never relies on colour
const GRID = '#E7E2D6';
const INK_SECONDARY = '#5B6360';

/**
 * Small multiples: one panel per skill on the same 1–5 scale. Only recorded
 * assessments are plotted (no interpolation); points are joined in date order.
 */
export function SkillTrendCharts({ entries }: { entries: ProgressEntry[] }) {
  const rows = entries.map((e) => ({ date: formatIsoDate(e.date, 'MMM d'), ...e.ratings }));
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2" aria-hidden>
      {SKILLS.map((skill) => (
        <figure key={skill} className="rounded-md border border-border p-3">
          <figcaption className="mb-1 flex items-baseline justify-between text-sm">
            <span className="font-medium">{SKILL_LABELS[skill]}</span>
            <span className="text-xs text-muted-foreground tabular-nums">
              Latest {entries.at(-1)?.ratings[skill]} / 5
            </span>
          </figcaption>
          <div className="h-36">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: -24 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: INK_SECONDARY }}
                  tickLine={false}
                  axisLine={{ stroke: GRID }}
                  interval="preserveStartEnd"
                  padding={{ left: 16, right: 20 }}
                />
                <YAxis
                  domain={[1, 5]}
                  ticks={[1, 2, 3, 4, 5]}
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: INK_SECONDARY }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ stroke: GRID }}
                  formatter={(value) => [`${String(value)} / 5`, SKILL_LABELS[skill]]}
                  contentStyle={{ borderRadius: 6, fontSize: 12 }}
                />
                <Line
                  type="linear"
                  dataKey={skill}
                  stroke={LINE}
                  strokeWidth={2}
                  dot={{ r: 4, fill: LINE, stroke: '#ffffff', strokeWidth: 2 }}
                  activeDot={{ r: 5 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </figure>
      ))}
    </div>
  );
}
