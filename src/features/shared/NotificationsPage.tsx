import { Bell, CheckCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { notificationsFor } from '@/domain/access';
import { formatDateTime, formatRelativeTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useActor, useCampusData, useCampusService, useClock } from '@/store/hooks';

type Filter = 'all' | 'unread';

/** In-app notifications for the current persona. Nothing is sent externally. */
export function NotificationsPage() {
  const data = useCampusData();
  const actor = useActor();
  const service = useCampusService();
  const now = useClock().now();
  const [filter, setFilter] = useState<Filter>('all');
  const all = useMemo(() => (actor ? notificationsFor(data, actor) : []), [data, actor]);
  const unreadCount = all.filter((n) => n.readAtUtc === null).length;
  const shown = filter === 'unread' ? all.filter((n) => n.readAtUtc === null) : all;

  async function run(action: () => ReturnType<typeof service.markAllNotificationsRead>) {
    const result = await action();
    if (result.ok) toast.success(result.value.message);
    else toast.error(result.error.message);
  }

  return (
    <>
      <PageHeader
        title="Notifications"
        description="In-app messages only. No e-mail or text messages are sent from this demo."
        actions={
          unreadCount > 0 && (
            <Button variant="secondary" onClick={() => void run(() => service.markAllNotificationsRead())}>
              <CheckCheck aria-hidden />
              Mark all as read
            </Button>
          )
        }
      />

      <div
        role="group"
        aria-label="Filter notifications"
        className="mb-4 inline-flex rounded-md border border-border bg-card p-0.5 shadow-card"
      >
        {(['all', 'unread'] as const).map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={cn(
              'rounded px-3 py-1 text-sm transition-colors',
              filter === f ? 'bg-forest text-white' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {f === 'all' ? `All (${all.length})` : `Unread (${unreadCount})`}
          </button>
        ))}
      </div>

      <Card>
        {shown.length === 0 ? (
          <EmptyState
            icon={Bell}
            title={filter === 'unread' ? 'You’re all caught up' : 'No notifications yet'}
            description="Updates about classes, requests, homework and invoices appear here."
          />
        ) : (
          <ul className="divide-y divide-border">
            {shown.map((n) => {
              const unread = n.readAtUtc === null;
              return (
                <li key={n.id} className={cn('flex gap-3 px-5 py-4', unread && 'bg-forest-soft/40')}>
                  <span
                    aria-hidden
                    className={cn(
                      'mt-2 size-2 shrink-0 rounded-full',
                      unread ? 'bg-forest' : 'bg-transparent',
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className={cn('text-sm', unread ? 'font-semibold' : 'font-medium')}>
                        {n.title}
                        {unread && <span className="sr-only"> (unread)</span>}
                      </p>
                      {n.simulated && <Badge tone="gold">Simulated · not sent</Badge>}
                    </div>
                    <p className="mt-0.5 text-sm text-muted-foreground">{n.message}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <time dateTime={n.createdAtUtc} title={formatDateTime(n.createdAtUtc)}>
                        {formatRelativeTime(n.createdAtUtc, now)}
                      </time>
                      {n.link && (
                        <Link
                          to={n.link}
                          onClick={() => {
                            // Opening marks it read quietly; only a failure is worth a message.
                            if (!unread) return;
                            void service.markNotificationRead(n.id).then((result) => {
                              if (!result.ok) toast.error(result.error.message);
                            });
                          }}
                          className="font-medium text-forest underline-offset-4 hover:underline"
                        >
                          Open
                        </Link>
                      )}
                      {unread && (
                        <button
                          type="button"
                          className="font-medium text-forest underline-offset-4 hover:underline"
                          onClick={() => void run(() => service.markNotificationRead(n.id))}
                        >
                          Mark as read
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
