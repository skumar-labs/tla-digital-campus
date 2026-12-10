import { AlertCircle, CalendarDays, CalendarRange, Repeat, Users, Wallet } from 'lucide-react';
import { useMemo } from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { SessionList } from '@/components/common/SessionList';
import { StatCard } from '@/components/common/StatCard';
import { EmptyState } from '@/components/common/states';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { adminMetrics } from '@/domain/metrics';
import { formatCad } from '@/domain/money';
import { LANGUAGE_LABELS, LANGUAGES } from '@/domain/types';
import { formatRelativeTime } from '@/lib/format';
import { formatToronto } from '@/domain/time';
import { useCampusData, useClock } from '@/store/hooks';

export function AdminDashboard() {
  const data = useCampusData();
  const now = useClock().now();
  const nowMinute = Math.floor(now.getTime() / 60_000);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- recompute per minute, not per render
  const metrics = useMemo(() => adminMetrics(data, now), [data, nowMinute]);
  const activity = useMemo(
    () =>
      Object.values(data.activity)
        .sort((a, b) => b.atUtc.localeCompare(a.atUtc))
        .slice(0, 6),
    [data.activity],
  );
  const totalEnrolments = LANGUAGES.reduce((sum, l) => sum + metrics.activeEnrolmentsByLanguage[l], 0);

  return (
    <>
      <PageHeader
        eyebrow={formatToronto(now, 'EEEE, MMMM d')}
        title="Welcome back, Khushboo"
        description="Here is the academy at a glance. Every figure is calculated from the current demo records."
      />

      <section aria-label="Key figures" className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Active students"
          value={metrics.activeStudents}
          icon={Users}
          to="/admin/students"
          hint={`${metrics.activeTeachers} active teachers`}
        />
        <StatCard
          label="Classes today"
          value={metrics.classesToday}
          icon={CalendarDays}
          to="/admin/calendar"
          hint="Toronto time"
        />
        <StatCard
          label="Classes this week"
          value={metrics.classesThisWeek}
          icon={CalendarRange}
          to="/admin/calendar"
          hint="Monday to Sunday"
        />
        <StatCard
          label="Pending requests"
          value={metrics.pendingRequests}
          icon={Repeat}
          to="/admin/requests"
          emphasis={metrics.pendingRequests > 0 ? 'warning' : undefined}
          hint="Reschedules to review"
        />
        <StatCard
          label="Outstanding fees"
          value={formatCad(metrics.unpaidBalanceCents)}
          icon={AlertCircle}
          to="/admin/payments"
          emphasis={metrics.overdueInvoices > 0 ? 'danger' : undefined}
          hint={`${metrics.overdueInvoices} overdue invoice${metrics.overdueInvoices === 1 ? '' : 's'}`}
        />
        <StatCard
          label="Collected this month"
          value={formatCad(metrics.collectedThisMonthCents)}
          icon={Wallet}
          to="/admin/payments"
          hint="Recorded payments"
        />
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle>Next classes</CardTitle>
            <CardDescription>The next five scheduled classes across all teachers.</CardDescription>
          </CardHeader>
          <SessionList
            sessions={metrics.nextSessions}
            data={data}
            now={now}
            show="both"
            emptyTitle="No upcoming classes"
            emptyDescription="Classes appear here once students are enrolled and scheduled."
          />
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Active enrolments by language</CardTitle>
              <CardDescription>{totalEnrolments} active enrolments</CardDescription>
            </CardHeader>
            <ul className="flex flex-col gap-3 px-5 pb-5">
              {LANGUAGES.map((language) => {
                const count = metrics.activeEnrolmentsByLanguage[language];
                const pct = totalEnrolments === 0 ? 0 : Math.round((count / totalEnrolments) * 100);
                return (
                  <li key={language}>
                    <div className="flex justify-between text-sm">
                      <span>{LANGUAGE_LABELS[language]}</span>
                      <span className="tabular-nums text-muted-foreground">
                        {count} <span className="sr-only">enrolments</span>({pct}%)
                      </span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-muted" aria-hidden>
                      <div className="h-2 rounded-full bg-forest" style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Recent activity</CardTitle>
              <CardDescription>Demo activity log (not a compliance audit trail).</CardDescription>
            </CardHeader>
            {activity.length === 0 ? (
              <EmptyState title="No activity yet" />
            ) : (
              <ul className="flex flex-col gap-3 px-5 pb-5">
                {activity.map((a) => (
                  <li key={a.id} className="text-sm">
                    <p>{a.summary}</p>
                    <p className="text-xs text-muted-foreground">{formatRelativeTime(a.atUtc, now)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
