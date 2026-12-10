import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SEED_IDS } from '@/data/seed';
import { torontoWallTimeToUtcOrThrow } from '@/domain/time';
import { renderApp } from './renderApp';

const DEMO = SEED_IDS.emmaRescheduleSession;

describe('Student Portal', () => {
  it('dashboard leads with the next lesson, then tasks, feedback and progress; fees last', async () => {
    renderApp({ path: '/student', role: 'student' });
    expect(await screen.findByRole('heading', { name: 'Hello, Emma' })).toBeInTheDocument();
    const next = screen.getByRole('region', { name: 'Next lesson' });
    expect(next).toHaveTextContent('Spanish Fluency A1');
    expect(next).toHaveTextContent('Saturday, December 12 · 12:00 PM');
    expect(next).toHaveTextContent('with Sofia Martinez');
    expect(within(next).getByRole('link', { name: 'Request reschedule' })).toHaveAttribute(
      'href',
      `/student/classes/${DEMO}?reschedule=1`,
    );
    expect(within(next).getByRole('link', { name: 'View lesson details' })).toHaveAttribute(
      'href',
      `/student/classes/${DEMO}`,
    );
    expect(screen.getByText('Write about your weekend plans')).toBeInTheDocument();
    expect(screen.getByText('Due Fri Dec 11')).toBeInTheDocument(); // two days ahead, not overdue
    expect(screen.getByRole('link', { name: /3\s*Lessons completed/ })).toBeInTheDocument();
    expect(screen.getByText(/Muy bien, Emma/)).toBeInTheDocument();
    expect(screen.getByText(/^Balance due:/)).toHaveTextContent('$480.00');
    // Only Emma's own records.
    expect(screen.queryByText(/Mei Chen|Arjun|Diego/)).not.toBeInTheDocument();
  });

  it('classes list shows only own classes with filters, and blocks other students’ classes', async () => {
    const { user, campusStore } = renderApp({ path: '/student/classes', role: 'student' });
    expect(await screen.findByRole('heading', { name: 'My classes', level: 1 })).toBeInTheDocument();
    const own = Object.values(campusStore.getState().data.sessions).filter(
      (s) => s.studentId === SEED_IDS.emma,
    ).length;
    await user.click(screen.getByRole('button', { name: /^All \(/ }));
    expect(screen.getByRole('button', { name: /^All \(/ })).toHaveTextContent(`All (${own})`);
    expect(screen.getAllByRole('link', { name: 'Spanish Fluency A1' })).toHaveLength(own);
    await user.click(screen.getByRole('button', { name: /^Previous/ }));
    expect(screen.getAllByText('Attended').length).toBe(3);
  });

  it('shows class details with simulated join, and hides another student’s class', async () => {
    const { user, unmount } = renderApp({ path: `/student/classes/${DEMO}`, role: 'student' });
    expect(await screen.findByRole('heading', { name: 'Spanish Fluency A1', level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/Sat Dec 12, 12:00 PM–1:00 PM/)).toBeInTheDocument();
    expect(screen.getByText('60 minutes')).toBeInTheDocument();
    expect(screen.getByText('Spanish · A1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Join class (simulated)' }));
    expect(await screen.findByRole('dialog', { name: 'Join class (simulated)' })).toHaveTextContent(
      /no call is started/,
    );
    unmount();
    renderApp({ path: '/student/classes/ses-mei-03', role: 'student' });
    expect(await screen.findByText('Class not available')).toBeInTheDocument();
  });

  it('requests a reschedule with a suggested slot; the class keeps its time; admin sees the request', async () => {
    const { user, campusStore, storage, unmount } = renderApp({
      path: `/student/classes/${DEMO}?reschedule=1`,
      role: 'student',
    });
    const dialog = await screen.findByRole('dialog', { name: 'Request a new time' });
    const before = campusStore.getState().data.sessions[DEMO];
    const suggestion = within(dialog).getAllByRole('radio')[0]!;
    expect(suggestion).toBeChecked();
    await user.click(within(dialog).getByRole('button', { name: 'Review request' }));
    expect(await within(dialog).findByText(/Give a short reason/)).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/reason/i), 'Family lunch on Saturday.');
    await user.click(within(dialog).getByRole('button', { name: 'Review request' }));
    const review = await screen.findByRole('dialog', { name: 'Review your request' });
    expect(review).toHaveTextContent('Sat Dec 12, 12:00 PM–1:00 PM');
    await user.click(within(review).getByRole('button', { name: 'Send request' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    const data = campusStore.getState().data;
    expect(data.sessions[DEMO]).toEqual(before);
    const pending = Object.values(data.rescheduleRequests).filter(
      (r) => r.sessionId === DEMO && r.status === 'pending',
    );
    expect(pending).toHaveLength(1);
    expect(screen.getByRole('list', { name: 'Reschedule requests' })).toHaveTextContent('Pending');
    expect(screen.queryByRole('button', { name: /request reschedule/i })).not.toBeInTheDocument();
    unmount();

    renderApp({ path: '/admin/requests', role: 'admin', storage });
    expect(await screen.findAllByText(/Family lunch on Saturday\./)).not.toHaveLength(0);
  });

  it('rejects a manual time outside the teacher’s hours before review', async () => {
    const { user } = renderApp({ path: `/student/classes/${DEMO}?reschedule=1`, role: 'student' });
    const dialog = await screen.findByRole('dialog', { name: 'Request a new time' });
    await user.click(within(dialog).getByRole('radio', { name: 'Another time' }));
    await user.type(within(dialog).getByLabelText(/^date/i), '2026-12-12');
    await user.type(within(dialog).getByLabelText(/start time/i), '17:00');
    expect(await within(dialog).findByText(/outside Sofia Martinez's working hours/)).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/reason/i), 'Evening works better.');
    await user.click(within(dialog).getByRole('button', { name: 'Review request' }));
    expect(screen.queryByRole('dialog', { name: 'Review your request' })).not.toBeInTheDocument();
  });

  it('shows the academy’s decline reason and its notification links to the class', async () => {
    const { service, personaStore, user, router } = renderApp({
      path: '/student/notifications',
      role: 'student',
    });
    const requested = await service.requestReschedule({
      sessionId: DEMO,
      proposedStartsAtUtc: torontoWallTimeToUtcOrThrow('2026-12-12', '14:00'),
      reason: 'Family lunch.',
    });
    if (!requested.ok) throw new Error(requested.error.message);
    personaStore.getState().setRole('admin');
    expect((await service.declineRequest(requested.value.value.id, 'Sofia is away that afternoon.')).ok).toBe(
      true,
    );
    personaStore.getState().setStudent(SEED_IDS.emma);
    // The role guard moved away while the admin persona was active; return to the inbox.
    await router.navigate('/student/notifications');
    const item = (await screen.findByText('Reschedule declined')).closest('li')!;
    await user.click(within(item).getByRole('link', { name: 'Open' }));
    expect(router.state.location.pathname).toBe(`/student/classes/${DEMO}`);
    expect(await screen.findByText(/Academy’s reason: Sofia is away that afternoon\./)).toBeInTheDocument();
  });

  it('submits homework with validation and confirmation; reviewed work shows feedback', async () => {
    const { user, campusStore } = renderApp({
      path: '/student/homework?homework=hw-emma-weekend',
      role: 'student',
    });
    const dialog = await screen.findByRole('dialog', { name: 'Write about your weekend plans' });
    // Due Friday, two days after the fixed Wednesday clock: not "was due".
    expect(within(dialog).getByText(/Due Fri Dec 11 \(in 2 days\)/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Submit homework' }));
    expect(await within(dialog).findByText(/Write your response/)).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/your response/i), 'El sábado voy a cocinar paella.');
    await user.click(within(dialog).getByRole('button', { name: 'Submit homework' }));
    expect(within(dialog).getByText('Submit this response?')).toBeInTheDocument();
    expect(campusStore.getState().data.homework['hw-emma-weekend']!.status).toBe('assigned');
    await user.click(within(dialog).getByRole('button', { name: 'Confirm and submit' }));
    await waitFor(() =>
      expect(campusStore.getState().data.homework['hw-emma-weekend']).toMatchObject({
        status: 'submitted',
        studentResponse: 'El sábado voy a cocinar paella.',
      }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: /^Submitted \(1\)/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Reviewed/ }));
    await user.click(screen.getByRole('button', { name: 'View Introduce yourself' }));
    const reviewed = await screen.findByRole('dialog', { name: 'Introduce yourself' });
    expect(within(reviewed).getByRole('region', { name: 'Teacher feedback' })).toHaveTextContent(
      'Score 85/100',
    );
  });

  it('progress shows the latest assessment, skill trends with a data table, and attendance', async () => {
    const { user } = renderApp({ path: '/student/progress', role: 'student' });
    expect(await screen.findByRole('heading', { name: 'My progress', level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/not a CEFR level or an official exam result/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Speaking: 3 out of 5' })).toBeInTheDocument();
    // The chart is code-split; once loaded each panel carries a text summary for screen readers.
    const summaries = await screen.findAllByText(/^\. 3 assessments: /, {}, { timeout: 10_000 });
    const speaking = summaries.find((s) => s.closest('figure')?.textContent?.startsWith('Speaking'));
    expect(speaking).toHaveTextContent(/2 out of 5 on November 26, 3 out of 5 on December 3/);
    expect(summaries).toHaveLength(4); // one per skill
    await user.click(screen.getByText('Show the data as a table'));
    const table = screen.getByRole('table', { name: /skill ratings by assessment date/i });
    expect(within(table).getAllByRole('row')).toHaveLength(4); // header + 3 assessments
    expect(screen.getByText(/3 lessons completed · 3 attended/)).toBeInTheDocument();
  });

  it('payments are read-only, own invoices only, with history and details', async () => {
    const { user, unmount } = renderApp({ path: '/student/payments', role: 'student' });
    expect(await screen.findByRole('heading', { name: 'Payments', level: 1 })).toBeInTheDocument();
    const summary = screen.getByRole('region', { name: 'Fee summary' });
    expect(summary).toHaveTextContent('Balance due$480.00');
    expect(screen.getByRole('list', { name: 'Payment history' })).toHaveTextContent('$480.00');
    expect(screen.queryByRole('button', { name: /pay/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Details for TLA-INV-1051' }));
    expect(await screen.findByRole('dialog', { name: 'TLA-INV-1051' })).toHaveTextContent(
      'No payments recorded yet.',
    );
    unmount();
    renderApp({ path: '/student/payments?invoice=inv-diego-pte', role: 'student' });
    expect(await screen.findByRole('dialog', { name: 'Invoice not available' })).toBeInTheDocument();
  });
});
