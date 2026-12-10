import { AlertTriangle, Inbox, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Skeleton } from '@/components/ui/misc';
import { cn } from '@/lib/utils';

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
  titleAs: Title = 'p',
}: {
  icon?: LucideIcon;
  title: string;
  /** Use 'h1' when the empty state is the whole page (for example, not found). */
  titleAs?: 'p' | 'h1' | 'h2';
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center gap-2 px-6 py-10 text-center', className)}>
      <span className="mb-1 flex size-10 items-center justify-center rounded-full bg-forest-soft text-forest">
        <Icon className="size-5" aria-hidden />
      </span>
      <Title className={Title === 'h1' ? 'text-lg font-semibold' : 'font-medium'}>{title}</Title>
      {description && <p className="max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  description,
  action,
  titleAs: Title = 'p',
}: {
  title?: string;
  titleAs?: 'p' | 'h1' | 'h2';
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div role="alert" className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      <span className="mb-1 flex size-10 items-center justify-center rounded-full bg-danger-soft text-danger">
        <AlertTriangle className="size-5" aria-hidden />
      </span>
      <Title className={Title === 'h1' ? 'text-lg font-semibold' : 'font-medium'}>{title}</Title>
      {description && <p className="max-w-md text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function LoadingState({ rows = 3, label = 'Loading' }: { rows?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-3 p-5">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={`row-${i}`} className="h-10 w-full" />
      ))}
      <span className="sr-only">{label}…</span>
    </div>
  );
}
