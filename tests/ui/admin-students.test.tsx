import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from './renderApp';

describe('admin students', () => {
  it('lists, searches and filters students with result counts', async () => {
    const { user } = renderApp({ path: '/admin/students', role: 'admin' });
    expect(await screen.findByRole('heading', { name: 'Students' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Showing 12 of 12 students');

    await user.type(screen.getByLabelText('Search'), 'emma');
    expect(screen.getByRole('status')).toHaveTextContent('Showing 1 of 12 students');

    await user.clear(screen.getByLabelText('Search'));
    await user.selectOptions(screen.getByLabelText('Language'), 'french');
    expect(screen.getByRole('status')).toHaveTextContent('Showing 2 of 12 students');

    await user.selectOptions(screen.getByLabelText('Status'), 'paused');
    expect(await screen.findByText('No students match')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Clear filters' })[0]!);
    expect(screen.getByRole('status')).toHaveTextContent('Showing 12 of 12 students');
  });

  it('opens filtered from a URL (dashboard metric links)', async () => {
    renderApp({ path: '/admin/students?status=active', role: 'admin' });
    expect(await screen.findByRole('status')).toHaveTextContent('Showing 10 of 12 students');
  });

  it('registers a student with validation and rejects duplicate e-mails', async () => {
    const { user, router, campusStore } = renderApp({ path: '/admin/students/new', role: 'admin' });
    await user.click(await screen.findByRole('button', { name: 'Register student' }));
    expect(await screen.findByText('Enter a first name.')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/first name/i), 'Zara');
    await user.type(screen.getByLabelText(/last name/i), 'Okonkwo');
    await user.type(screen.getByLabelText(/e-mail/i), 'EMMA.wilson@example.com');
    await user.click(screen.getByRole('button', { name: 'Register student' }));
    expect(await screen.findByText(/already uses this e-mail/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/e-mail/i)).toHaveAttribute('aria-invalid', 'true');

    await user.clear(screen.getByLabelText(/e-mail/i));
    await user.type(screen.getByLabelText(/e-mail/i), 'zara.okonkwo@example.com');
    await user.click(screen.getByRole('button', { name: 'Register student' }));
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/admin\/students\/stu-/));
    expect(await screen.findByRole('heading', { name: 'Zara Okonkwo' })).toBeInTheDocument();
    expect(Object.values(campusStore.getState().data.students)).toHaveLength(13);
  });

  it('continues to enrolment after registering from the wizard', async () => {
    const { user, router } = renderApp({ path: '/admin/students/new?returnTo=enrol', role: 'admin' });
    await user.type(await screen.findByLabelText(/first name/i), 'Ines');
    await user.type(screen.getByLabelText(/last name/i), 'Duarte');
    await user.type(screen.getByLabelText(/e-mail/i), 'ines.duarte@example.com');
    await user.click(screen.getByRole('button', { name: 'Register and continue' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/enrol'));
    expect(router.state.location.search).toMatch(/studentId=stu-/);
  });

  it('shows the profile workspace and edits the profile', async () => {
    const { user, campusStore } = renderApp({ path: '/admin/students/stu-emma-wilson', role: 'admin' });
    expect(await screen.findByRole('heading', { name: 'Emma Wilson' })).toBeInTheDocument();
    for (const title of [
      'Enrolments',
      'Upcoming classes',
      'Previous classes',
      'Progress',
      'Homework',
      'Invoices and payments',
    ]) {
      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
    }
    expect(screen.getByText('TLA-INV-1051')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /edit profile/i }));
    const dialog = await screen.findByRole('dialog');
    const goals = within(dialog).getByLabelText(/learning goals/i);
    await user.clear(goals);
    await user.type(goals, 'Order dinner in Spanish.');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(campusStore.getState().data.students['stu-emma-wilson']!.goals).toBe('Order dinner in Spanish.');
  });

  it('explains why an active student with classes cannot be paused', async () => {
    const { user, campusStore } = renderApp({ path: '/admin/students/stu-emma-wilson', role: 'admin' });
    await user.click(await screen.findByRole('button', { name: /edit profile/i }));
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText('Status'), 'paused');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/upcoming class/i);
    expect(campusStore.getState().data.students['stu-emma-wilson']!.status).toBe('active');
  });

  it('opens a class from the profile and shows its details', async () => {
    const { user } = renderApp({ path: '/admin/students/stu-emma-wilson', role: 'admin' });
    const upcoming = (await screen.findByRole('heading', { name: 'Upcoming classes' })).closest(
      '[data-slot="card"]',
    )!;
    await user.click(
      within(upcoming as HTMLElement).getAllByRole('button', { name: /open class details/i })[0]!,
    );
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Spanish Fluency A1' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /edit or reschedule/i })).toBeInTheDocument();
  });

  it('shows a helpful state for an unknown student', async () => {
    renderApp({ path: '/admin/students/stu-nobody', role: 'admin' });
    expect(await screen.findByText('Student not found')).toBeInTheDocument();
  });
});
