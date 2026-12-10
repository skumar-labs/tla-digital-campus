import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { DomainErrorAlert } from '@/components/common/DomainErrorAlert';
import { Field } from '@/components/common/Field';
import { fieldAria } from '@/lib/fieldAria';
import { useCommand } from '@/components/common/useCommand';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, NativeSelect } from '@/components/ui/input';
import { createId } from '@/data/ids';
import { PAYMENT_METHOD_LABELS, nextInvoiceReference } from '@/domain/billing';
import { PAYMENT_METHODS, invoiceBalanceCents } from '@/domain/invoices';
import { centsToInputValue, formatCad, parseCadToCents } from '@/domain/money';
import { fullName } from '@/domain/names';
import { addDaysToIsoDate, isIsoDate, torontoDateOf } from '@/domain/time';
import type { PaymentMethod } from '@/domain/types';
import { useCampusData, useCampusService, useClock } from '@/store/hooks';
import { enrolmentLabel } from '../labels';

const amountField = z
  .string()
  .trim()
  .min(1, 'Enter an amount.')
  .refine((v) => parseCadToCents(v).ok, 'Enter dollars, for example 125 or 125.50.')
  .refine((v) => {
    const r = parseCadToCents(v);
    return !r.ok || r.value > 0;
  }, 'The amount must be greater than zero.');

const dateField = z.string().refine(isIsoDate, 'Choose a date.');

const invoiceSchema = z
  .object({
    enrolmentId: z.string().min(1, 'Choose an enrolment.'),
    amount: amountField,
    issuedDate: dateField,
    dueDate: dateField,
    description: z
      .string()
      .trim()
      .min(3, 'Describe the invoice (3–120 characters).')
      .max(120, 'Use 120 characters or fewer.'),
  })
  .refine((v) => v.dueDate >= v.issuedDate, {
    path: ['dueDate'],
    message: 'The due date cannot be before the issue date.',
  });

type InvoiceValues = z.infer<typeof invoiceSchema>;

