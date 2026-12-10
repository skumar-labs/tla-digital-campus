import { cn } from '@/lib/utils';

/** Text wordmark (no logo asset is used without owner approval). */
export function Wordmark({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn('flex items-baseline gap-2 leading-none', className)}>
      <span
        className={cn(
          'font-serif text-xl font-semibold tracking-tight',
          inverted ? 'text-white' : 'text-forest',
        )}
      >
        TLA
      </span>
      <span className={cn('text-sm font-medium', inverted ? 'text-sidebar-foreground' : 'text-charcoal')}>
        Digital Campus
      </span>
    </span>
  );
}

/** Persistent, discreet demo indicator. */
export function DemoBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-gold/70 bg-gold-soft px-2.5 py-0.5 text-xs font-medium text-gold-ink',
        className,
      )}
      title="Demo environment: fictional data stored only in this browser"
    >
      <span className="size-1.5 rounded-full bg-gold" aria-hidden />
      Demo environment
    </span>
  );
}
