import { AlertCircle, BellRing, Receipt, Search, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { DomainErrorAlert } from '@/components/common/DomainErrorAlert';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { InvoiceStatusBadge } from '@/components/common/StatusBadges';
import { useCommand } from '@/components/common/useCommand';
import { EmptyState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Label, NativeSelect } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PAYMENT_METHOD_LABELS } from '@/domain/billing';
import {
  invoiceBalanceCents,
  invoicePaidCents,
  invoiceStatus,
  isPartiallyPaid,
  paymentsForInvoice,
} from '@/domain/invoices';
import { adminMetrics } from '@/domain/metrics';
import { formatCad } from '@/domain/money';
import { fullName } from '@/domain/names';
import { torontoDateOf } from '@/domain/time';
import type { Invoice, InvoiceStatus } from '@/domain/types';
import { formatIsoDate } from '@/lib/format';
import { INVOICE_STATUS_LABELS } from '@/lib/statusLabels';
import { cn } from '@/lib/utils';
import { useCampusData, useCampusService, useNow } from '@/store/hooks';
import { CreateInvoiceDialog, RecordPaymentDialog } from './InvoiceDialogs';

type StatusFilter = '' | InvoiceStatus | 'unpaid';

export function PaymentsPage() {
  const data = useCampusData();
  const now = useNow();
  const today = torontoDateOf(now);
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'payments' ? 'payments' : 'invoices';
  const status = (params.get('status') ?? '') as StatusFilter;
  const studentId = params.get('student') ?? '';
  const q = params.get('q') ?? '';
  const openInvoiceId = params.get('invoice');
  const [creating, setCreating] = useState(false);
  const [paying, setPaying] = useState<string | null>(null);
  const [reminding, setReminding] = useState<Invoice | null>(null);

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true });
  };

  const metrics = useMemo(() => adminMetrics(data, now), [data, now]);
  const overdueCents = Object.values(data.invoices)
    .filter((i) => invoiceStatus(data, i, today) === 'overdue')
    .reduce((sum, i) => sum + invoiceBalanceCents(data, i), 0);

  const needle = q.trim().toLowerCase();
  const invoices = Object.values(data.invoices)
    .map((invoice) => ({
      invoice,
      status: invoiceStatus(data, invoice, today),
      student: data.students[invoice.studentId],
    }))
    .filter(
      (r) =>
        (!status || (status === 'unpaid' ? r.status !== 'paid' : r.status === status)) &&
        (!studentId || r.invoice.studentId === studentId) &&
        (!needle ||
          r.invoice.reference.toLowerCase().includes(needle) ||
          r.invoice.description.toLowerCase().includes(needle) ||
          (r.student && fullName(r.student).toLowerCase().includes(needle))),
    )
    .sort(
      (a, b) =>
        b.invoice.issuedDate.localeCompare(a.invoice.issuedDate) ||
        b.invoice.reference.localeCompare(a.invoice.reference),
    );

  const payments = Object.values(data.payments)
    .map((payment) => {
      const invoice = data.invoices[payment.invoiceId];
      return { payment, invoice, student: invoice ? data.students[invoice.studentId] : undefined };
    })
    .filter(
      (r) =>
        (!studentId || r.invoice?.studentId === studentId) &&
        (!needle ||
          (r.invoice?.reference.toLowerCase().includes(needle) ?? false) ||
          r.payment.reference.toLowerCase().includes(needle) ||
          (r.student && fullName(r.student).toLowerCase().includes(needle))),
    )
    .sort(
      (a, b) =>
        b.payment.receivedDate.localeCompare(a.payment.receivedDate) ||
        b.payment.createdAtUtc.localeCompare(a.payment.createdAtUtc),
    );

  const studentsWithInvoices = [...new Set(Object.values(data.invoices).map((i) => i.studentId))]
    .map((id) => data.students[id])
    .filter((s) => s !== undefined)
    .sort((a, b) => a.lastName.localeCompare(b.lastName));

  const invoiceActions = (invoice: Invoice, className?: string) => {
    const balance = invoiceBalanceCents(data, invoice);
    return (
      <div className={cn('flex flex-wrap justify-end gap-1', className)}>
        <Button
          variant="ghost"
          size="sm"
          aria-label={`View ${invoice.reference}`}
          onClick={() => update({ invoice: invoice.id })}
        >
          View
        </Button>
        {balance > 0 && (
          <>
            <Button
              variant="secondary"
              size="sm"
              aria-label={`Record payment for ${invoice.reference}`}
              onClick={() => setPaying(invoice.id)}
            >
              Record payment
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Remind about ${invoice.reference}`}
              onClick={() => setReminding(invoice)}
            >
              <BellRing aria-hidden />
              Remind
            </Button>
          </>
        )}
      </div>
    );
  };

  return (
    <>
      <PageHeader
        title="Payments"
        description="Invoices and payments in CAD. The demo records payments the academy received; it never processes money."
        actions={
          <Button onClick={() => setCreating(true)}>
            <Receipt aria-hidden />
            Create invoice
          </Button>
        }
      />

      <section aria-label="Fee summary" className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Collected this month"
          value={formatCad(metrics.collectedThisMonthCents)}
          icon={Wallet}
          hint="Payments received"
        />
        <StatCard
          label="Outstanding"
          value={formatCad(metrics.unpaidBalanceCents)}
          icon={Receipt}
          hint="All unpaid balances"
        />
        <StatCard
          label="Overdue"
          value={formatCad(overdueCents)}
          icon={AlertCircle}
          emphasis={metrics.overdueInvoices > 0 ? 'danger' : undefined}
          hint={`${metrics.overdueInvoices} invoice${metrics.overdueInvoices === 1 ? '' : 's'} past due`}
        />
      </section>

      <div role="tablist" aria-label="Fees view" className="mb-4 flex gap-1 border-b border-border">
        {(['invoices', 'payments'] as const).map((t) => (
          <button
            key={t}
            id={`fees-tab-${t}`}
            role="tab"
            type="button"
            aria-selected={tab === t}
            aria-controls="fees-panel"
            onClick={() => update({ tab: t === 'invoices' ? null : t })}
            className={cn(
              '-mb-px border-b-2 px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring',
              tab === t
                ? 'border-forest text-forest'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {t === 'invoices' ? 'Invoices' : 'Payment history'}
          </button>
        ))}
      </div>

      <Card className="mb-4 p-4">
        <div
          className={cn('grid grid-cols-1 gap-3', tab === 'invoices' ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fees-search">Search</Label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                id="fees-search"
                type="search"
                className="pl-8"
                placeholder="Reference or student"
                value={q}
                onChange={(e) => update({ q: e.target.value })}
              />
            </div>
          </div>
          {tab === 'invoices' && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="fees-status">Status</Label>
              <NativeSelect
                id="fees-status"
                value={status}
                onChange={(e) => update({ status: e.target.value })}
              >
                <option value="">All statuses</option>
                <option value="unpaid">Unpaid (any balance)</option>
                {(['open', 'partial', 'overdue', 'paid'] as const).map((s) => (
                  <option key={s} value={s}>
                    {INVOICE_STATUS_LABELS[s]}
                  </option>
                ))}
              </NativeSelect>
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fees-student">Student</Label>
            <NativeSelect
              id="fees-student"
              value={studentId}
              onChange={(e) => update({ student: e.target.value })}
            >
              <option value="">All students</option>
              {studentsWithInvoices.map((s) => (
                <option key={s.id} value={s.id}>
                  {fullName(s)}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>
        <p role="status" aria-live="polite" className="mt-3 text-sm text-muted-foreground">
          {tab === 'invoices'
            ? `Showing ${invoices.length} of ${Object.keys(data.invoices).length} invoices`
            : `Showing ${payments.length} of ${Object.keys(data.payments).length} payments`}
        </p>
      </Card>

      <div id="fees-panel" role="tabpanel" aria-labelledby={`fees-tab-${tab}`}>
        <Card>
          {tab === 'invoices' ? (
            invoices.length === 0 ? (
              <EmptyState
                icon={Receipt}
                title="No invoices match"
                description="Change the filters or create an invoice."
              />
            ) : (
              <>
                <div className="hidden lg:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Invoice</TableHead>
                        <TableHead>Student</TableHead>
                        <TableHead>Due</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead className="text-right">Balance</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>
                          <span className="sr-only">Actions</span>
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {invoices.map(({ invoice, status: s, student }) => (
                        <TableRow key={invoice.id}>
                          <TableCell>
                            <p className="font-medium">{invoice.reference}</p>
                            <p className="max-w-56 truncate text-xs text-muted-foreground">
                              {invoice.description}
                            </p>
                          </TableCell>
                          <TableCell>
                            {student ? (
                              <Link
                                className="text-forest underline-offset-4 hover:underline"
                                to={`/admin/students/${student.id}`}
                              >
                                {fullName(student)}
                              </Link>
                            ) : (
                              'Unknown'
                            )}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            {formatIsoDate(invoice.dueDate, 'MMM d, yyyy')}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatCad(invoice.amountCents)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatCad(invoiceBalanceCents(data, invoice))}
                          </TableCell>
                          <TableCell>
                            <InvoiceStatusBadge status={s} partiallyPaid={isPartiallyPaid(data, invoice)} />
                          </TableCell>
                          <TableCell>{invoiceActions(invoice, 'min-[1440px]:flex-nowrap')}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <ul className="divide-y divide-border lg:hidden">
                  {invoices.map(({ invoice, status: s, student }) => (
                    <li key={invoice.id} className="flex flex-col gap-2 p-4 text-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium">
                            {invoice.reference} · {student ? fullName(student) : 'Unknown'}
                          </p>
                          <p className="truncate text-muted-foreground">{invoice.description}</p>
                        </div>
                        <InvoiceStatusBadge status={s} partiallyPaid={isPartiallyPaid(data, invoice)} />
                      </div>
                      <p className="text-muted-foreground">
                        {formatCad(invoice.amountCents)} · balance{' '}
                        {formatCad(invoiceBalanceCents(data, invoice))} · due{' '}
                        {formatIsoDate(invoice.dueDate, 'MMM d')}
                      </p>
                      {invoiceActions(invoice)}
                    </li>
                  ))}
                </ul>
              </>
            )
          ) : payments.length === 0 ? (
            <EmptyState icon={Wallet} title="No payments match" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Received</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Invoice</TableHead>
                  <TableHead className="hidden sm:table-cell">Method</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map(({ payment, invoice, student }) => (
                  <TableRow key={payment.id}>
                    <TableCell className="whitespace-nowrap">
                      {formatIsoDate(payment.receivedDate, 'MMM d, yyyy')}
                    </TableCell>
                    <TableCell>{student ? fullName(student) : 'Unknown'}</TableCell>
                    <TableCell>
                      {invoice ? (
                        <button
                          type="button"
                          className="text-forest underline-offset-4 hover:underline"
                          onClick={() => update({ invoice: invoice.id })}
                        >
                          {invoice.reference}
                        </button>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      {PAYMENT_METHOD_LABELS[payment.method]}
                      {payment.reference ? (
                        <span className="block text-xs text-muted-foreground">{payment.reference}</span>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCad(payment.amountCents)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      </div>

      <InvoiceDetailDialog
        invoiceId={openInvoiceId}
        onClose={() => update({ invoice: null })}
        onRecordPayment={(id) => setPaying(id)}
        onRemind={(inv) => setReminding(inv)}
      />
      <CreateInvoiceDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={(id) => update({ invoice: id })}
      />
      <RecordPaymentDialog invoiceId={paying} onOpenChange={(o) => !o && setPaying(null)} />
      <ReminderDialog invoice={reminding} onClose={() => setReminding(null)} />
    </>
  );
}

function InvoiceDetailDialog({
  invoiceId,
  onClose,
  onRecordPayment,
  onRemind,
}: {
  invoiceId: string | null;
  onClose: () => void;
  onRecordPayment: (invoiceId: string) => void;
  onRemind: (invoice: Invoice) => void;
}) {
  const data = useCampusData();
  const today = torontoDateOf(useNow());
  const invoice = invoiceId ? data.invoices[invoiceId] : undefined;
  const student = invoice ? data.students[invoice.studentId] : undefined;
  const enrolment = invoice ? data.enrolments[invoice.enrolmentId] : undefined;
  const balance = invoice ? invoiceBalanceCents(data, invoice) : 0;
  const reminders = invoice
    ? Object.values(data.activity).filter(
        (a) => a.entityId === invoice.id && a.action === 'reminder-simulated',
      ).length
    : 0;
  return (
    <Dialog open={!!invoiceId} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl">
        {!invoice ? (
          <DialogHeader>
            <DialogTitle>Invoice not found</DialogTitle>
            <DialogDescription>This invoice does not exist in the demo data.</DialogDescription>
          </DialogHeader>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{invoice.reference}</DialogTitle>
              <DialogDescription>{invoice.description}</DialogDescription>
            </DialogHeader>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              <dt className="text-muted-foreground">Status</dt>
              <dd>
                <InvoiceStatusBadge
                  status={invoiceStatus(data, invoice, today)}
                  partiallyPaid={isPartiallyPaid(data, invoice)}
                />
              </dd>
              <dt className="text-muted-foreground">Student</dt>
              <dd>
                {student ? (
                  <Link
                    className="text-forest underline-offset-4 hover:underline"
                    to={`/admin/students/${student.id}`}
                  >
                    {fullName(student)}
                  </Link>
                ) : (
                  'Unknown'
                )}
              </dd>
              <dt className="text-muted-foreground">Course</dt>
              <dd>{enrolment ? data.courses[enrolment.courseId]?.name : '—'}</dd>
              <dt className="text-muted-foreground">Issued / due</dt>
              <dd>
                {formatIsoDate(invoice.issuedDate, 'MMM d, yyyy')} /{' '}
                {formatIsoDate(invoice.dueDate, 'MMM d, yyyy')}
              </dd>
              <dt className="text-muted-foreground">Amount</dt>
              <dd className="tabular-nums">{formatCad(invoice.amountCents)}</dd>
              <dt className="text-muted-foreground">Paid</dt>
              <dd className="tabular-nums">{formatCad(invoicePaidCents(data, invoice.id))}</dd>
              <dt className="text-muted-foreground">Balance</dt>
              <dd className="font-semibold tabular-nums">{formatCad(balance)}</dd>
              {reminders > 0 && (
                <>
                  <dt className="text-muted-foreground">Reminders</dt>
                  <dd>{reminders} simulated (nothing sent)</dd>
                </>
              )}
            </dl>
            <div className="rounded-md border border-border text-sm">
              <p className="border-b border-border px-3 py-2 font-medium">Payments</p>
              {paymentsForInvoice(data, invoice.id).length === 0 ? (
                <p className="px-3 py-2 text-muted-foreground">No payments recorded yet.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {paymentsForInvoice(data, invoice.id)
                    .sort((a, b) => a.receivedDate.localeCompare(b.receivedDate))
                    .map((p) => (
                      <li key={p.id} className="flex justify-between gap-2 px-3 py-2">
                        <span>
                          {formatIsoDate(p.receivedDate, 'MMM d, yyyy')} · {PAYMENT_METHOD_LABELS[p.method]}
                          {p.reference ? ` · ${p.reference}` : ''}
                        </span>
                        <span className="tabular-nums">{formatCad(p.amountCents)}</span>
                      </li>
                    ))}
                </ul>
              )}
            </div>
            <DialogFooter>
              {balance > 0 && (
                <>
                  <Button variant="secondary" onClick={() => onRemind(invoice)}>
                    <BellRing aria-hidden />
                    Send reminder
                  </Button>
                  <Button onClick={() => onRecordPayment(invoice.id)}>Record payment</Button>
                </>
              )}
              <Button variant="secondary" onClick={onClose}>
                Close
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ReminderDialog({ invoice, onClose }: { invoice: Invoice | null; onClose: () => void }) {
  const data = useCampusData();
  const service = useCampusService();
  const { run, pending, error } = useCommand();
  const student = invoice ? data.students[invoice.studentId] : undefined;
  return (
    <AlertDialog open={!!invoice} onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent>
        <AlertDialogTitle>Simulate a payment reminder?</AlertDialogTitle>
        <AlertDialogDescription>
          {invoice && (
            <>
              {student ? fullName(student) : 'The student'} will see an in-app reminder for{' '}
              {invoice.reference} ({formatCad(invoiceBalanceCents(data, invoice))} outstanding). This is a
              demo: no e-mail or text message is sent.
            </>
          )}
        </AlertDialogDescription>
        <DomainErrorAlert error={error} />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={pending}
            onClick={(e) => {
              e.preventDefault();
              if (invoice) void run(() => service.sendPaymentReminder(invoice.id), { onSuccess: onClose });
            }}
          >
            Simulate reminder
          </AlertDialogAction>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