export function CreateInvoiceDialog({
  open,
  onOpenChange,
  studentId,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  studentId?: string;
  onCreated?: (invoiceId: string) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {open && (
          <CreateInvoiceForm
            studentId={studentId}
            onDone={(id) => {
              onOpenChange(false);
              if (id) onCreated?.(id);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function CreateInvoiceForm({
  studentId,
  onDone,
}: {
  studentId?: string;
  onDone: (invoiceId?: string) => void;
}) {
  const data = useCampusData();
  const service = useCampusService();
  const today = torontoDateOf(useClock().now());
  const { run, pending, error } = useCommand();
  const enrolments = Object.values(data.enrolments)
    .filter((e) => (!studentId || e.studentId === studentId) && e.status !== 'cancelled')
    .sort((a, b) => enrolmentLabel(data, a).localeCompare(enrolmentLabel(data, b)));
  const first = enrolments.find((e) => e.status === 'active') ?? enrolments[0];
  const describe = (id: string) => {
    const e = data.enrolments[id];
    return e ? `${data.courses[e.courseId]?.name ?? 'Course'} — classes` : '';
  };
  const form = useForm<InvoiceValues>({
    resolver: zodResolver(invoiceSchema),
    defaultValues: {
      enrolmentId: first?.id ?? '',
      amount: first && first.agreedFeeCents > 0 ? centsToInputValue(first.agreedFeeCents) : '',
      issuedDate: today,
      dueDate: addDaysToIsoDate(today, 14),
      description: first ? describe(first.id) : '',
    },
  });
  const errors = form.formState.errors;
  const onSubmit = form.handleSubmit((v) => {
    const cents = parseCadToCents(v.amount);
    if (!cents.ok) return;
    return run(
      () =>
        service.createInvoice({
          enrolmentId: v.enrolmentId,
          amountCents: cents.value,
          issuedDate: v.issuedDate,
          dueDate: v.dueDate,
          description: v.description,
        }),
      { onSuccess: (invoice) => onDone(invoice.id) },
    );
  });
  const student = studentId ? data.students[studentId] : undefined;

  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={(e) => void onSubmit(e)}>
      <DialogHeader>
        <DialogTitle>Create invoice</DialogTitle>
        <DialogDescription>
          {student ? `For ${fullName(student)}. ` : ''}Reference {nextInvoiceReference(data)} will be
          assigned. Amounts are in CAD. The student sees it in their portal; nothing is e-mailed.
        </DialogDescription>
      </DialogHeader>
      {enrolments.length === 0 ? (
        <p className="rounded-md border border-border bg-muted/50 p-3 text-sm">
          There is no enrolment to invoice. Enrol the student in a course first.
        </p>
      ) : (
        <>
          <Field label="Enrolment" htmlFor="invoice-enrolment" required error={errors.enrolmentId?.message}>
            <NativeSelect
              {...fieldAria('invoice-enrolment', errors.enrolmentId?.message)}
              {...form.register('enrolmentId', {
                onChange: (e: { target: { value: string } }) => {
                  const enrolment = data.enrolments[e.target.value];
                  form.setValue('description', describe(e.target.value));
                  if (enrolment && enrolment.agreedFeeCents > 0)
                    form.setValue('amount', centsToInputValue(enrolment.agreedFeeCents));
                },
              })}
            >
              {enrolments.map((e) => (
                <option key={e.id} value={e.id}>
                  {enrolmentLabel(data, e)}
                  {e.status !== 'active' ? ` (${e.status})` : ''}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Amount (CAD)" htmlFor="invoice-amount" required error={errors.amount?.message}>
              <Input
                inputMode="decimal"
                {...fieldAria('invoice-amount', errors.amount?.message)}
                {...form.register('amount')}
              />
            </Field>
            <Field label="Issued" htmlFor="invoice-issued" required error={errors.issuedDate?.message}>
              <Input
                type="date"
                {...fieldAria('invoice-issued', errors.issuedDate?.message)}
                {...form.register('issuedDate')}
              />
            </Field>
            <Field label="Due" htmlFor="invoice-due" required error={errors.dueDate?.message}>
              <Input
                type="date"
                {...fieldAria('invoice-due', errors.dueDate?.message)}
                {...form.register('dueDate')}
              />
            </Field>
          </div>
          <Field
            label="Description"
            htmlFor="invoice-description"
            required
            error={errors.description?.message}
          >
            <Input
              {...fieldAria('invoice-description', errors.description?.message)}
              {...form.register('description')}
            />
          </Field>
          <DomainErrorAlert error={error} />
        </>
      )}
      <DialogFooter>
        <Button variant="secondary" onClick={() => onDone()}>
          Cancel
        </Button>
        {enrolments.length > 0 && (
          <Button type="submit" disabled={pending}>
            {pending ? 'Creating…' : 'Create invoice'}
          </Button>
        )}
      </DialogFooter>
    </form>
  );
}

const paymentSchema = z.object({
  amount: amountField,
  receivedDate: dateField,
  method: z.enum(['transfer', 'cash', 'card']),
  reference: z.string().trim().max(60, 'Use 60 characters or fewer.'),
});
type PaymentValues = z.infer<typeof paymentSchema>;

export function RecordPaymentDialog({
  invoiceId,
  onOpenChange,
}: {
  invoiceId: string | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={!!invoiceId} onOpenChange={onOpenChange}>
      <DialogContent>
        {invoiceId && <RecordPaymentForm invoiceId={invoiceId} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function RecordPaymentForm({ invoiceId, onDone }: { invoiceId: string; onDone: () => void }) {
  const data = useCampusData();
  const service = useCampusService();
  const today = torontoDateOf(useClock().now());
  const { run, pending, error } = useCommand();
  // One idempotency key per dialog: a repeated submission is rejected as a duplicate.
  const [clientRequestId] = useState(() => createId('req'));
  const invoice = data.invoices[invoiceId];
  const balance = invoice ? invoiceBalanceCents(data, invoice) : 0;
  const form = useForm<PaymentValues>({
    resolver: zodResolver(
      paymentSchema
        .refine((v) => v.receivedDate <= today, {
          path: ['receivedDate'],
          message: 'The received date cannot be in the future.',
        })
        .refine(
          (v) => {
            const r = parseCadToCents(v.amount);
            return !r.ok || r.value <= balance;
          },
          { path: ['amount'], message: `The payment cannot exceed the balance of ${formatCad(balance)}.` },
        ),
    ),
    defaultValues: {
      amount: centsToInputValue(balance),
      receivedDate: today,
      method: 'transfer',
      reference: '',
    },
  });
  const errors = form.formState.errors;
  if (!invoice) return <p className="text-sm">Invoice not found.</p>;
  const student = data.students[invoice.studentId];

  const onSubmit = form.handleSubmit((v) => {
    const cents = parseCadToCents(v.amount);
    if (!cents.ok) return;
    return run(
      () =>
        service.recordPayment({
          invoiceId,
          amountCents: cents.value,
          receivedDate: v.receivedDate,
          method: v.method as PaymentMethod,
          reference: v.reference,
          clientRequestId,
        }),
      { onSuccess: onDone },
    );
  });

  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={(e) => void onSubmit(e)}>
      <DialogHeader>
        <DialogTitle>Record payment</DialogTitle>
        <DialogDescription>
          {invoice.reference} · {student ? fullName(student) : 'Student'} · balance {formatCad(balance)}.
          Records money the academy already received; no payment is processed.
        </DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field
          label="Amount (CAD)"
          htmlFor="payment-amount"
          required
          error={errors.amount?.message}
          hint="Enter less than the balance for a partial payment."
        >
          <Input
            inputMode="decimal"
            {...fieldAria('payment-amount', errors.amount?.message, true)}
            {...form.register('amount')}
          />
        </Field>
        <Field label="Received on" htmlFor="payment-date" required error={errors.receivedDate?.message}>
          <Input
            type="date"
            max={today}
            {...fieldAria('payment-date', errors.receivedDate?.message)}
            {...form.register('receivedDate')}
          />
        </Field>
        <Field label="Method" htmlFor="payment-method" error={errors.method?.message}>
          <NativeSelect {...fieldAria('payment-method', errors.method?.message)} {...form.register('method')}>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {PAYMENT_METHOD_LABELS[m]}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Reference (optional)" htmlFor="payment-reference" error={errors.reference?.message}>
          <Input
            {...fieldAria('payment-reference', errors.reference?.message)}
            {...form.register('reference')}
          />
        </Field>
      </div>
      <DomainErrorAlert error={error} />
      <DialogFooter>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending || balance === 0}>
          {pending ? 'Recording…' : 'Record payment'}
        </Button>
      </DialogFooter>
    </form>
  );
}
