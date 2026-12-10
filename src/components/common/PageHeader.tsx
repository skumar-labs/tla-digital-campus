import type { ReactNode } from 'react';

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
  leading,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
  /** Shown before the title block, e.g. a person's portrait. */
  leading?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-4">
        {leading}
        <div className="min-w-0">
          {eyebrow && <div className="mb-1 text-sm text-muted-foreground">{eyebrow}</div>}
          <h1 className="font-serif text-[1.75rem] font-semibold leading-tight tracking-tight text-forest">
            {title}
          </h1>
          {description && <p className="mt-1 max-w-2xl text-muted-foreground">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  );
}
