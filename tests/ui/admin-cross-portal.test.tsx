import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createEnrolment } from '@/domain/enrolment';
import { studentOverview } from '@/domain/metrics';
import { ADMIN, FIXED_NOW, memoryStorage, testContext } from '../helpers';
import { renderApp } from './renderApp';

describe('cross-portal updates', () => {
  it('a new enrolment immediately changes the teacher’s and student’s dashboards', async () => {
    const storage = memoryStorage();
    const { user, campusStore } = renderApp({ path: '/admin', role: 'admin', storage });
    await screen.findByRole('heading', { name: 'Welcome back, Khushboo' });

    // Commit through the same pure command the wizard uses (wizard UI is covered separately).
    const result = createEnrolment(campusStore.getState().data, testContext(ADMIN), {
      studentId: 'stu-arjun-mehta',
      courseId: 'crs-fr-delf',
      teacherId: 'tch-camille-tremblay',
      startDate: '2026-12-09',
      agreedFeeCents: 0,
      schedule: {
        startDate: '2026-12-10',
        time: '13:00',
        count: 1,
        mode: 'online',
        allowOutsideAvailability: false,
      },
      invoice: null,
    });
    if (!result.ok) throw new Error(result.error.message);
    campusStore.getState().applyChanges(result.value.changes);

    await user.click(screen.getByRole('button', { name: /demo persona: academy admin/i }));
    await user.click(await screen.findByRole('menuitemradio', { name: /camille tremblay/i }));
    expect(await screen.findByRole('heading', { name: 'Good to see you, Camille' })).toBeInTheDocument();
    const figures = screen.getByRole('region', { name: 'Key figures' });
    // Lucía, Omar, Hannah + Arjun.
    expect(within(figures).getByText('My students').closest('div')?.parentElement).toHaveTextContent('4');
    const comingUp = screen
      .getByRole('heading', { name: 'Coming up' })
      .closest('[data-slot="card"]') as HTMLElement;
    expect(within(comingUp).getByText(/Arjun Mehta/)).toBeInTheDocument();
  });

  it('a cancelled class disappears from the student’s upcoming classes', async () => {
    const storage = memoryStorage();
    const admin = renderApp({ path: '/admin/calendar?view=agenda&date=2026-12-12', role: 'admin', storage });
    await admin.user.click(
      await screen.findByRole('button', { name: /Spanish Fluency A1: open class details/ }),
    );
    const dialog = await screen.findByRole('dialog');
    await admin.user.click(within(dialog).getByRole('button', { name: 'Cancel class' }));
    await admin.user.type(within(dialog).getByLabelText(/reason/i), 'Studio closed');
    await admin.user.click(within(dialog).getByRole('button', { name: 'Cancel class' }));
    await waitFor(() =>
      expect(admin.campusStore.getState().data.sessions['ses-emma-reschedule-demo']!.status).toBe(
        'cancelled',
      ),
    );
    admin.unmount();

    const student = renderApp({ path: '/student/notifications', role: 'student', storage });
    expect(await screen.findByText('Class cancelled')).toBeInTheDocument();
    expect(screen.getByText(/Reason: Studio closed/)).toBeInTheDocument();
    expect(
      studentOverview(student.campusStore.getState().data, 'stu-emma-wilson', FIXED_NOW).nextSession?.id,
    ).toBe('ses-emma-06');
  });
});
