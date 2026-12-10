import {
  AlertCircle,
  CalendarDays,
  CalendarPlus,
  CalendarRange,
  CreditCard,
  GraduationCap,
  Receipt,
  Repeat,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/common/PageHeader';
import { PersonAvatar } from '@/components/common/PersonAvatar';
import { SessionList } from '@/components/common/SessionList';
import { StatCard } from '@/components/common/StatCard';
import { EmptyState } from '@/components/common/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { invoiceBalanceCents, invoiceStatus } from '@/domain/invoices';
import { adminMetrics } from '@/domain/metrics';
import { formatCad } from '@/domain/money';
import { fullName } from '@/domain/names';
import { formatToronto, torontoDateOf } from '@/domain/time';
import { LANGUAGE_LABELS, LANGUAGES } from '@/domain/types';
import { formatIsoDate, formatRelativeTime, formatSessionRange } from '@/lib/format';
import { ADMIN_PORTRAIT_ID } from '@/lib/portraits';
import { useCampusData, useNow } from '@/store/hooks';
import { CreateInvoiceDialog } from './payments/InvoiceDialogs';
import { ScheduleClassDialog } from './sessions/ScheduleClassDialog';
import { SessionDetailDialog } from './sessions/SessionDetailDialog';

export function AdminDashboard() {
  const data = useCampusData();
  const now = useNow();
  const today = torontoDateOf(now);
  const [scheduling, setScheduling] = useState(false);
  const [invoicing, setInvoicing] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const metrics = useMemo(() => adminMetrics(data, now), [data, now]);
  const activity = useMemo(
    () =>
      Object.values(data.activity)
        .sort((a, b) => b.atUtc.localeCompare(a.atUtc))
        .slice(0, 6),
    [data.activity],
  );
  const pending = useMemo(
    () =>
      Object.values(data.rescheduleRequests)
        .filter((r) => r.status === 'pending')
        .sort((a, b) => a.createdAtUtc.localeCompare(b.createdAtUtc)),
    [data.rescheduleRequests],
  );
  const overdue = useMemo(
    () =>
      Object.values(data.invoices)
        .filter((i) => invoiceStatus(data, i, today) === 'overdue')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [data, today],
  );
  const totalEnrolments = LANGUAGES.reduce((sum, l) => sum + metrics.activeEnrolmentsByLanguage[l], 0);

  const quickActions = [
    { label: 'Register student', icon: UserPlus, to: '/admin/students/new' },
    { label: 'Create enrolment', icon: GraduationCap, to: '/admin/enrol' },
    { label: 'Schedule class', icon: CalendarPlus, onClick: () => setScheduling(true) },
    { label: 'Review requests', icon: Repeat, to: '/admin/requests' },
    { label: 'Create invoice', icon: Receipt, onClick: () => setInvoicing(true) },
    { label: 'Record payment', icon: CreditCard, to: '/admin/payments?status=unpaid' },
  ];

  return (
    <>
      <PageHeader
        leading={<PersonAvatar personId={ADMIN_PORTRAIT_ID} className="size-12 sm:size-14" />}
        eyebrow={formatToronto(now, 'EEEE, MMMM d')}
        title="Welcome back, Khushboo"
        description="Here is the academy at a glance. Every figure is calculated from the current demo records."
      />

      <section aria-label="Quick actions" className="mb-6">
        <h2 className="sr-only">Quick actions</h2>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
          {quickActions.map((a) => (
            <li key={a.label}>
              {a.to ? (
                <Button
                  asChild
                  variant="secondary"
                  className="h-auto w-full justify-start whitespace-normal py-2.5 text-left"
                >
                  <Link to={a.to}>
                    <a.icon aria-hidden className="text-forest" />
                    {a.label}
                  </Link>
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  className="h-auto w-full justify-start whitespace-normal py-2.5 text-left"
                  onClick={a.onClick}
                >
                  <a.icon aria-hidden className="text-forest" />
                  {a.label}
                </Button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Key figures" className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Active students"
          value={metrics.activeStudents}
          icon={Users}
          to="/admin/students?status=active"
          hint={`${metrics.activeTeachers} active teachers`}
        />
        <StatCard
          label="Classes today"
          value={metrics.classesToday}
          icon={CalendarDays}
          to={`/admin/calendar?view=agenda&date=${today}&status=scheduled`}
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
          to="/admin/requests?tab=pending"
          emphasis={metrics.pendingRequests > 0 ? 'warning' : undefined}
          hint="Reschedules to review"
        />
        <StatCard
          label="Outstanding fees"
          value={formatCad(metrics.unpaidBalanceCents)}
          icon={AlertCircle}
          to="/admin/payments?status=unpaid"
          emphasis={metrics.overdueInvoices > 0 ? 'danger' : undefined}
          hint={`${metrics.overdueInvoices} overdue invoice${metrics.overdueInvoices === 1 ? '' : 's'}`}
        />
        <StatCard
          label="Collected this month"
          value={formatCad(metrics.collectedThisMonthCents)}
          icon={Wallet}
          to="/admin/payments?tab=payments"
          hint="Recorded payments"
        />
      </section>

      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Needs attention</CardTitle>
              <CardDescription>Pending reschedules and overdue invoices.</CardDescription>
            </CardHeader>
            {pending.length === 0 && overdue.length === 0 ? (
              <EmptyState title="All clear" description="No pending requests or overdue invoices." />
            ) : (
              <ul className="divide-y divide-border">
                {pending.map((r) => {
                  const session = data.sessions[r.sessionId];
                  const student = data.students[r.requestedByStudentId];
                  return (
                    <li
                      key={r.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 font-medium">
                          <Badge tone="warning">Reschedule</Badge>
                          {student ? fullName(student) : 'Student'} ·{' '}
                          {session ? (data.courses[session.courseId]?.name ?? 'Class') : 'Class'}
                        </p>
                        <p className="text-muted-foreground">
                          Proposed {formatSessionRange(r.proposedStartsAtUtc, r.proposedEndsAtUtc)}
                        </p>
                      </div>
                      <Button asChild size="sm" variant="secondary">
                        <Link
                          to="/admin/requests?tab=pending"
                          aria-label={`Review ${student ? fullName(student) : 'the student'}’s request`}
                        >
                          Review
                        </Link>
                      </Button>
                    </li>
                  );
                })}
                {overdue.map((i) => {
                  const student = data.students[i.studentId];
                  return (
                    <li
                      key={i.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 font-medium">
                          <Badge tone="danger">Overdue</Badge>
                          {i.reference} · {student ? fullName(student) : 'Student'}
                        </p>
                        <p className="text-muted-foreground">
                          {formatCad(invoiceBalanceCents(data, i))} due {formatIsoDate(i.dueDate, 'MMM d')}
                        </p>
                      </div>
                      <Button asChild size="sm" variant="secondary">
                        <Link
                          to={`/admin/payments?invoice=${i.id}`}
                          aria-label={`Open invoice ${i.reference}`}
                        >
                          Open
                        </Link>
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Next classes</CardTitle>
              <CardDescription>The next five scheduled classes. Select one to see details.</CardDescription>
            </CardHeader>
            <SessionList
              sessions={metrics.nextSessions}
              data={data}
              now={now}
              show="both"
              onSelect={(s) => setSessionId(s.id)}
              emptyTitle="No upcoming classes"
              emptyDescription="Classes appear here once students are enrolled and scheduled."
            />
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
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
                      <Link
                        className="underline-offset-4 hover:underline"
                        to={`/admin/students?language=${language}`}
                      >
                        {LANGUAGE_LABELS[language]}
                      </Link>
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

      <ScheduleClassDialog open={scheduling} onOpenChange={setScheduling} />
      <CreateInvoiceDialog open={invoicing} onOpenChange={setInvoicing} />
      <SessionDetailDialog sessionId={sessionId} onOpenChange={(o) => !o && setSessionId(null)} />
    </>
  );
}
