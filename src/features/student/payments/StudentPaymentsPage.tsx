import { Info, Receipt } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { PageHeader } from '@/components/common/PageHeader';
import { InvoiceStatusBadge } from '@/components/common/StatusBadges';
import { EmptyState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { PAYMENT_METHOD_LABELS } from '@/domain/billing';
import {
  invoiceBalanceCents,
  invoicePaidCents,
  invoiceStatus,
  isPartiallyPaid,
  paymentsForInvoice,
} from '@/domain/invoices';
import { formatCad, sumCents } from '@/domain/money';
import { torontoDateOf } from '@/domain/time';
import type { CampusData, Invoice } from '@/domain/types';
import { formatIsoDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useCampusData, useNow, usePersona } from '@/store/hooks';
import { PAYMENTS_NOTE } from '../copy';

const ORDER = { overdue: 0, partial: 1, open: 2, paid: 3 } as const;

/** Read-only fees for the selected student. The academy records payments in the Admin portal. */
export function StudentPaymentsPage() {
  const data = useCampusData();
  const now = useNow();
  const studentId = usePersona((s) => s.studentId);
  const today = torontoDateOf(now);
  const [params, setParams] = useSearchParams();
  const openId = params.get('invoice');

  const invoices = Object.values(data.invoices)
    .filter((i) => i.studentId === studentId)
    .map((invoice) => ({ invoice, status: invoiceStatus(data, invoice, today) }))
    .sort(
      (a, b) =>
        ORDER[a.status] - ORDER[b.status] ||
        (a.status === 'paid'
          ? b.invoice.issuedDate.localeCompare(a.invoice.issuedDate)
          : a.invoice.dueDate.localeCompare(b.invoice.dueDate)),
    );
  const ids = new Set(invoices.map((i) => i.invoice.id));
  const payments = Object.values(data.payments)
    .filter((p) => ids.has(p.invoiceId))
    .sort(
      (a, b) => b.receivedDate.localeCompare(a.receivedDate) || b.createdAtUtc.localeCompare(a.createdAtUtc),
    );
  const balance = sumCents(invoices.map((i) => invoiceBalanceCents(data, i.invoice)));
  const overdue = invoices.filter((i) => i.status === 'overdue');
  const nextDue = invoices.find((i) => i.status !== 'paid');
  const open = openId ? data.invoices[openId] : undefined;

  return (
    <>
      <PageHeader
        title="Payments"
        description="Your invoices, balances and the payments the academy has recorded (CAD)."
      />

      <section aria-label="Fee summary" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className={cn('p-5', overdue.length > 0 && 'border-danger/40')}>
          <p className="text-sm text-muted-foreground">Balance due</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{formatCad(balance)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {overdue.length > 0
              ? `${overdue.length} invoice${overdue.length === 1 ? '' : 's'} past due`
              : balance === 0
                ? 'Nothing outstanding'
                : 'Across all open invoices'}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-muted-foreground">Next due</p>
          <p className="mt-1 text-2xl font-semibold">
            {nextDue ? formatIsoDate(nextDue.invoice.dueDate, 'MMM d') : '—'}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {nextDue
              ? `${nextDue.invoice.reference} · ${formatCad(invoiceBalanceCents(data, nextDue.invoice))} remaining`
              : 'No unpaid invoices'}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-muted-foreground">Paid to date</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {formatCad(sumCents(payments.map((p) => p.amountCents)))}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {payments.length} payment{payments.length === 1 ? '' : 's'} recorded
          </p>
        </Card>
      </section>

      <p className="mt-4 flex gap-2 rounded-md border border-border bg-card p-3 text-sm">
        <Info className="mt-0.5 size-4 shrink-0 text-forest" aria-hidden />
        {PAYMENTS_NOTE}
      </p>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader className="pb-3">
            <CardTitle>Invoices</CardTitle>
            <CardDescription>Unpaid first.</CardDescription>
          </CardHeader>
          {invoices.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="No invoices"
              description="Invoices from the academy appear here."
            />
          ) : (
            <ul className="divide-y divide-border border-t border-border">
              {invoices.map(({ invoice, status }) => (
                <li
                  key={invoice.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="min-w-0">
                    <p className="font-medium">{invoice.reference}</p>
                    <p className="text-sm text-muted-foreground">{invoice.description}</p>
                    <p className="mt-1 text-sm tabular-nums">
                      {formatCad(invoice.amountCents)}
                      {status !== 'paid' && (
                        <span className={cn(status === 'overdue' && 'font-medium text-danger')}>
                          {' '}
                          · {formatCad(invoiceBalanceCents(data, invoice))} due{' '}
                          {formatIsoDate(invoice.dueDate, 'MMM d')}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <InvoiceStatusBadge status={status} partiallyPaid={isPartiallyPaid(data, invoice)} />
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setParams({ invoice: invoice.id }, { replace: true })}
                      aria-label={`Details for ${invoice.reference}`}
                    >
                      Details
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle>Payment history</CardTitle>
            <CardDescription>Recorded by the academy.</CardDescription>
          </CardHeader>
          {payments.length === 0 ? (
            <EmptyState title="No payments yet" />
          ) : (
            <ul className="divide-y divide-border border-t border-border" aria-label="Payment history">
              {payments.map((p) => (
                <li key={p.id} className="flex items-start justify-between gap-3 px-5 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium">{formatIsoDate(p.receivedDate, 'MMM d, yyyy')}</p>
                    <p className="text-muted-foreground">
                      {PAYMENT_METHOD_LABELS[p.method]} · {data.invoices[p.invoiceId]?.reference}
                    </p>
                  </div>
                  <p className="font-semibold tabular-nums">{formatCad(p.amountCents)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <InvoiceDialog
        invoice={open && open.studentId === studentId ? open : undefined}
        missing={!!openId && (!open || open.studentId !== studentId)}
        data={data}
        today={today}
        onClose={() => setParams({}, { replace: true })}
      />
    </>
  );
}

function InvoiceDialog({
  invoice,
  missing,
  data,
  today,
  onClose,
}: {
  invoice: Invoice | undefined;
  missing: boolean;
  data: CampusData;
  today: string;
  onClose: () => void;
}) {
  return (
    <Dialog open={!!invoice || missing} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        {invoice ? (
          <>
            <DialogHeader>
              <DialogTitle>{invoice.reference}</DialogTitle>
              <DialogDescription>{invoice.description}</DialogDescription>
            </DialogHeader>
            <InvoiceStatusBadge
              status={invoiceStatus(data, invoice, today)}
              partiallyPaid={isPartiallyPaid(data, invoice)}
            />
            <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
              <dt className="text-muted-foreground">Issued</dt>
              <dd>{formatIsoDate(invoice.issuedDate)}</dd>
              <dt className="text-muted-foreground">Due</dt>
              <dd>{formatIsoDate(invoice.dueDate)}</dd>
              <dt className="text-muted-foreground">Amount</dt>
              <dd className="tabular-nums">{formatCad(invoice.amountCents)}</dd>
              <dt className="text-muted-foreground">Paid</dt>
              <dd className="tabular-nums">{formatCad(invoicePaidCents(data, invoice.id))}</dd>
              <dt className="font-medium">Balance</dt>
              <dd className="font-semibold tabular-nums">{formatCad(invoiceBalanceCents(data, invoice))}</dd>
            </dl>
            <section aria-label="Payments on this invoice" className="text-sm">
              <h3 className="mb-1 font-medium">Payments</h3>
              {paymentsForInvoice(data, invoice.id).length === 0 ? (
                <p className="text-muted-foreground">No payments recorded yet.</p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {paymentsForInvoice(data, invoice.id).map((p) => (
                    <li key={p.id} className="flex justify-between gap-3">
                      <span>
                        {formatIsoDate(p.receivedDate, 'MMM d, yyyy')} · {PAYMENT_METHOD_LABELS[p.method]}
                      </span>
                      <span className="tabular-nums">{formatCad(p.amountCents)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        ) : (
          <DialogHeader>
            <DialogTitle>Invoice not available</DialogTitle>
            <DialogDescription>This invoice does not exist or belongs to another student.</DialogDescription>
          </DialogHeader>
        )}
        <DialogFooter>
          <Button onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
