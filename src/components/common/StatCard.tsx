import { ArrowUpRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '@/lib/utils';

/** A derived metric. Optionally links to the related list. */
export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  to,
  emphasis,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: LucideIcon;
  to?: string;
  emphasis?: 'warning' | 'danger';
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span
          className={cn(
            'flex size-8 items-center justify-center rounded-md bg-forest-soft text-forest',
            emphasis === 'warning' && 'bg-warning-soft text-warning',
            emphasis === 'danger' && 'bg-danger-soft text-danger',
          )}
        >
          <Icon className="size-4" aria-hidden />
        </span>
      </div>
      <div className="mt-2 text-2xl font-semibold tabular-nums tracking-tight">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
      {to && (
        <ArrowUpRight
          className="absolute bottom-4 right-4 size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
          aria-hidden
        />
      )}
    </>
  );
  const className =
    'group relative block rounded-lg border border-border bg-card p-4 shadow-card transition-[border-color,box-shadow] duration-150';
  return to ? (
    <Link to={to} className={cn(className, 'hover:border-forest/30 hover:shadow-raised')}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}
