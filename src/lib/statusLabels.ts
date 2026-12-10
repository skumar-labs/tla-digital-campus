import type { InvoiceStatus } from '@/domain/types';

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  paid: 'Paid',
  overdue: 'Overdue',
  partial: 'Partially paid',
  open: 'Open',
};
