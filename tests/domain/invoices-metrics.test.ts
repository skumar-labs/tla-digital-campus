import { describe, expect, it } from 'vitest';
import { SEED_IDS } from '@/data/seed';
import { invoiceBalanceCents, invoiceStatus, isPartiallyPaid, validatePayment } from '@/domain/invoices';
import { adminMetrics } from '@/domain/metrics';
import type { CampusData } from '@/domain/types';
import { FIXED_NOW, seedAt } from '../helpers';

const TODAY = '2026-12-09';

describe('invoice status and balance', () => {
  const data = seedAt();
  const status = (id: string) => invoiceStatus(data, data.invoices[id]!, TODAY);

  it('derives paid / open / partial / overdue from payments and due date', () => {
    expect(status('inv-arjun-ielts')).toBe('paid'); // two instalments
    expect(status(SEED_IDS.emmaOpenInvoice)).toBe('open');
    expect(status('inv-kwame-celpip')).toBe('partial');
    expect(status('inv-diego-pte')).toBe('overdue');
  });

  it('marks overdue-and-partially-paid invoices as overdue but keeps the partial flag and balance', () => {
    const priya = data.invoices['inv-priya-celpip']!;
    expect(status(priya.id)).toBe('overdue');
    expect(isPartiallyPaid(data, priya)).toBe(true);
    expect(invoiceBalanceCents(data, priya)).toBe(38_000);
  });

  it('never returns a negative balance', () => {
    const over: CampusData = {
      ...data,
      payments: {
        ...data.payments,
        extra: {
          id: 'extra',
          invoiceId: 'inv-mei-a2',
          amountCents: 100,
          receivedDate: TODAY,
          method: 'cash',
          reference: '',
          clientRequestId: 'x',
          createdAtUtc: FIXED_NOW.toISOString(),
        },
      },
    };
    expect(invoiceBalanceCents(over, over.invoices['inv-mei-a2']!)).toBe(0);
  });
});

describe('validatePayment', () => {
  const data = seedAt();
  const base = {
    invoiceId: SEED_IDS.emmaOpenInvoice,
    amountCents: 20_000,
    receivedDate: TODAY,
    method: 'transfer' as const,
    reference: 'demo',
    clientRequestId: 'req-1',
  };

  it('accepts a partial payment up to the balance', () => {
    expect(validatePayment(data, base, TODAY).ok).toBe(true);
    expect(validatePayment(data, { ...base, amountCents: 48_000 }, TODAY).ok).toBe(true);
  });

  it('rejects zero, negative, fractional or excessive amounts', () => {
    for (const amountCents of [0, -100, 10.5, 48_001]) {
      expect(validatePayment(data, { ...base, amountCents }, TODAY)).toMatchObject({
        ok: false,
        error: { code: 'AMOUNT_INVALID' },
      });
    }
  });

  it('rejects a duplicate submission and a fully paid invoice', () => {
    expect(validatePayment(data, { ...base, clientRequestId: 'seed-pay-emma-1' }, TODAY)).toMatchObject({
      ok: false,
      error: { code: 'DUPLICATE' },
    });
    expect(validatePayment(data, { ...base, invoiceId: 'inv-mei-a2' }, TODAY)).toMatchObject({
      ok: false,
      error: { code: 'INVALID_TRANSITION' },
    });
  });

  it('rejects a future received date', () => {
    expect(validatePayment(data, { ...base, receivedDate: '2026-12-10' }, TODAY).ok).toBe(false);
  });
});

describe('adminMetrics (derived from seed, 2026-12-09 Toronto)', () => {
  const m = adminMetrics(seedAt(), FIXED_NOW);

  it('counts people and requests', () => {
    expect(m.activeStudents).toBe(10);
    expect(m.activeTeachers).toBe(3);
    expect(m.pendingRequests).toBe(1);
  });

  it('counts classes using Toronto day and Monday-start week boundaries', () => {
    expect(m.classesToday).toBe(3);
    expect(m.classesThisWeek).toBe(12);
  });

  it('derives money in cents', () => {
    expect(m.unpaidBalanceCents).toBe(306_000);
    expect(m.collectedThisMonthCents).toBe(215_000);
    expect(m.overdueInvoices).toBe(2);
  });

  it('groups active enrolments by language', () => {
    expect(m.activeEnrolmentsByLanguage).toEqual({ spanish: 4, english: 4, french: 2 });
  });

  it('lists the next upcoming scheduled sessions in order', () => {
    expect(m.nextSessions).toHaveLength(5);
    const starts = m.nextSessions.map((s) => s.startsAtUtc);
    expect([...starts].sort()).toEqual(starts);
    expect(m.nextSessions.every((s) => new Date(s.startsAtUtc) >= FIXED_NOW)).toBe(true);
  });
});
