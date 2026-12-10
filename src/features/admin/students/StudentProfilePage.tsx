import { PersonAvatar } from '@/components/common/PersonAvatar';
import {
  CalendarCheck2,
  CalendarPlus,
  GraduationCap,
  NotebookPen,
  Pencil,
  Receipt,
  UserX,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { PageHeader } from '@/components/common/PageHeader';
import { SessionList } from '@/components/common/SessionList';
import { StatCard } from '@/components/common/StatCard';
import {
  EnrolmentStatusBadge,
  HomeworkStatusBadge,
  InvoiceStatusBadge,
  StudentStatusBadge,
} from '@/components/common/StatusBadges';
import { EmptyState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PAYMENT_METHOD_LABELS } from '@/domain/billing';
import { invoiceBalanceCents, invoiceStatus, isPartiallyPaid } from '@/domain/invoices';
import { formatCad } from '@/domain/money';
import { fullName } from '@/domain/names';
import { torontoDateOf } from '@/domain/time';
import { SKILLS, type ClassSession } from '@/domain/types';
import { formatIsoDate } from '@/lib/format';
import { useCampusData, useNow } from '@/store/hooks';
import { CreateInvoiceDialog, RecordPaymentDialog } from '../payments/InvoiceDialogs';
import { ScheduleClassDialog } from '../sessions/ScheduleClassDialog';
import { SessionDetailDialog } from '../sessions/SessionDetailDialog';
import { StudentForm } from './StudentForm';

export function StudentProfilePage() {
  const { studentId = '' } = useParams();
  const data = useCampusData();
  const now = useNow();
  const today = torontoDateOf(now);
  const student = data.students[studentId];
  const [editing, setEditing] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const [invoicing, setInvoicing] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [payingInvoice, setPayingInvoice] = useState<string | null>(null);

  const view = useMemo(() => {
    if (!student) return null;
    const enrolments = Object.values(data.enrolments)
      .filter((e) => e.studentId === student.id)
      .sort((a, b) => b.startDate.localeCompare(a.startDate));
    const sessions = Object.values(data.sessions).filter((s) => s.studentId === student.id);
    const isUpcoming = (s: ClassSession) => s.status === 'scheduled' && new Date(s.startsAtUtc) > now;
    const upcoming = sessions.filter(isUpcoming).sort((a, b) => a.startsAtUtc.localeCompare(b.startsAtUtc));
    const previous = sessions
      .filter((s) => !isUpcoming(s))
      .sort((a, b) => b.startsAtUtc.localeCompare(a.startsAtUtc));
    const completed = sessions.filter((s) => s.status === 'completed');
    const present = completed.filter((s) => s.attendance === 'present').length;
    const absent = completed.filter((s) => s.attendance === 'absent').length;
    const homework = Object.values(data.homework)
      .filter((h) => h.studentId === student.id)
      .sort((a, b) => b.assignedAtUtc.localeCompare(a.assignedAtUtc));
    const progress = Object.values(data.progressEntries)
      .filter((p) => p.studentId === student.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    const invoices = Object.values(data.invoices)
      .filter((i) => i.studentId === student.id)
      .sort((a, b) => b.issuedDate.localeCompare(a.issuedDate));
    const invoiceIds = new Set(invoices.map((i) => i.id));
    const payments = Object.values(data.payments)
      .filter((p) => invoiceIds.has(p.invoiceId))
      .sort((a, b) => b.receivedDate.localeCompare(a.receivedDate));
    const balance = invoices.reduce((sum, i) => sum + invoiceBalanceCents(data, i), 0);
    return {
      enrolments,
      upcoming,
      previous,
      completed,
      present,
      absent,
      homework,
      progress,
      invoices,
      payments,
      balance,
    };
  }, [data, student, now]);

  if (!student || !view) {
    return (
      <Card>
        <EmptyState
          icon={UserX}
          title="Student not found"
          description="This student does not exist in the demo data. It may have been created before a reset."
          action={
            <Button asChild variant="secondary">
              <Link to="/admin/students">Back to students</Link>
            </Button>
          }
        />
      </Card>
    );
  }

  const isActive = student.status === 'active';
  const hasActiveEnrolment = view.enrolments.some((e) => e.status === 'active');
  const latest = view.progress[0];

  return (
    <>
      <PageHeader
        leading={<PersonAvatar personId={student.id} className="size-12 sm:size-14" />}
        eyebrow={
          <Link to="/admin/students" className="underline-offset-4 hover:underline">
            Students
          </Link>
        }
        title={fullName(student)}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StudentStatusBadge status={student.status} />
            <span>{student.email}</span>
            <span aria-hidden>·</span>
            <span>Joined {formatIsoDate(torontoDateOf(student.createdAtUtc), 'MMM d, yyyy')}</span>
          </span>
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditing(true)}>
              <Pencil aria-hidden />
              Edit profile
            </Button>
            {isActive && (
              <Button variant="secondary" asChild>
                <Link to={`/admin/enrol?studentId=${student.id}`}>
                  <GraduationCap aria-hidden />
                  New enrolment
                </Link>
              </Button>
            )}
            {hasActiveEnrolment && isActive && (
              <Button variant="secondary" onClick={() => setScheduling(true)}>
                <CalendarPlus aria-hidden />
                Schedule class
              </Button>
            )}
            {view.enrolments.length > 0 && (
              <Button onClick={() => setInvoicing(true)}>
                <Receipt aria-hidden />
                Create invoice
              </Button>
            )}
          </>
        }
      />

      <section aria-label="Student summary" className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Upcoming classes" value={view.upcoming.length} icon={CalendarCheck2} />
        <StatCard
          label="Attendance"
          value={view.completed.length ? `${view.present}/${view.completed.length}` : '—'}
          hint={
            view.completed.length ? `${view.absent} absent · completed classes` : 'No completed classes yet'
          }
          icon={CalendarCheck2}
        />
        <StatCard
          label="Open homework"
          value={view.homework.filter((h) => h.status !== 'reviewed').length}
          hint={`${view.homework.length} total`}
          icon={NotebookPen}
        />
        <StatCard
          label="Outstanding balance"
          value={formatCad(view.balance)}
          icon={Wallet}
          emphasis={
            view.invoices.some((i) => invoiceStatus(data, i, today) === 'overdue') ? 'danger' : undefined
          }
        />
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Enrolments</CardTitle>
              <CardDescription>Current and past courses.</CardDescription>
            </CardHeader>
            {view.enrolments.length === 0 ? (
              <EmptyState
                title="Not enrolled yet"
                action={
                  isActive ? (
                    <Button asChild size="sm">
                      <Link to={`/admin/enrol?studentId=${student.id}`}>Create enrolment</Link>
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <ul className="divide-y divide-border">
                {view.enrolments.map((e) => {
                  const course = data.courses[e.courseId];
                  const teacher = data.teachers[e.teacherId];
                  return (
                    <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                      <div className="min-w-0">
                        <p className="font-medium">{course?.name ?? 'Unknown course'}</p>
                        <p className="text-sm text-muted-foreground">
                          with{' '}
                          {teacher ? (
                            <Link
                              className="text-forest underline decoration-forest/40 underline-offset-4 hover:decoration-forest"
                              to={`/admin/teachers/${teacher.id}`}
                            >
                              {fullName(teacher)}
                            </Link>
                          ) : (
                            'unknown teacher'
                          )}{' '}
                          · from {formatIsoDate(e.startDate, 'MMM d, yyyy')} · agreed fee{' '}
                          {formatCad(e.agreedFeeCents)}
                        </p>
                      </div>
                      <EnrolmentStatusBadge status={e.status} />
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Upcoming classes</CardTitle>
              <CardDescription>Select a class to view, reschedule or cancel it.</CardDescription>
            </CardHeader>
            <SessionList
              sessions={view.upcoming}
              data={data}
              now={now}
              show="teacher"
              onSelect={(s) => setSessionId(s.id)}
              emptyTitle="No upcoming classes"
            />
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Previous classes</CardTitle>
              <CardDescription>Completed, cancelled and awaiting completion.</CardDescription>
            </CardHeader>
            <SessionList
              sessions={view.previous.slice(0, 8)}
              data={data}
              now={now}
              show="teacher"
              onSelect={(s) => setSessionId(s.id)}
              emptyTitle="No previous classes"
            />
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Learning goals</CardTitle>
            </CardHeader>
            <CardContent className="pt-2 text-sm">
              {student.goals || <span className="text-muted-foreground">No goals recorded.</span>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Progress</CardTitle>
              <CardDescription>Internal 1–5 coaching rubric, not an exam score.</CardDescription>
            </CardHeader>
            {latest ? (
              <CardContent className="pt-0 text-sm">
                <p className="text-muted-foreground">Latest: {formatIsoDate(latest.date, 'MMM d, yyyy')}</p>
                <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1">
                  {SKILLS.map((skill) => (
                    <div key={skill} className="flex justify-between">
                      <dt className="capitalize text-muted-foreground">{skill}</dt>
                      <dd className="font-medium tabular-nums">{latest.ratings[skill]}/5</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-3">{latest.note}</p>
                <p className="mt-1 text-muted-foreground">Next goal: {latest.nextGoal}</p>
                <p className="mt-2 text-xs text-muted-foreground">{view.progress.length} entries in total</p>
              </CardContent>
            ) : (
              <EmptyState
                title="No progress entries yet"
                description="Teachers add these when completing classes."
              />
            )}
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Homework</CardTitle>
            </CardHeader>
            {view.homework.length === 0 ? (
              <EmptyState title="No homework yet" />
            ) : (
              <ul className="divide-y divide-border">
                {view.homework.map((h) => (
                  <li key={h.id} className="flex items-start justify-between gap-3 px-5 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium">{h.title}</p>
                      <p className="text-muted-foreground">Due {formatIsoDate(h.dueDate, 'MMM d')}</p>
                    </div>
                    <HomeworkStatusBadge status={h.status} />
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Invoices and payments</CardTitle>
              <CardDescription>Balance {formatCad(view.balance)}</CardDescription>
            </CardHeader>
            {view.invoices.length === 0 ? (
              <EmptyState title="No invoices yet" />
            ) : (
              <ul className="divide-y divide-border">
                {view.invoices.map((i) => {
                  const status = invoiceStatus(data, i, today);
                  const balance = invoiceBalanceCents(data, i);
                  return (
                    <li key={i.id} className="flex flex-col gap-1.5 px-5 py-3 text-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium">{i.reference}</p>
                          <p className="text-muted-foreground">{i.description}</p>
                        </div>
                        <InvoiceStatusBadge status={status} partiallyPaid={isPartiallyPaid(data, i)} />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-muted-foreground">
                        <span>
                          {formatCad(i.amountCents)} · due {formatIsoDate(i.dueDate, 'MMM d')}
                          {balance > 0 && balance < i.amountCents ? ` · ${formatCad(balance)} left` : ''}
                        </span>
                        {balance > 0 && (
                          <Button
                            size="sm"
                            variant="secondary"
                            aria-label={`Record payment for ${i.reference}`}
                            onClick={() => setPayingInvoice(i.id)}
                          >
                            Record payment
                          </Button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {view.payments.length > 0 && (
              <div className="border-t border-border px-5 py-3 text-sm">
                <p className="mb-1 font-medium">Payments received</p>
                <ul className="flex flex-col gap-1 text-muted-foreground">
                  {view.payments.map((p) => (
                    <li key={p.id} className="flex justify-between gap-2">
                      <span>
                        {formatIsoDate(p.receivedDate, 'MMM d')} · {PAYMENT_METHOD_LABELS[p.method]}
                      </span>
                      <span className="tabular-nums text-foreground">{formatCad(p.amountCents)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        </div>
      </div>

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Edit profile</DialogTitle>
            <DialogDescription>Changes appear immediately in every portal.</DialogDescription>
          </DialogHeader>
          {editing && (
            <StudentForm
              student={student}
              submitLabel="Save changes"
              onCancel={() => setEditing(false)}
              onSaved={() => setEditing(false)}
            />
          )}
        </DialogContent>
      </Dialog>
      <ScheduleClassDialog open={scheduling} onOpenChange={setScheduling} studentId={student.id} />
      <CreateInvoiceDialog open={invoicing} onOpenChange={setInvoicing} studentId={student.id} />
      <SessionDetailDialog sessionId={sessionId} onOpenChange={(o) => !o && setSessionId(null)} />
      <RecordPaymentDialog invoiceId={payingInvoice} onOpenChange={(o) => !o && setPayingInvoice(null)} />
    </>
  );
}
