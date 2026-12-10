import { AlertTriangle } from 'lucide-react';
import type { DomainError } from '@/domain/result';

/** Inline, announced explanation of a rejected command, including any affected records. */
export function DomainErrorAlert({ error, className }: { error: DomainError | null; className?: string }) {
  if (!error) return null;
  return (
    <div
      role="alert"
      className={`flex gap-3 rounded-md border border-danger/30 bg-danger-soft p-3 text-sm text-danger ${className ?? ''}`}
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0">
        <p className="font-medium">{error.message}</p>
        {error.details && error.details.length > 0 && (
          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-foreground">
            {error.details.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
