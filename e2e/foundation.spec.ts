import { expect, test, type Page } from '@playwright/test';

/** Wednesday 2026-12-09, 10:00 Toronto. Seeds are generated around this date. */
const FIXED_NOW = new Date('2026-12-09T15:00:00Z');

async function openPersonaMenu(page: Page) {
  await page.getByRole('button', { name: /demo persona:/i }).click();
}

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: FIXED_NOW });
});

test('foundation smoke: persona entry, switching, persistence and Toronto time', async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(err.message));

  await page.goto('/');
  await expect(page.getByRole('heading', { name: /one campus/i })).toBeVisible();
  await expect(page.getByText('Demo environment').first()).toBeVisible();

  await page.getByRole('button', { name: /enter admin portal/i }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole('heading', { name: 'Welcome back, Khushboo' })).toBeVisible();
  // Date eyebrow is Toronto's date even though the browser runs in Tokyo (already Dec 10 there).
  await expect(page.getByText('Wednesday, December 9')).toBeVisible();

  // Switch to Emma (student) via the persona switcher.
  await openPersonaMenu(page);
  await page.getByRole('menuitemradio', { name: /emma wilson/i }).click();
  await expect(page).toHaveURL(/\/student$/);
  await expect(page.getByRole('heading', { name: 'Hello, Emma' })).toBeVisible();

  // Mark notifications read, reload, and confirm the change and persona persisted.
  await page.goto('/student/notifications');
  await page.getByRole('button', { name: /mark all as read/i }).click();
  await expect(page.getByRole('button', { name: /mark all as read/i })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Notifications' })).toBeVisible();
  await expect(page.getByRole('link', { name: /^notifications$/i })).toBeVisible();

  // Deep link to another portal redirects back to the persona's own portal.
  await page.goto('/admin/payments');
  await expect(page).toHaveURL(/\/student$/);

  expect(consoleErrors).toEqual([]);
});

test('mobile navigation drawer opens, navigates and closes', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Drawer is only used at small widths');
  await page.goto('/');
  await page.getByRole('button', { name: /enter teacher portal/i }).click();
  await expect(page.getByRole('heading', { name: 'Good to see you, Sofia' })).toBeVisible();
  await page.getByRole('button', { name: /open navigation menu/i }).click();
  const drawer = page.getByRole('dialog');
  await drawer.getByRole('link', { name: /availability/i }).click();
  await expect(page).toHaveURL(/\/teacher\/availability$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Availability', level: 1 })).toBeVisible();
});

test('reset requires confirmation and returns to persona selection', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /enter admin portal/i }).click();
  await page.goto('/admin/settings');
  await page.getByRole('button', { name: /reset demo data/i }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: /reset demo data/i })
    .click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText(/demo data has been reset/i)).toBeVisible();
});

test('no horizontal overflow on key screens', async ({ page }) => {
  await page.goto('/');
  for (const [button, path] of [
    [/enter admin portal/i, '/admin'],
    [/enter teacher portal/i, '/teacher'],
    [/enter student portal/i, '/student'],
  ] as const) {
    await page.goto('/');
    await page.getByRole('button', { name: button }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `${path} overflows horizontally`).toBeLessThanOrEqual(0);
  }
});
