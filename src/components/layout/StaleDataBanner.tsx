import { CalendarClock } from 'lucide-react';
import { useState } from 'react';
import { ResetDemoDialog } from '@/components/common/ResetDemoDialog';
import { Button } from '@/components/ui/button';
import { isSeedStale, seedAgeDays } from '@/domain/demo';
import type { Role } from '@/domain/types';
import { formatIsoDate } from '@/lib/format';
import { useCampusState, useClock } from '@/store/hooks';

/**
 * Seeds are generated around a reference date. After a few days the "today"
 * and "this week" scenarios drift, so suggest (never force) a reset.
 */
export function StaleDataBanner({ role }: { role: Role }) {
  const settings = useCampusState((s) => s.data.settings);
  const clock = useClock();
  const [dismissed, setDismissed] = useState(false);
  const now = clock.now();
  if (dismissed || !isSeedStale(settings, now)) return null;

  return (
    <div role="status" className="border-b border-gold/40 bg-gold-soft">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 text-sm sm:flex-row sm:items-center sm:px-6">
        <CalendarClock className="hidden size-5 shrink-0 text-gold-ink sm:block" aria-hidden />
        <p className="flex-1 text-charcoal">
          Demo data was generated around {formatIsoDate(settings.seedReferenceDate, 'MMMM d')} (
          {seedAgeDays(settings, now)} days ago), so “today” and “this week” scenarios may look out of date.
          {role !== 'admin' && ' An admin can reset it from Demo settings.'}
        </p>
        <div className="flex gap-2">
          {role === 'admin' && <ResetDemoDialog size="sm" triggerLabel="Reset now" />}
          <Button size="sm" variant="ghost" onClick={() => setDismissed(true)}>
            Dismiss
          </Button>
        </div>
      </div>
    </div>
  );
}
