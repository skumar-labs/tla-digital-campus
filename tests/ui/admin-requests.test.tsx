import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { scheduleSessions } from '@/domain/sessions';
import { torontoDateOf, torontoTimeOf } from '@/domain/time';
import { ADMIN, testContext } from '../helpers';
import { renderApp } from './renderApp';

describe('admin reschedule requests', () => {
  it('shows tabs with counts and the live validity of Arjun’s request', async () => {
    const { user } = renderApp({ path: '/admin/requests', role: 'admin' });
    expect(await screen.findByRole('tab', { name: /pending 1/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: /approved 1/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /declined 1/i })).toBeInTheDocument();
    expect(screen.getByText(/Proposed time is free/)).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /approved/i }));
    expect(screen.getByText(/Approved — see you at the studio/)).toBeInTheDocument();
  });

  it('approves: moves the original class (same ID) and updates counts', async () => {
    const { user, campusStore } = renderApp({ path: '/admin/requests', role: 'admin' });
    const request = campusStore.getState().data.rescheduleRequests['rr-arjun-pending']!;
    const sessionsBefore = Object.keys(campusStore.getState().data.sessions).length;
    await user.click(await screen.findByRole('button', { name: /approve arjun mehta’s request/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/note/i), 'See you then');
    await user.click(within(dialog).getByRole('button', { name: 'Approve request' }));
    await waitFor(() =>
      expect(campusStore.getState().data.rescheduleRequests[request.id]!.status).toBe('approved'),
    );
    const session = campusStore.getState().data.sessions['ses-arjun-03']!;
    expect(session.startsAtUtc).toBe(request.proposedStartsAtUtc);
    expect(Object.keys(campusStore.getState().data.sessions)).toHaveLength(sessionsBefore);
    expect(await screen.findByRole('tab', { name: /pending 0/i })).toBeInTheDocument();
    expect(screen.getByText('No pending requests')).toBeInTheDocument();
  });

  it('declines with a required reason and keeps the original time', async () => {
    const { user, campusStore } = renderApp({ path: '/admin/requests', role: 'admin' });
    const before = campusStore.getState().data.sessions['ses-arjun-03'];
    await user.click(await screen.findByRole('button', { name: /decline arjun mehta’s request/i }));
    const dialog = await screen.findByRole('dialog');
    const submit = within(dialog).getByRole('button', { name: 'Decline request' });
    expect(submit).toBeDisabled();
    await user.type(within(dialog).getByLabelText(/reason/i), 'Daniel is fully booked');
    await user.click(submit);
    await waitFor(() =>
      expect(campusStore.getState().data.rescheduleRequests['rr-arjun-pending']).toMatchObject({
        status: 'declined',
        decisionNote: 'Daniel is fully booked',
      }),
    );
    expect(campusStore.getState().data.sessions['ses-arjun-03']).toBe(before);
  });

  it('revalidates against the latest schedule: a stale request cannot be approved', async () => {
    const { user, campusStore } = renderApp({ path: '/admin/requests', role: 'admin' });
    const request = campusStore.getState().data.rescheduleRequests['rr-arjun-pending']!;
    // Another booking takes Daniel's proposed slot after the request was made.
    const booked = scheduleSessions(campusStore.getState().data, testContext(ADMIN), {
      enrolmentId: 'enr-kwame-celpip',
      startDate: torontoDateOf(request.proposedStartsAtUtc),
      time: torontoTimeOf(request.proposedStartsAtUtc),
      count: 1,
      mode: 'online',
      allowOutsideAvailability: false,
    });
    if (!booked.ok) throw new Error(booked.error.message);
    campusStore.getState().applyChanges(booked.value.changes);

    expect(await screen.findByText(/overlaps another class/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /approve arjun mehta’s request/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/overlaps/);
    expect(within(dialog).getByRole('button', { name: 'Approve request' })).toBeDisabled();
    expect(campusStore.getState().data.rescheduleRequests[request.id]!.status).toBe('pending');
  });
});
