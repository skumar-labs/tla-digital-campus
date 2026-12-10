import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { torontoDateOf, torontoTimeOf } from '@/domain/time';
import { renderApp } from './renderApp';

function setField(label: RegExp | string, value: string) {
  fireEvent.change(within(screen.getByRole('dialog')).getByLabelText(label), { target: { value } });
}

describe('admin calendar', () => {
  it('navigates weeks and filters by teacher', async () => {
    const { user } = renderApp({ path: '/admin/calendar', role: 'admin' });
    expect(await screen.findByRole('heading', { name: 'Dec 7 – Dec 13, 2026' })).toBeInTheDocument();
    const total = Number(/(\d+)/.exec(screen.getByRole('status').textContent ?? '')![1]);
    await user.selectOptions(screen.getByLabelText('Teacher'), 'tch-sofia-martinez');
    const sofia = Number(/(\d+)/.exec(screen.getByRole('status').textContent ?? '')![1]);
    expect(sofia).toBeLessThan(total);
    await user.click(screen.getByRole('button', { name: 'Next week' }));
    expect(screen.getByRole('heading', { name: 'Dec 14 – Dec 20, 2026' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Today' }));
    expect(screen.getByRole('heading', { name: 'Dec 7 – Dec 13, 2026' })).toBeInTheDocument();
  });

  it('opens a single day from the dashboard link', async () => {
    renderApp({ path: '/admin/calendar?view=agenda&date=2026-12-09&status=scheduled', role: 'admin' });
    expect(await screen.findByRole('status')).toHaveTextContent('3 classes on this day');
  });

  it('schedules a one-time class', async () => {
    const { user, campusStore } = renderApp({ path: '/admin/calendar', role: 'admin' });
    const before = Object.keys(campusStore.getState().data.sessions).length;
    await user.click((await screen.findAllByRole('button', { name: 'Schedule class' }))[0]!);
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText(/enrolment/i), 'enr-emma-es-a1');
    setField(/first class date/i, '2026-12-13');
    setField(/start time/i, '15:00');
    expect(await within(dialog).findByText('1 class ready to book.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Schedule class' }));
    await waitFor(() => expect(Object.keys(campusStore.getState().data.sessions)).toHaveLength(before + 1));
  });

  it('shows conflicts in a recurring series and books nothing', async () => {
    const { user, campusStore } = renderApp({ path: '/admin/calendar', role: 'admin' });
    const before = campusStore.getState().data.sessions;
    await user.click((await screen.findAllByRole('button', { name: 'Schedule class' }))[0]!);
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText(/enrolment/i), 'enr-liam-es-a1');
    setField(/first class date/i, '2026-12-10');
    setField(/start time/i, '12:00');
    await user.selectOptions(within(dialog).getByLabelText('Repeat'), '3');
    expect(await within(dialog).findByText(/1 of 3 classes conflict/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /schedule 3 classes/i })).toBeDisabled();
    expect(campusStore.getState().data.sessions).toBe(before);
  });

  it('requires an explicit override outside working hours', async () => {
    const { user, campusStore } = renderApp({ path: '/admin/calendar', role: 'admin' });
    const before = Object.keys(campusStore.getState().data.sessions).length;
    await user.click((await screen.findAllByRole('button', { name: 'Schedule class' }))[0]!);
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText(/enrolment/i), 'enr-emma-es-a1');
    setField(/first class date/i, '2026-12-13');
    setField(/start time/i, '09:00');
    const submit = within(dialog).getByRole('button', { name: 'Schedule class' });
    await waitFor(() => expect(submit).toBeDisabled());
    await user.click(within(dialog).getByLabelText(/i confirm booking outside/i));
    await user.click(submit);
    await waitFor(() => expect(Object.keys(campusStore.getState().data.sessions)).toHaveLength(before + 1));
  });

  it('cancels a class with a reason and auto-declines its pending request', async () => {
    const { user, campusStore } = renderApp({
      path: '/admin/calendar?week=2026-12-14&view=agenda',
      role: 'admin',
    });
    await user.click(await screen.findByRole('button', { name: /IELTS Preparation: open class details/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Pending')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel class' }));
    expect(within(dialog).getByText(/declined automatically/)).toBeInTheDocument();
    const confirm = within(dialog).getByRole('button', { name: 'Cancel class' });
    expect(confirm).toBeDisabled();
    await user.type(within(dialog).getByLabelText(/reason/i), 'Teacher unavailable');
    await user.click(confirm);
    await waitFor(() =>
      expect(campusStore.getState().data.sessions['ses-arjun-03']!.status).toBe('cancelled'),
    );
    expect(campusStore.getState().data.rescheduleRequests['rr-arjun-pending']).toMatchObject({
      status: 'declined',
      decisionNote: 'Session cancelled',
    });
  });

  it('moves a class, keeping its ID', async () => {
    const { user, campusStore } = renderApp({
      path: '/admin/calendar?view=agenda&date=2026-12-12',
      role: 'admin',
    });
    const emma = campusStore.getState().data.sessions['ses-emma-reschedule-demo']!;
    await user.click(await screen.findByRole('button', { name: /Spanish Fluency A1: open class details/ }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(/Dec 12/);
    await user.click(within(dialog).getByRole('button', { name: /edit or reschedule/i }));
    setField(/^date/i, '2026-12-13');
    setField(/start time/i, '15:00');
    expect(await within(dialog).findByText(/Available: no conflicts/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Save new time' }));
    await waitFor(() => {
      const moved = campusStore.getState().data.sessions[emma.id]!;
      expect(torontoDateOf(moved.startsAtUtc)).toBe('2026-12-13');
      expect(torontoTimeOf(moved.startsAtUtc)).toBe('15:00');
    });
  });
});
