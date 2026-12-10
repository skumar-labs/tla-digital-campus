import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { invoiceBalanceCents } from '@/domain/invoices';
import { memoryStorage } from '../helpers';
import { renderApp } from './renderApp';

const EMMA_INVOICE = 'inv-emma-current';

describe('admin payments', () => {
  it('shows fee figures, filters invoices and switches to payment history', async () => {
    const { user } = renderApp({ path: '/admin/payments?status=unpaid', role: 'admin' });
    const summary = await screen.findByRole('region', { name: 'Fee summary' });
    expect(summary).toHaveTextContent('$3,060.00');
    expect(summary).toHaveTextContent('$2,150.00');
    expect(screen.getByRole('status')).toHaveTextContent(/Showing \d+ of 13 invoices/);
    await user.selectOptions(screen.getByLabelText('Status'), 'overdue');
    expect(screen.getByRole('status')).toHaveTextContent('Showing 2 of 13 invoices');
    await user.click(screen.getByRole('tab', { name: 'Payment history' }));
    expect(screen.getByRole('status')).toHaveTextContent(/payments/);
  });

  it('records a partial then a full payment for Emma, reflected in her portal', async () => {
    const storage = memoryStorage();
    const { user, campusStore, unmount } = renderApp({
      path: '/admin/payments?q=1051',
      role: 'admin',
      storage,
    });
    await user.click((await screen.findAllByRole('button', { name: 'Record payment for TLA-INV-1051' }))[0]!);
    let dialog = await screen.findByRole('dialog');
    const amount = within(dialog).getByLabelText(/amount/i);
    expect(amount).toHaveValue('480.00');
    await user.clear(amount);
    await user.type(amount, '500');
    await user.click(within(dialog).getByRole('button', { name: 'Record payment' }));
    expect(await within(dialog).findByText(/cannot exceed the balance/i)).toBeInTheDocument();

    await user.clear(amount);
    await user.type(amount, '200');
    await user.click(within(dialog).getByRole('button', { name: 'Record payment' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const data = () => campusStore.getState().data;
    expect(invoiceBalanceCents(data(), data().invoices[EMMA_INVOICE]!)).toBe(28_000);
    expect(screen.getAllByText('Partially paid').length).toBeGreaterThan(0);

    await user.click(screen.getAllByRole('button', { name: 'Record payment for TLA-INV-1051' })[0]!);
    dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText(/amount/i)).toHaveValue('280.00');
    // Double submission records only one payment.
    const submit = within(dialog).getByRole('button', { name: 'Record payment' });
    await user.dblClick(submit);
    await waitFor(() => expect(invoiceBalanceCents(data(), data().invoices[EMMA_INVOICE]!)).toBe(0));
    expect(Object.values(data().payments).filter((p) => p.invoiceId === EMMA_INVOICE)).toHaveLength(2);
    unmount();

    // Emma's dashboard (same storage = same browser) shows nothing outstanding.
    renderApp({ path: '/student', role: 'student', storage });
    expect(await screen.findByRole('heading', { name: 'Hello, Emma' })).toBeInTheDocument();
    expect(screen.getByText(/^Balance due:/)).toHaveTextContent('Balance due: $0.00');
  });

  it('simulates a reminder for Diego after confirmation', async () => {
    const { user, campusStore } = renderApp({ path: '/admin/payments?invoice=inv-diego-pte', role: 'admin' });
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'TLA-INV-1045' })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /send reminder/i }));
    const confirm = await screen.findByRole('alertdialog');
    expect(confirm).toHaveTextContent(/no e-mail or text message is sent/i);
    await user.click(within(confirm).getByRole('button', { name: 'Simulate reminder' }));
    await waitFor(() =>
      expect(
        Object.values(campusStore.getState().data.notifications).some(
          (n) => n.recipientId === 'stu-diego-ramirez' && n.simulated && n.title === 'Payment reminder',
        ),
      ).toBe(true),
    );
  });

  it('creates an invoice and opens it', async () => {
    const { user, campusStore } = renderApp({ path: '/admin/payments', role: 'admin' });
    await user.click(await screen.findByRole('button', { name: 'Create invoice' }));
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText(/enrolment/i), 'enr-liam-es-a1');
    const amount = within(dialog).getByLabelText(/amount/i);
    await user.clear(amount);
    await user.type(amount, '0');
    await user.click(within(dialog).getByRole('button', { name: 'Create invoice' }));
    expect(await within(dialog).findByText('The amount must be greater than zero.')).toBeInTheDocument();
    await user.clear(amount);
    await user.type(amount, '240.50');
    await user.click(within(dialog).getByRole('button', { name: 'Create invoice' }));
    expect(await screen.findByRole('heading', { name: 'TLA-INV-1054' })).toBeInTheDocument();
    expect(
      Object.values(campusStore.getState().data.invoices).find((i) => i.reference === 'TLA-INV-1054')
        ?.amountCents,
    ).toBe(24_050);
  });
});
