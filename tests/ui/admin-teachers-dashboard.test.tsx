import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from './renderApp';

describe('admin dashboard', () => {
  it('offers quick actions and filtered metric links', async () => {
    renderApp({ path: '/admin', role: 'admin' });
    const actions = await screen.findByRole('region', { name: 'Quick actions' });
    for (const label of [
      'Register student',
      'Create enrolment',
      'Schedule class',
      'Review requests',
      'Create invoice',
      'Record payment',
    ]) {
      expect(within(actions).getByText(label)).toBeInTheDocument();
    }
    const figures = screen.getByRole('region', { name: 'Key figures' });
    expect(within(figures).getByRole('link', { name: /active students/i })).toHaveAttribute(
      'href',
      '/admin/students?status=active',
    );
    expect(within(figures).getByRole('link', { name: /pending requests/i })).toHaveAttribute(
      'href',
      '/admin/requests?tab=pending',
    );
  });

  it('highlights the pending request and overdue invoices', async () => {
    renderApp({ path: '/admin', role: 'admin' });
    const attention = (await screen.findByRole('heading', { name: 'Needs attention' })).closest(
      '[data-slot="card"]',
    ) as HTMLElement;
    expect(within(attention).getAllByText(/Arjun Mehta/).length).toBeGreaterThan(0);
    expect(within(attention).getAllByText('Overdue')).toHaveLength(2);
  });

  it('opens class details from the next classes list', async () => {
    const { user } = renderApp({ path: '/admin', role: 'admin' });
    await user.click((await screen.findAllByRole('button', { name: /open class details/i }))[0]!);
    expect(await screen.findByRole('dialog')).toHaveTextContent(/Toronto time/);
  });

  it('opens the schedule dialog from quick actions', async () => {
    const { user } = renderApp({ path: '/admin', role: 'admin' });
    const actions = await screen.findByRole('region', { name: 'Quick actions' });
    await user.click(within(actions).getByRole('button', { name: 'Schedule class' }));
    expect(await screen.findByRole('heading', { name: 'Schedule class' })).toBeInTheDocument();
  });
});

describe('admin teachers', () => {
  it('lists and searches teachers', async () => {
    const { user } = renderApp({ path: '/admin/teachers', role: 'admin' });
    expect(await screen.findByText('Showing 3 of 3 teachers')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Language'), 'french');
    expect(screen.getByText('Showing 1 of 3 teachers')).toBeInTheDocument();
  });

  it('adds a teacher who then appears in the persona switcher', async () => {
    const { user, router } = renderApp({ path: '/admin/teachers', role: 'admin' });
    await user.click(await screen.findByRole('button', { name: 'Add teacher' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Add teacher' }));
    expect(await within(dialog).findByText('Choose at least one language.')).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/first name/i), 'Ines');
    await user.type(within(dialog).getByLabelText(/last name/i), 'Duarte');
    await user.type(within(dialog).getByLabelText(/e-mail/i), 'ines.duarte@example.com');
    await user.click(within(dialog).getByLabelText('Spanish'));
    await user.click(within(dialog).getByRole('button', { name: 'Add teacher' }));
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/admin\/teachers\/tch-/));
    expect(await screen.findByRole('heading', { name: 'Ines Duarte' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /demo persona: academy admin/i }));
    expect(await screen.findByRole('menuitemradio', { name: /ines duarte/i })).toBeInTheDocument();
  });

  it('blocks deactivating a teacher with upcoming classes and lists them', async () => {
    const { user, campusStore } = renderApp({ path: '/admin/teachers/tch-sofia-martinez', role: 'admin' });
    await user.click(await screen.findByRole('button', { name: /edit details/i }));
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText('Status'), 'inactive');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent(/upcoming classes/i);
    expect(alert).toHaveTextContent(/Emma Wilson/);
    expect(campusStore.getState().data.teachers['tch-sofia-martinez']!.status).toBe('active');
  });

  it('flags overlapping availability windows before saving', async () => {
    const { user } = renderApp({ path: '/admin/teachers/tch-sofia-martinez', role: 'admin' });
    await user.click(await screen.findByRole('button', { name: 'Add window' }));
    // New window: Monday 09:00–17:00 overlaps Monday 09:00–19:00.
    expect(await screen.findByText('Availability windows overlap.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save availability' })).toBeDisabled();
  });

  it('rejects removing hours that upcoming classes need, listing the classes', async () => {
    const { user, campusStore } = renderApp({ path: '/admin/teachers/tch-sofia-martinez', role: 'admin' });
    await user.click(await screen.findByRole('button', { name: /remove saturday/i }));
    await user.click(screen.getByRole('button', { name: 'Save availability' }));
    await waitFor(async () => {
      const alerts = await screen.findAllByRole('alert');
      expect(
        alerts.some(
          (a) =>
            /outside working hours/.test(a.textContent ?? '') &&
            /Emma Wilson · Sat/.test(a.textContent ?? ''),
        ),
      ).toBe(true);
    });
    expect(
      campusStore.getState().data.teachers['tch-sofia-martinez']!.availability.some((w) => w.weekday === 6),
    ).toBe(true);
  });

  it('saves a valid availability change', async () => {
    const { user, campusStore } = renderApp({ path: '/admin/teachers/tch-daniel-okafor', role: 'admin' });
    // Daniel has no Saturday classes in the seed window.
    await user.click(await screen.findByRole('button', { name: /remove saturday/i }));
    await user.click(screen.getByRole('button', { name: 'Save availability' }));
    await waitFor(() =>
      expect(
        campusStore.getState().data.teachers['tch-daniel-okafor']!.availability.some((w) => w.weekday === 6),
      ).toBe(false),
    );
  });
});
