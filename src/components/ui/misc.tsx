import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function Separator({ className, ...props }: ComponentProps<'hr'>) {
  return <hr className={cn('border-0 border-t border-border', className)} {...props} />;
}

export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return <div aria-hidden className={cn('animate-pulse rounded-md bg-muted', className)} {...props} />;
}

/** Initials avatar. The demo never loads external avatar images. */
export function Avatar({
  initials,
  className,
  tone = 'forest',
}: {
  initials: string;
  className?: string;
  tone?: 'forest' | 'gold' | 'light';
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex size-8 shrink-0 select-none items-center justify-center rounded-full text-xs font-semibold',
        tone === 'forest' && 'bg-forest text-white',
        tone === 'gold' && 'bg-gold-soft text-gold-ink ring-1 ring-gold/50',
        tone === 'light' && 'bg-white/15 text-white',
        className,
      )}
    >
      {initials}
    </span>
  );
}
