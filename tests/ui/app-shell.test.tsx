import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NAVIGATION, ROLE_HOME } from '@/app/navigation';
import { SCREEN_BY_PATH } from '@/app/screens';
import { createSeed } from '@/data/seed';
import type { Role } from '@/domain/types';
import { fixedClock, memoryStorage } from '../helpers';
import { renderApp } from './renderApp';

describe('welcome and persona entry', () => {
  it('shows the three personas and the demo label', () => {
    renderApp();
    expect(
      screen.getByRole('heading', { name: /one campus for admin, teachers and students/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /enter admin portal/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /enter teacher portal/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /enter student portal/i })).toBeInTheDocument();
    expect(screen.getAllByText('Demo environment').length).toBeGreaterThan(0);
  });

  it('enters the admin portal with the founder greeting and derived figures', async () => {
    const { user, router } = renderApp();
    await user.click(screen.getByRole('button', { name: /enter admin portal/i }));
    expect(router.state.location.pathname).toBe('/admin');
    expect(await screen.findByRole('heading', { name: 'Welcome back, Khushboo' })).toBeInTheDocument();
    const figures = screen.getByRole('region', { name: 'Key figures' });
    expect(within(figures).getByText('Active students').parentElement?.parentElement).toHaveTextContent('10');
    expect(within(figures).getByText('Outstanding fees').parentElement?.parentElement).toHaveTextContent(
      '$3,060.00',
    );
  });

  it('points presenters to the demo journey and offers a confirmed reset', async () => {
    const { user, campusStore } = renderApp({ role: 'admin' });
    const journey = screen.getByRole('region', { name: 'Suggested demo journey' });
    expect(journey).toHaveTextContent('Emma Wilson');
    expect(journey).toHaveTextContent('Sofia Martinez');
    expect(screen.getByRole('option', { name: 'Sofia Martinez (demo journey)' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Emma Wilson (demo journey)' })).toBeInTheDocument();

    // Change something, then reset from the welcome page (confirmation required).
    const before = campusStore.getState().data;
    campusStore.getState().replaceData({ ...before, notifications: {} });
    expect(Object.keys(campusStore.getState().data.notifications)).toHaveLength(0);
    await user.click(within(journey).getByRole('button', { name: /reset demo data/i }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Reset all demo data?' });
    await user.click(within(confirm).getByRole('button', { name: 'Reset demo data' }));
    await waitFor(() =>
      expect(Object.keys(campusStore.getState().data.notifications).length).toBeGreaterThan(0),
    );
  });

  it('enters the teacher portal for the chosen teacher', async () => {
    const { user, router } = renderApp();
    await user.selectOptions(screen.getByLabelText('Teacher'), 'tch-daniel-okafor');
    await user.click(screen.getByRole('button', { name: /enter teacher portal/i }));
    expect(router.state.location.pathname).toBe('/teacher');
    expect(await screen.findByRole('heading', { name: 'Good to see you, Daniel' })).toBeInTheDocument();
  });
});

describe('route guards (demo navigation aid)', () => {
  it('sends visitors without a persona to the welcome page', async () => {
    const { router } = renderApp({ path: '/admin/payments' });
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('redirects a persona away from another portal to its own overview', async () => {
    const { router } = renderApp({ path: '/admin', role: 'teacher' });
    await waitFor(() => expect(router.state.location.pathname).toBe('/teacher'));
    expect(await screen.findByRole('heading', { name: 'Good to see you, Sofia' })).toBeInTheDocument();
  });

  it('shows a not-found page for unknown addresses', async () => {
    renderApp({ path: '/nowhere', role: 'student' });
    expect(await screen.findByRole('heading', { name: 'Page not found', level: 1 })).toBeInTheDocument();
  });
});

describe('navigation', () => {
  const cases: [Role, string][] = (Object.keys(NAVIGATION) as Role[]).flatMap((role) =>
    NAVIGATION[role].map(
      (item) =>
        [
          role,
          item.path
            .replace(':studentId', 'stu-emma-wilson')
            .replace(':teacherId', 'tch-sofia-martinez')
            .replace(':sessionId', 'ses-emma-06'),
        ] as [Role, string],
    ),
  );

  it.each(cases)('%s can open %s', async (role, path) => {
    const { router } = renderApp({ path, role });
    await waitFor(() => expect(router.state.location.pathname).toBe(path));
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.queryByText(/could not be displayed/i)).not.toBeInTheDocument();
  });

  it('every navigation entry has a built screen (no placeholders)', () => {
    for (const items of Object.values(NAVIGATION))
      for (const item of items) expect(SCREEN_BY_PATH[item.path], item.path).toBeDefined();
  });

  it('opens a real screen from the sidebar and highlights the active item', async () => {
    const { user, router } = renderApp({ path: '/student', role: 'student' });
    const nav = screen.getAllByRole('navigation', { name: 'Student Portal navigation' })[0]!;
    expect(within(nav).queryByText('Soon')).not.toBeInTheDocument();
    await user.click(within(nav).getByRole('link', { name: /my classes/i }));
    expect(router.state.location.pathname).toBe('/student/classes');
    expect(await screen.findByRole('heading', { name: 'My classes', level: 1 })).toBeInTheDocument();
    expect(screen.queryByText(/not built yet/i)).not.toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: /my classes/i })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toHaveTextContent('My classes');
  });

  it('shows parent breadcrumbs on detail screens', async () => {
    renderApp({ path: '/student/classes/ses-emma-06', role: 'student' });
    const crumbs = await screen.findByRole('navigation', { name: 'Breadcrumb' });
    expect(within(crumbs).getByRole('link', { name: 'My classes' })).toHaveAttribute(
      'href',
      '/student/classes',
    );
    expect(crumbs).toHaveTextContent('Class details');
  });
});

describe('persona switcher', () => {
  it('marks the demo-journey personas in the switcher', async () => {
    const { user } = renderApp({ path: '/admin', role: 'admin' });
    await user.click(await screen.findByRole('button', { name: /demo persona: academy admin/i }));
    expect(
      await screen.findByRole('menuitemradio', { name: /sofia martinez.*demo journey/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('menuitemradio', { name: /emma wilson.*demo journey/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitemradio', { name: /^daniel okafor$/i })).toBeInTheDocument();
  });

  it('switches from admin to a student without changing demo data', async () => {
    const { user, router, campusStore } = renderApp({ path: '/admin', role: 'admin' });
    const before = campusStore.getState().data;
    await user.click(screen.getByRole('button', { name: /demo persona: academy admin/i }));
    await user.click(await screen.findByRole('menuitemradio', { name: /emma wilson/i }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/student'));
    expect(await screen.findByRole('heading', { name: 'Hello, Emma' })).toBeInTheDocument();
    expect(campusStore.getState().data).toBe(before);
  });

  it('switches between two teachers and shows each one’s own data', async () => {
    const { user } = renderApp({ path: '/teacher', role: 'teacher' });
    expect(await screen.findByRole('heading', { name: 'Good to see you, Sofia' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /demo persona: sofia martinez/i }));
    await user.click(await screen.findByRole('menuitemradio', { name: /camille tremblay/i }));
    expect(await screen.findByRole('heading', { name: 'Good to see you, Camille' })).toBeInTheDocument();
  });
});

describe('notifications', () => {
  it('shows the unread count and marks notifications as read', async () => {
    const { user, campusStore } = renderApp({ path: '/student/notifications', role: 'student' });
    const bell = screen.getByRole('link', { name: /notifications, 1 unread/i });
    expect(bell).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /mark all as read/i }));
    await waitFor(() => expect(screen.getByRole('link', { name: /^notifications$/i })).toBeInTheDocument());
    const emmas = Object.values(campusStore.getState().data.notifications).filter(
      (n) => n.recipientId === 'stu-emma-wilson',
    );
    expect(emmas.every((n) => n.readAtUtc)).toBe(true);
    expect(screen.queryByRole('button', { name: /mark all as read/i })).not.toBeInTheDocument();
  });
});

describe('persistence and reset through the UI', () => {
  it('keeps changes across a reload (new app instance, same storage)', async () => {
    const storage = memoryStorage();
    const first = renderApp({ path: '/student/notifications', role: 'student', storage });
    await first.user.click(screen.getByRole('button', { name: /mark all as read/i }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /mark all as read/i })).not.toBeInTheDocument(),
    );
    first.unmount();

    renderApp({ path: '/student/notifications', storage });
    expect(await screen.findByRole('link', { name: /^notifications$/i })).toBeInTheDocument();
  });

  it('resets demo data only after confirmation', async () => {
    const { user, campusStore, router } = renderApp({ path: '/admin/settings', role: 'admin' });
    const sofia = campusStore.getState().data.teachers['tch-sofia-martinez']!;
    campusStore.getState().applyChanges({ teachers: [{ ...sofia, bio: 'edited' }] });

    await user.click(screen.getByRole('button', { name: /reset demo data/i }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: /keep my changes/i }));
    expect(campusStore.getState().data.teachers['tch-sofia-martinez']!.bio).toBe('edited');

    await user.click(screen.getByRole('button', { name: /reset demo data/i }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: /reset demo data/i }),
    );
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(campusStore.getState().data).toEqual(createSeed(fixedClock()));
  });

  it('offers a reset when the seed is stale', async () => {
    const storage = memoryStorage();
    renderApp({ path: '/admin', role: 'admin', storage }).unmount();
    renderApp({ path: '/admin', role: 'admin', storage, now: '2026-12-14T15:00:00Z' });
    expect(await screen.findByText(/5 days ago/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reset now/i })).toBeInTheDocument();
  });
});

describe('portal homes', () => {
  it.each(Object.entries(ROLE_HOME))('%s home renders inside the shell', async (role, path) => {
    renderApp({ path, role: role as Role });
    expect(await screen.findByRole('link', { name: /skip to main content/i })).toBeInTheDocument();
  });
});
