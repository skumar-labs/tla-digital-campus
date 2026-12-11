import { expect, test, type Page } from '@playwright/test';
import { loginHeading, signIn, signOut } from './helpers';

/** Wednesday 2026-12-09, 10:00 Toronto. Seeds are generated around this date. */
const FIXED_NOW = new Date('2026-12-09T15:00:00Z');
const PASSWORD = 'TLA-demo-2026';

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: FIXED_NOW });
});

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

const signInButton = (page: Page) => page.getByRole('button', { name: 'Sign in', exact: true });
const shortcut = (page: Page, role: string) =>
  page
    .getByRole('region', { name: 'Explore the demo' })
    .getByRole('button', { name: new RegExp(`^${role}`) });

for (const [role, email, path, heading] of [
  ['Admin', 'admin@tla-campus.example', '/admin', 'Welcome back, Khushboo'],
  ['Teacher', 'sofia.martinez@tla-campus.example', '/teacher', 'Good to see you, Sofia'],
  ['Student', 'emma.wilson@tla-campus.example', '/student', 'Hello, Emma'],
] as const) {
  test(`${role} demo login: the shortcut fills the fields, then Sign in opens ${path}`, async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/');
    await expect(loginHeading(page)).toBeVisible();
    await shortcut(page, role).click();
    await expect(page.getByLabel('Email address')).toHaveValue(email);
    await expect(page.getByLabel('Password', { exact: true })).toHaveValue(PASSWORD);
    await expect(page).toHaveURL(/\/$/); // filling does not sign in
    await signInButton(page).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('inline validation and invalid demo credentials', async ({ page }) => {
  await page.goto('/');
  await signInButton(page).click();
  await expect(page.getByText('Enter your email address.')).toBeVisible();
  await expect(page.getByText('Enter your password.')).toBeVisible();
  await expect(page.getByLabel('Email address')).toBeFocused();

  await page.getByLabel('Email address').fill('not-an-email');
  await page.getByLabel('Password', { exact: true }).fill('x');
  await signInButton(page).click();
  await expect(page.getByText('Enter a valid email address.')).toBeVisible();

  await page.getByLabel('Email address').fill('sofia.martinez@tla-campus.example');
  await page.getByLabel('Password', { exact: true }).fill('wrong-password');
  await signInButton(page).click();
  await expect(page.getByRole('alert').filter({ hasText: 'don’t match a demo account' })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test('password visibility toggle', async ({ page }) => {
  await page.goto('/');
  const password = page.getByLabel('Password', { exact: true });
  await password.fill('hidden-text');
  await expect(password).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(password).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Hide password' }).click();
  await expect(password).toHaveAttribute('type', 'password');
});

test('route guard: portal links need a signed-in persona; deep links work after sign-in', async ({
  page,
}) => {
  await page.goto('/admin/payments');
  await expect(page).toHaveURL(/\/$/);
  await expect(loginHeading(page)).toBeVisible();
  await signIn(page, 'Admin');
  await page.goto('/admin/payments');
  await expect(page.getByRole('heading', { name: 'Payments', level: 1 })).toBeVisible();
  // Another portal's page sends the persona back to its own overview.
  await page.goto('/student/homework');
  await expect(page).toHaveURL(/\/admin$/);
});

test('session persistence: reload keeps the persona; the login page restores the session', async ({
  page,
}) => {
  await signIn(page, 'Teacher');
  await page.goto('/teacher/homework');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Homework', level: 1 })).toBeVisible();
  await page.goto('/');
  await expect(page).toHaveURL(/\/teacher$/);
  await expect(page.getByRole('heading', { name: 'Good to see you, Sofia' })).toBeVisible();
});

test('role switching, sign-out and business data preserved; passwords are never stored', async ({ page }) => {
  await signIn(page, 'Admin');
  await page.goto('/admin/payments?q=1051');
  await page.getByRole('button', { name: 'Record payment for TLA-INV-1051' }).first().click();
  await page
    .getByRole('dialog')
    .getByLabel(/amount/i)
    .fill('100');
  await page.getByRole('dialog').getByRole('button', { name: 'Record payment' }).click();
  await expect(page.getByText(/\$380\.00 remains on TLA-INV-1051/)).toBeVisible();

  // In-portal role switching still works after a demo sign-in.
  await page.getByRole('button', { name: /demo persona:/i }).click();
  await page.getByRole('menuitemradio', { name: /emma wilson/i }).click();
  await expect(page).toHaveURL(/\/student$/);
  await expect(page.getByText(/^Balance due:/)).toHaveText('Balance due: $380.00');

  await signOut(page);
  const stored = await page.evaluate(() => ({ ...localStorage }));
  expect(JSON.parse(stored['tla-demo-persona'] ?? '{}').state.role).toBeNull();
  expect(JSON.stringify(stored)).not.toContain(PASSWORD);

  // Signing back in shows the same records: sign-out never resets data.
  await signIn(page, 'Student');
  await expect(page.getByText(/^Balance due:/)).toHaveText('Balance due: $380.00');
  await page.reload();
  await expect(page.getByText(/^Balance due:/)).toHaveText('Balance due: $380.00');
});

test('desktop layout: split screen with the branding panel', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Desktop layout only');
  await page.goto('/');
  const brand = page.locator('aside').getByText('Your language journey starts here.');
  await expect(brand).toBeVisible();
  await expect(page.getByRole('img', { name: 'Toronto Languages Academy' })).toBeVisible();
  const panel = await page.locator('aside').boundingBox();
  const width = page.viewportSize()!.width;
  expect(panel!.width / width).toBeGreaterThan(0.42);
  expect(panel!.width / width).toBeLessThan(0.5);
  const form = await page.getByRole('form', { name: 'Sign in' }).boundingBox();
  expect(form!.width).toBeLessThanOrEqual(420);
});

test('mobile layout: compact header, form first, no overflow, comfortable targets', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Mobile layout only');
  await page.goto('/');
  await expect(page.locator('aside')).toBeHidden();
  // The academy is named by its logo, shown above the form on small screens.
  const logo = page.getByRole('img', { name: 'Toronto Languages Academy' });
  await expect(logo).toBeVisible();
  await expect(logo).toBeInViewport();
  await expect(page.getByRole('banner').getByText('Demo environment')).toBeVisible();
  await expect(loginHeading(page)).toBeInViewport();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  for (const target of [
    page.getByLabel('Email address'),
    page.getByLabel('Password', { exact: true }),
    signInButton(page),
    shortcut(page, 'Admin'),
    shortcut(page, 'Teacher'),
    shortcut(page, 'Student'),
  ]) {
    const box = await target.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
  await shortcut(page, 'Student').tap();
  await signInButton(page).tap();
  await expect(page).toHaveURL(/\/student$/);
});
