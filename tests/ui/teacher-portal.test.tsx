import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from './renderApp';

const DEMO = 'ses-emma-completion-demo';

describe('Teacher Portal', () => {
  it('dashboard shows actionable work and links to filtered views', async () => {
    const { user, router } = renderApp({ path: '/teacher', role: 'teacher' });
    expect(await screen.findByRole('heading', { name: 'Good to see you, Sofia' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Next lesson' })).toBeInTheDocument();
    expect(screen.queryByText(/phase 3/i)).not.toBeInTheDocument();
    const awaiting = screen.getByRole('link', { name: /awaiting completion/i });
    expect(awaiting).toHaveAttribute('href', '/teacher/schedule?status=awaiting');
    expect(screen.getByRole('link', { name: /homework to review/i })).toHaveAttribute(
      'href',
      '/teacher/homework?status=submitted',
    );
    await user.click(screen.getByRole('link', { name: 'Complete lesson' }));
    expect(router.state.location.pathname).toBe('/teacher/schedule');
    expect(await screen.findByRole('dialog', { name: 'Complete lesson' })).toBeInTheDocument();
  });

  it('schedule lists only the teacher’s lessons and filters awaiting completion', async () => {
    renderApp({ path: '/teacher/schedule?status=awaiting', role: 'teacher' });
    expect(await screen.findByRole('heading', { name: 'Lessons awaiting completion' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('1 lesson awaiting completion');
    expect(screen.getAllByText('Emma Wilson').length).toBeGreaterThan(0);
  });

  it('completes the demo lesson with homework and progress, then shows it completed', async () => {
    const { user, campusStore } = renderApp({
      path: `/teacher/schedule?lesson=${DEMO}&complete=1`,
      role: 'teacher',
    });
    const dialog = await screen.findByRole('dialog', { name: 'Complete lesson' });
    const form = within(dialog);

    // Validation first: nothing chosen.
    await user.click(form.getByRole('button', { name: 'Complete lesson' }));
    expect(await form.findByText('Check the highlighted fields.')).toBeInTheDocument();
    expect(campusStore.getState().data.sessions[DEMO]!.status).toBe('scheduled');

    await user.click(form.getByRole('radio', { name: 'Present' }));
    await user.type(form.getByLabelText(/topics covered/i), 'Ordering food');
    await user.type(form.getByLabelText(/lesson notes/i), 'Confident with restaurant vocabulary.');
    // Errors re-validate live once fixed: no stale summary.
    expect(form.queryByText('Check the highlighted fields.')).not.toBeInTheDocument();
    await user.click(form.getByRole('checkbox', { name: 'Assign homework' }));
    await user.type(form.getByLabelText(/homework title/i), 'Menu dialogue');
    await user.type(form.getByLabelText(/^instructions/i), 'Write a six-line dialogue.');
    await user.clear(form.getByLabelText(/due date/i));
    await user.type(form.getByLabelText(/due date/i), '2026-12-15');
    await user.click(form.getByRole('checkbox', { name: /record progress/i }));
    await user.selectOptions(form.getByLabelText('Speaking'), '4');
    await user.type(form.getByLabelText(/performance observations/i), 'Speaking more fluently.');
    await user.click(form.getByRole('button', { name: 'Complete lesson' }));

    await waitFor(() => expect(campusStore.getState().data.sessions[DEMO]!.status).toBe('completed'));
    const data = campusStore.getState().data;
    expect(data.sessions[DEMO]!.lessonNotes).toMatch(/^Topics covered: Ordering food/);
    expect(
      Object.values(data.homework).some((h) => h.title === 'Menu dialogue' && h.sessionId === DEMO),
    ).toBe(true);
    expect(
      Object.values(data.progressEntries).some((p) => p.sessionId === DEMO && p.ratings.speaking === 4),
    ).toBe(true);
    expect(
      Object.values(data.notifications).some(
        (n) => n.recipientId === 'stu-emma-wilson' && n.title === 'Lesson notes added',
      ),
    ).toBe(true);
    // The dialog closes; the lesson is no longer awaiting completion.
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Show lessons to complete' })).not.toBeInTheDocument();
  });

  it('teacher completion reaches the student dashboard and notifications (shared data)', async () => {
    const teacherView = renderApp({ path: '/teacher', role: 'teacher' });
    const result = await teacherView.service.completeLesson({
      sessionId: DEMO,
      attendance: 'present',
      topicsCovered: 'Ordering food',
      lessonNotes: 'Lovely conversation practice.',
      homework: null,
      progress: null,
    });
    expect(result.ok).toBe(true);
    teacherView.unmount();

    renderApp({ path: '/student', role: 'student', storage: teacherView.storage });
    expect(await screen.findByRole('heading', { name: 'Latest lesson notes' })).toBeInTheDocument();
    expect(
      screen.getByText(/Topics covered: Ordering food\s+Lovely conversation practice\./),
    ).toBeInTheDocument();
  });

  it('does not offer completion for another teacher’s lesson', async () => {
    renderApp({ path: `/teacher/schedule?lesson=${DEMO}`, role: 'teacher', teacherId: 'tch-daniel-okafor' });
    expect(await screen.findByRole('dialog', { name: 'Lesson not available' })).toBeInTheDocument();
  });

  it('reviews submitted homework with feedback and a score', async () => {
    const { user, campusStore } = renderApp({ path: '/teacher/homework?status=submitted', role: 'teacher' });
    await user.click((await screen.findAllByRole('button', { name: /^review /i }))[0]!);
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/feedback/i), 'Clear structure, watch accents.');
    await user.type(within(dialog).getByLabelText(/score/i), '86');
    await user.click(within(dialog).getByRole('button', { name: 'Save review' }));
    await waitFor(() =>
      expect(campusStore.getState().data.homework['hw-mei-review']).toMatchObject({
        status: 'reviewed',
        score: 86,
      }),
    );
  });

  it('records progress from a student page and shows the change over time', async () => {
    const { user, campusStore } = renderApp({ path: '/teacher/students/stu-emma-wilson', role: 'teacher' });
    expect(await screen.findByRole('heading', { name: 'Emma Wilson', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Progress history' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /record progress/i }));
    const dialog = await screen.findByRole('dialog', { name: 'Record progress' });
    await user.selectOptions(within(dialog).getByLabelText('Speaking'), '4');
    await user.type(within(dialog).getByLabelText(/observations/i), 'Speaking up in class.');
    await user.click(within(dialog).getByRole('button', { name: 'Save progress' }));
    await waitFor(() =>
      expect(
        Object.values(campusStore.getState().data.progressEntries).filter(
          (p) => p.studentId === 'stu-emma-wilson',
        ),
      ).toHaveLength(4),
    );
    // Newest entry first: Speaking went from 3 to 4.
    const newest = within(screen.getByRole('list', { name: 'Progress history' })).getAllByRole(
      'listitem',
    )[0]!;
    expect(within(newest).getByLabelText('Speaking up 1')).toBeInTheDocument();
  });

  it('hides students who are not enrolled with the teacher', async () => {
    renderApp({ path: '/teacher/students/stu-arjun-mehta', role: 'teacher' });
    expect(await screen.findByText('Student not available')).toBeInTheDocument();
  });

  it('teacher availability preview lists affected lessons and blocks the save', async () => {
    const { user, campusStore } = renderApp({ path: '/teacher/availability', role: 'teacher' });
    await screen.findByRole('heading', { name: 'Availability', level: 1 });
    const before = campusStore.getState().data;
    await user.click(screen.getByRole('button', { name: /remove saturday/i }));
    const alert = await screen.findByRole('list', { name: 'Affected lessons' });
    expect(alert).toHaveTextContent('Emma Wilson');
    await user.click(screen.getByRole('button', { name: 'Save availability' }));
    await waitFor(() => expect(screen.getAllByRole('alert').length).toBeGreaterThan(0));
    expect(campusStore.getState().data).toBe(before);
  });
});
