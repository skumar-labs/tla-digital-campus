import {
  isAdmin,
  makeActivity,
  makeNotification,
  nowIso,
  type CommandContext,
  type CommandOutcome,
} from './changes';
import { invoiceBalanceCents, validatePayment, type PaymentInput } from './invoices';
import { formatCad } from './money';
import { fullName } from './names';
import { fail, ok, type Result } from './result';
import { isIsoDate, torontoDateOf } from './time';
import type { CampusData, Invoice, IsoDate, Payment } from './types';

export const PAYMENT_METHOD_LABELS: Record<Payment['method'], string> = {
  transfer: 'Bank e-transfer',
  cash: 'Cash',
  card: 'Card at studio',
};

/** Next sequential reference, e.g. TLA-INV-1054. */
export function nextInvoiceReference(data: CampusData): string {
  const max = Object.values(data.invoices).reduce((highest, inv) => {
    const n = Number(/(\d+)$/.exec(inv.reference)?.[1] ?? 0);
    return Math.max(highest, n);
  }, 1000);
  return `TLA-INV-${max + 1}`;
}

export interface InvoiceInput {
  enrolmentId: string;
  amountCents: number;
  issuedDate: IsoDate;
  dueDate: IsoDate;
  description: string;
}

/** Validates and builds an invoice record (no state change). Shared with the enrolment command. */
export function buildInvoice(data: CampusData, ctx: CommandContext, input: InvoiceInput): Result<Invoice> {
  const enrolment = data.enrolments[input.enrolmentId];
  if (!enrolment) return fail('NOT_FOUND', 'Choose the enrolment this invoice is for.');
  if (!Number.isSafeInteger(input.amountCents) || input.amountCents <= 0) {
    return fail('AMOUNT_INVALID', 'The invoice amount must be greater than zero.');
  }
  if (input.amountCents > 10_000_000)
    return fail('AMOUNT_INVALID', 'The invoice amount is unrealistically large.');
  if (!isIsoDate(input.issuedDate) || !isIsoDate(input.dueDate))
    return fail('VALIDATION', 'Enter valid issue and due dates.');
  if (input.dueDate < input.issuedDate)
    return fail('VALIDATION', 'The due date cannot be before the issue date.');
  const description = input.description.trim();
  if (description.length < 3 || description.length > 120) {
    return fail('VALIDATION', 'Describe the invoice in 3–120 characters.');
  }
  return ok({
    id: ctx.newId('inv'),
    studentId: enrolment.studentId,
    enrolmentId: enrolment.id,
    reference: nextInvoiceReference(data),
    description,
    issuedDate: input.issuedDate,
    dueDate: input.dueDate,
    amountCents: input.amountCents,
    createdAtUtc: nowIso(ctx),
  });
}

export function createInvoice(
  data: CampusData,
  ctx: CommandContext,
  input: InvoiceInput,
): Result<CommandOutcome<Invoice>> {
  if (!isAdmin(ctx)) return fail('FORBIDDEN', 'Only the academy admin can create invoices.');
  const built = buildInvoice(data, ctx, input);
  if (!built.ok) return built;
  const invoice = built.value;
  const student = data.students[invoice.studentId]!;
  return ok({
    changes: {
      invoices: [invoice],
      notifications: [
        makeNotification(ctx, {
          audienceRole: 'student',
          recipientId: student.id,
          title: 'New invoice',
          message: `${invoice.reference}: ${invoice.description}, ${formatCad(invoice.amountCents)}, due ${invoice.dueDate}.`,
          link: '/student/payments',
        }),
      ],
      activity: [
        makeActivity(ctx, {
          entity: 'invoice',
          entityId: invoice.id,
          action: 'created',
          summary: `Issued ${invoice.reference} to ${fullName(student)} for ${formatCad(invoice.amountCents)}.`,
        }),
      ],
    },
    message: `Invoice ${invoice.reference} created for ${fullName(student)}.`,
    value: invoice,
  });
}

/** Records money the academy received. The demo never moves money. */
export function recordPayment(
  data: CampusData,
  ctx: CommandContext,
  input: PaymentInput,
): Result<CommandOutcome<Payment>> {
  if (!isAdmin(ctx)) return fail('FORBIDDEN', 'Only the academy admin can record payments.');
  const valid = validatePayment(data, input, torontoDateOf(ctx.now));
  if (!valid.ok) return valid;
  const invoice = valid.value;
  const payment: Payment = {
    id: ctx.newId('pay'),
    invoiceId: invoice.id,
    amountCents: input.amountCents,
    receivedDate: input.receivedDate,
    method: input.method,
    reference: input.reference.trim(),
    clientRequestId: input.clientRequestId,
    createdAtUtc: nowIso(ctx),
  };
  const remaining = invoiceBalanceCents(data, invoice) - payment.amountCents;
  const student = data.students[invoice.studentId]!;
  return ok({
    changes: {
      payments: [payment],
      notifications: [
        makeNotification(ctx, {
          audienceRole: 'student',
          recipientId: student.id,
          title: remaining === 0 ? 'Invoice paid in full' : 'Payment recorded',
          message: `${formatCad(payment.amountCents)} recorded against ${invoice.reference}. ${remaining === 0 ? 'Nothing more is due.' : `${formatCad(remaining)} remains.`}`,
          link: '/student/payments',
        }),
      ],
      activity: [
        makeActivity(ctx, {
          entity: 'payment',
          entityId: payment.id,
          action: 'recorded',
          summary: `Recorded a ${formatCad(payment.amountCents)} payment from ${fullName(student)} (${invoice.reference}).`,
        }),
      ],
    },
    message:
      remaining === 0
        ? `${invoice.reference} is now paid in full.`
        : `Payment recorded. ${formatCad(remaining)} remains on ${invoice.reference}.`,
    value: payment,
  });
}

/**
 * Simulated reminder: an in-app notification flagged as a preview of an
 * external message that was NOT sent.
 */
export function sendPaymentReminder(
  data: CampusData,
  ctx: CommandContext,
  invoiceId: string,
): Result<CommandOutcome> {
  if (!isAdmin(ctx)) return fail('FORBIDDEN', 'Only the academy admin can send reminders.');
  const invoice = data.invoices[invoiceId];
  if (!invoice) return fail('NOT_FOUND', 'Invoice not found.');
  const balance = invoiceBalanceCents(data, invoice);
  if (balance === 0)
    return fail('INVALID_TRANSITION', 'This invoice is paid in full; no reminder is needed.');
  const student = data.students[invoice.studentId]!;
  return ok({
    changes: {
      notifications: [
        makeNotification(ctx, {
          audienceRole: 'student',
          recipientId: student.id,
          title: 'Payment reminder',
          message: `${invoice.reference} has ${formatCad(balance)} outstanding (due ${invoice.dueDate}).`,
          link: '/student/payments',
          simulated: true,
        }),
      ],
      activity: [
        makeActivity(ctx, {
          entity: 'invoice',
          entityId: invoice.id,
          action: 'reminder-simulated',
          summary: `Simulated a payment reminder to ${fullName(student)} for ${invoice.reference}. Nothing was sent.`,
        }),
      ],
    },
    message: `Reminder simulated for ${fullName(student)}. It appears in their in-app notifications only — no e-mail or text was sent.`,
    value: undefined,
  });
}
