import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NAVIGATION, ROLE_HOME } from '@/app/navigation';
import { SCREEN_BY_PATH } from '@/app/screens';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '@/data/demoAccounts';
import { createSeed } from '@/data/seed';
import type { Role } from '@/domain/types';
import { fixedClock, memoryStorage } from '../helpers';
import { renderApp } from './renderApp';

async function demoSignIn(user: ReturnType<typeof renderApp>['user'], shortcut: RegExp) {
  await user.click(screen.getByRole('button', { name: shortcut }));
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
}

describe('demo login page', () => {
  it('shows the sign-in form, demo shortcuts and the demo label', () => {
    renderApp();
    expect(screen.getByRole('heading', { name: 'Welcome back', level: 1 })).toBeInTheDocument();
    expect(screen.getByLabelText('Email address')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
    const explore = screen.getByRole('region', { name: 'Explore the demo' });
    for (const name of [/^Admin/, /^Teacher/, /^Student/])
      expect(within(explore).getByRole('button', { name })).toBeInTheDocument();
    expect(screen.getAllByText('Demo environment').length).toBeGreaterThan(0);
    expect(screen.getByText(/never enter a real password/i)).toBeInTheDocument();
    expect(screen.getByText('Beyond100x')).toBeInTheDocument();
  });

  it('fills in fictional credentials from a demo shortcut without signing in', async () => {
    const { user, router, personaStore } = renderApp();
    await user.click(screen.getByRole('button', { name: /^Student/ }));
    expect(screen.getByLabelText('Email address')).toHaveValue(DEMO_ACCOUNTS[2]!.email);
    expect(screen.getByLabelText('Password')).toHaveValue(DEMO_PASSWORD);
    expect(screen.getByRole('button', { name: /^Student/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Sign in' })).toHaveFocus();
    expect(router.state.location.pathname).toBe('/');
    expect(personaStore.getState().role).toBeNull();
  });

  it('toggles password visibility', async () => {
    const { user } = renderApp();
    const password = screen.getByLabelText('Password');
    await user.type(password, 'secret');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveAttribute('type', 'password');
  });

  it('signs in as the admin with the founder greeting and derived figures', async () => {
    const { user, router } = renderApp();
    await demoSignIn(user, /^Admin/);
    expect(router.state.location.pathname).toBe('/admin');
    expect(await screen.findByRole('heading', { name: 'Welcome back, Khushboo' })).toBeInTheDocument();
    const figures = screen.getByRole('region', { name: 'Key figures' });
    expect(within(figures).getByText('Active students').parentElement?.parentElement).toHaveTextContent('10');
    expect(within(figures).getByText('Outstanding fees').parentElement?.parentElement).toHaveTextContent(
      '$3,060.00',
    );
  });

  it('signs in as Sofia Martinez (teacher)', async () => {
    const { user, router, personaStore } = renderApp();
    await demoSignIn(user, /^Teacher/);
    expect(router.state.location.pathname).toBe('/teacher');
    expect(await screen.findByRole('heading', { name: 'Good to see you, Sofia' })).toBeInTheDocument();
    expect(personaStore.getState()).toMatchObject({ role: 'teacher', teacherId: 'tch-sofia-martinez' });
  });

  it('signs in as Emma Wilson (student) from typed credentials, ignoring e-mail case', async () => {
    const { user, router, personaStore } = renderApp();
    await user.type(screen.getByLabelText('Email address'), 'Emma.Wilson@TLA-campus.example');
    await user.type(screen.getByLabelText('Password'), DEMO_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(router.state.location.pathname).toBe('/student');
    expect(await screen.findByRole('heading', { name: 'Hello, Emma' })).toBeInTheDocument();
    expect(personaStore.getState()).toMatchObject({ role: 'student', studentId: 'stu-emma-wilson' });
  });

  it('shows inline validation and moves focus to the first problem', async () => {
    const { user, router } = renderApp();
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByText('Enter your email address.')).toBeInTheDocument();
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    const email = screen.getByLabelText('Email address');
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(email).toHaveAccessibleDescription('Enter your email address.');
    expect(email).toHaveFocus();
    expect(router.state.location.pathname).toBe('/');
  });

  it('refuses credentials that match no demo account', async () => {
    const { user, router, personaStore } = renderApp();
    await user.type(screen.getByLabelText('Email address'), 'admin@tla-campus.example');
    await user.type(screen.getByLabelText('Password'), 'wrong-password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/don’t match a demo account/);
    expect(router.state.location.pathname).toBe('/');
    expect(personaStore.getState().role).toBeNull();
  });

  it('never stores the entered password', async () => {
    const { user, storage } = renderApp();
    await demoSignIn(user, /^Admin/);
    await screen.findByRole('heading', { name: 'Welcome back, Khushboo' });
    expect(JSON.stringify(storage.dump())).not.toContain(DEMO_PASSWORD);
  });

  it('restores an active session: the login page sends a signed-in persona to its overview', async () => {
    const { router } = renderApp({ role: 'student' });
    await waitFor(() => expect(router.state.location.pathname).toBe('/student'));
    expect(await screen.findByRole('heading', { name: 'Hello, Emma' })).toBeInTheDocument();
  });

  it('keeps the session across a reload (same storage)', async () => {
    const storage = memoryStorage();
    const first = renderApp({ storage });
    await demoSignIn(first.user, /^Teacher/);
    await screen.findByRole('heading', { name: 'Good to see you, Sofia' });
    first.unmount();

    const { router } = renderApp({ storage, path: '/teacher/homework' });
    expect(await screen.findByRole('heading', { name: 'Homework', level: 1 })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/teacher/homework');
  });

  it('signs out to the login page and keeps all business data', async () => {
    const { user, router, personaStore, campusStore } = renderApp({ role: 'admin', path: '/admin' });
    await screen.findByRole('heading', { name: 'Welcome back, Khushboo' });
    // Change something first, so "data kept" is a real check.
    const changed = { ...campusStore.getState().data, notifications: {} };
    campusStore.getState().replaceData(changed);

    await user.click(screen.getByRole('button', { name: /demo persona: academy admin/i }));
    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(await screen.findByRole('heading', { name: 'Welcome back', level: 1 })).toBeInTheDocument();
    expect(personaStore.getState().role).toBeNull();
    expect(campusStore.getState().data).toBe(changed);

    // Signing in again shows the same (changed) data.
    await demoSignIn(user, /^Admin/);
    await screen.findByRole('heading', { name: 'Welcome back, Khushboo' });
    expect(campusStore.getState().data).toBe(changed);
  });

  it('offers a confirmed reset from the login page', async () => {
    const { user, campusStore } = renderApp();
    const before = campusStore.getState().data;
    campusStore.getState().replaceData({ ...before, notifications: {} });
    expect(Object.keys(campusStore.getState().data.notifications)).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: /reset demo data/i }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Reset all demo data?' });
    await user.click(within(confirm).getByRole('button', { name: 'Reset demo data' }));
    await waitFor(() =>
      expect(Object.keys(campusStore.getState().data.notifications).length).toBeGreaterThan(0),
    );
  });

  it('reaches other teachers through the persona switcher after signing in', async () => {
    const { user, router } = renderApp();
    await demoSignIn(user, /^Teacher/);
    await screen.findByRole('heading', { name: 'Good to see you, Sofia' });
    await user.click(screen.getByRole('button', { name: /demo persona: sofia martinez/i }));
    await user.click(await screen.findByRole('menuitemradio', { name: /^daniel okafor$/i }));
    expect(await screen.findByRole('heading', { name: 'Good to see you, Daniel' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/teacher');
  });
});

describe('route guards (demo navigation aid)', () => {
  it('sends visitors without a persona to the login page', async () => {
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
