import { sumCents } from './money';
import { fail, ok, type Result } from './result';
import { isIsoDate } from './time';
import type { CampusData, Invoice, InvoiceStatus, IsoDate, Payment, PaymentMethod } from './types';

export function paymentsForInvoice(data: CampusData, invoiceId: string): Payment[] {
  return Object.values(data.payments).filter((p) => p.invoiceId === invoiceId);
}

export function invoicePaidCents(data: CampusData, invoiceId: string): number {
  return sumCents(paymentsForInvoice(data, invoiceId).map((p) => p.amountCents));
}

/** Outstanding = total − payments, never negative. */
export function invoiceBalanceCents(data: CampusData, invoice: Invoice): number {
  return Math.max(0, invoice.amountCents - invoicePaidCents(data, invoice.id));
}

/**
 * Status precedence: paid → overdue → partial → open.
 * An overdue invoice may also be partially paid; see isPartiallyPaid.
 */
export function invoiceStatus(data: CampusData, invoice: Invoice, today: IsoDate): InvoiceStatus {
  const paid = invoicePaidCents(data, invoice.id);
  if (paid >= invoice.amountCents) return 'paid';
  if (invoice.dueDate < today) return 'overdue';
  if (paid > 0) return 'partial';
  return 'open';
}

export function isPartiallyPaid(data: CampusData, invoice: Invoice): boolean {
  const paid = invoicePaidCents(data, invoice.id);
  return paid > 0 && paid < invoice.amountCents;
}

export const PAYMENT_METHODS: readonly PaymentMethod[] = ['transfer', 'cash', 'card'];

export interface PaymentInput {
  invoiceId: string;
  amountCents: number;
  receivedDate: IsoDate;
  method: PaymentMethod;
  reference: string;
  clientRequestId: string;
}

/** Validates a payment against the latest state (no money moves in this demo). */
export function validatePayment(data: CampusData, input: PaymentInput, today: IsoDate): Result<Invoice> {
  const invoice = data.invoices[input.invoiceId];
  if (!invoice) return fail('NOT_FOUND', 'Invoice not found.');
  if (Object.values(data.payments).some((p) => p.clientRequestId === input.clientRequestId)) {
    return fail('DUPLICATE', 'This payment has already been recorded.');
  }
  if (!Number.isSafeInteger(input.amountCents) || input.amountCents <= 0) {
    return fail('AMOUNT_INVALID', 'Payment amount must be greater than zero.');
  }
  const balance = invoiceBalanceCents(data, invoice);
  if (balance === 0) return fail('INVALID_TRANSITION', 'This invoice is already paid in full.');
  if (input.amountCents > balance) {
    return fail('AMOUNT_INVALID', 'Payment cannot exceed the outstanding balance.');
  }
  if (!isIsoDate(input.receivedDate)) return fail('VALIDATION', 'Enter a valid received date.');
  if (input.receivedDate > today) return fail('VALIDATION', 'The received date cannot be in the future.');
  if (!PAYMENT_METHODS.includes(input.method)) return fail('VALIDATION', 'Choose a payment method.');
  return ok(invoice);
}
