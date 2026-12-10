import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from './renderApp';

async function continueTo(user: ReturnType<typeof renderApp>['user'], step: string) {
  await user.click(screen.getByRole('button', { name: /continue/i }));
  await waitFor(() => expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent(step));
}

describe('enrolment wizard', () => {
  it('enrols a student with a weekly schedule and an invoice in one step', async () => {
    const { user, router, campusStore } = renderApp({ path: '/admin/enrol', role: 'admin' });
    const before = campusStore.getState().data;

    await user.click(await screen.findByRole('button', { name: /continue/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a student.');
    await user.selectOptions(screen.getByLabelText(/^student/i), 'stu-liam-obrien');
    await continueTo(user, 'Course');

    await user.selectOptions(screen.getByLabelText(/^course/i), 'crs-es-a2');
    await continueTo(user, 'Teacher');
    // Only qualified Spanish teachers are offered.
    expect(screen.queryByLabelText('Daniel Okafor')).not.toBeInTheDocument();
    await user.click(screen.getByLabelText('Sofia Martinez'));
    await continueTo(user, 'Terms');

    await user.clear(screen.getByLabelText(/enrolment start date/i));
    await user.type(screen.getByLabelText(/enrolment start date/i), '2026-12-14');
    await user.type(screen.getByLabelText(/agreed fee \(cad\)/i), '480');
    await continueTo(user, 'Schedule');

    await user.clear(screen.getByLabelText(/first class date/i));
    await user.type(screen.getByLabelText(/first class date/i), '2026-12-14');
    await user.selectOptions(screen.getByLabelText('Repeat'), '2');
    expect(await screen.findByText('2 classes ready to book.')).toBeInTheDocument();
    await continueTo(user, 'Review');

    expect(screen.getByText('Liam O’Brien'.replace('’', "'"))).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirm enrolment' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/students/stu-liam-obrien'));

    const after = campusStore.getState().data;
    const created = Object.values(after.enrolments).filter((e) => !before.enrolments[e.id]);
    expect(created).toHaveLength(1);
    expect(Object.values(after.sessions).filter((s) => s.enrolmentId === created[0]!.id)).toHaveLength(2);
    expect(Object.values(after.invoices).filter((i) => i.enrolmentId === created[0]!.id)).toHaveLength(1);
    expect(await screen.findAllByText('Spanish Fluency A2')).not.toHaveLength(0);
  });

  it('starts at the course step for a preselected student and blocks duplicate enrolments', async () => {
    const { user } = renderApp({ path: '/admin/enrol?studentId=stu-emma-wilson', role: 'admin' });
    expect(await screen.findByRole('listitem', { current: 'step' })).toHaveTextContent('Course');
    await user.selectOptions(screen.getByLabelText(/^course/i), 'crs-es-a1');
    await continueTo(user, 'Teacher');
    await user.click(screen.getByLabelText('Sofia Martinez'));
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/already has an active enrolment/i);
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Teacher');
  });

  it('identifies schedule conflicts and does not continue', async () => {
    const { user } = renderApp({ path: '/admin/enrol?studentId=stu-liam-obrien', role: 'admin' });
    await user.selectOptions(await screen.findByLabelText(/^course/i), 'crs-es-a2');
    await continueTo(user, 'Teacher');
    await user.click(screen.getByLabelText('Sofia Martinez'));
    await continueTo(user, 'Terms');
    await user.type(screen.getByLabelText(/agreed fee \(cad\)/i), '0');
    await continueTo(user, 'Schedule');
    // Sofia teaches Emma on Sat 12 Dec at 12:00.
    await user.clear(screen.getByLabelText(/first class date/i));
    await user.type(screen.getByLabelText(/first class date/i), '2026-12-12');
    fireEvent.change(screen.getByLabelText(/start time/i), { target: { value: '12:00' } });
    expect(await screen.findByText(/conflict — nothing will be booked/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(
      within(screen.getByRole('main'))
        .getAllByRole('alert')
        .some((a) => /conflict/i.test(a.textContent ?? '')),
    ).toBe(true);
  });
});
