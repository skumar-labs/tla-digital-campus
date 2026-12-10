import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from './renderApp';

describe('admin courses', () => {
  it('filters by language and status with counts', async () => {
    const { user } = renderApp({ path: '/admin/courses', role: 'admin' });
    expect(await screen.findByText('Showing 9 of 10 courses')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Status'), 'archived');
    expect(screen.getByText('Showing 1 of 10 courses')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Status'), '');
    await user.selectOptions(screen.getByLabelText('Language'), 'french');
    expect(screen.getByText('Showing 2 of 10 courses')).toBeInTheDocument();
  });

  it('adds a course and rejects a duplicate name', async () => {
    const { user, campusStore } = renderApp({ path: '/admin/courses', role: 'admin' });
    await user.click(await screen.findByRole('button', { name: 'Add course' }));
    let dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/course name/i), 'ielts preparation');
    await user.click(within(dialog).getByRole('button', { name: 'Add course' }));
    expect(await within(dialog).findByText('A course with this name already exists.')).toBeInTheDocument();

    await user.clear(within(dialog).getByLabelText(/course name/i));
    await user.type(within(dialog).getByLabelText(/course name/i), 'French Conversation A1');
    await user.selectOptions(within(dialog).getByLabelText('Language'), 'french');
    await user.click(within(dialog).getByRole('button', { name: 'Add course' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(
      Object.values(campusStore.getState().data.courses).some((c) => c.name === 'French Conversation A1'),
    ).toBe(true);
    dialog = screen.getByRole('main');
    expect(within(dialog).getAllByText('French Conversation A1').length).toBeGreaterThan(0);
  });

  it('refuses a duration change while classes are scheduled', async () => {
    const { user, campusStore } = renderApp({ path: '/admin/courses', role: 'admin' });
    await user.click((await screen.findAllByRole('button', { name: 'Edit Spanish Fluency A1' }))[0]!);
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText('Class length'), '90');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/duration cannot change/i);
    expect(campusStore.getState().data.courses['crs-es-a1']!.durationMinutes).toBe(60);
  });

  it('archives after confirmation and keeps enrolments', async () => {
    const { user, campusStore } = renderApp({ path: '/admin/courses', role: 'admin' });
    const before = campusStore.getState().data.enrolments;
    await user.click((await screen.findAllByRole('button', { name: 'Archive Interview Coaching' }))[0]!);
    const confirm = await screen.findByRole('alertdialog');
    expect(confirm).toHaveTextContent(/Existing enrolments, classes and invoices are kept/);
    await user.click(within(confirm).getByRole('button', { name: 'Archive course' }));
    await waitFor(() =>
      expect(campusStore.getState().data.courses['crs-en-interview']!.status).toBe('archived'),
    );
    expect(campusStore.getState().data.enrolments).toBe(before);
  });
});
