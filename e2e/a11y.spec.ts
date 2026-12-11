import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { loginHeading, signIn } from './helpers';

/** Wednesday 2026-12-09, 10:00 Toronto. Seeds are generated around this date. */
const FIXED_NOW = new Date('2026-12-09T15:00:00Z');
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function enter(page: Page, portal: 'Admin' | 'Teacher' | 'Student') {
  await signIn(page, portal);
}

/** Runs axe on the current page and returns readable violation summaries. */
async function scan(page: Page, label: string): Promise<string[]> {
  // Wait for transitions (dialogs, toasts) to settle so colour checks see final styles.
  await page.waitForTimeout(400);
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  return results.violations.map(
    (v) =>
      `${label}: [${v.impact}] ${v.id} – ${v.help} (${v.nodes.length}): ${v.nodes
        .slice(0, 3)
        .map((n) => n.target.join(' '))
        .join(' | ')}`,
  );
}

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: FIXED_NOW });
});

const PAGES = {
  Admin: [
    '/admin',
    '/admin/students',
    '/admin/students/new',
    '/admin/students/stu-emma-wilson',
    '/admin/enrol',
    '/admin/teachers',
    '/admin/teachers/tch-sofia-martinez',
    '/admin/courses',
    '/admin/calendar',
    '/admin/calendar?view=agenda',
    '/admin/requests',
    '/admin/payments',
    '/admin/notifications',
    '/admin/settings',
  ],
  Teacher: [
    '/teacher',
    '/teacher/schedule',
    '/teacher/schedule?view=agenda',
    '/teacher/students',
    '/teacher/students/stu-emma-wilson',
    '/teacher/homework',
    '/teacher/availability',
    '/teacher/notifications',
  ],
  Student: [
    '/student',
    '/student/classes',
    '/student/classes/ses-emma-reschedule-demo',
    '/student/homework',
    '/student/progress',
    '/student/payments',
    '/student/notifications',
  ],
} as const;

test('login page has no WCAG A/AA violations found by axe', async ({ page }) => {
  await page.goto('/');
  await expect(loginHeading(page)).toBeVisible();
  expect(await scan(page, '/')).toEqual([]);
  // Error states: inline field errors, then the form-level message.
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByText('Enter your email address.')).toBeVisible();
  expect(await scan(page, '/ (field errors)')).toEqual([]);
  await page.getByLabel('Email address').fill('someone@tla-campus.example');
  await page.getByLabel('Password', { exact: true }).fill('wrong');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'demo account' })).toBeVisible();
  expect(await scan(page, '/ (wrong credentials)')).toEqual([]);
});

// One test per page: a slow machine then only stretches each short test instead of pushing a
// 14-page scan past a single budget (see the Phase 5 QA report).
for (const [portal, paths] of Object.entries(PAGES) as [keyof typeof PAGES, readonly string[]][]) {
  test.describe(`${portal} pages have no WCAG A/AA violations found by axe`, () => {
    for (const path of paths) {
      test(path, async ({ page }) => {
        await enter(page, portal);
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        expect(await scan(page, path)).toEqual([]);
      });
    }
  });
}

test('key dialogs have no WCAG A/AA violations found by axe', async ({ page }) => {
  test.setTimeout(120_000);
  const violations: string[] = [];
  await enter(page, 'Student');
  await page.goto('/student/classes/ses-emma-reschedule-demo?reschedule=1');
  await expect(page.getByRole('dialog', { name: 'Request a new time' })).toBeVisible();
  violations.push(...(await scan(page, 'reschedule dialog')));
  await page.goto('/student/homework?homework=hw-emma-weekend');
  await expect(page.getByRole('dialog')).toBeVisible();
  violations.push(...(await scan(page, 'homework dialog')));

  await signIn(page, 'Teacher');
  await page.goto('/teacher/schedule?lesson=ses-emma-completion-demo&complete=1');
  await expect(page.getByRole('dialog')).toBeVisible();
  violations.push(...(await scan(page, 'complete lesson form')));

  await signIn(page, 'Admin');
  await page.goto('/admin/payments?q=1051');
  await page.getByRole('button', { name: 'Record payment for TLA-INV-1051' }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  violations.push(...(await scan(page, 'record payment dialog')));
  await page.keyboard.press('Escape');
  await page.goto('/admin/settings');
  await page.getByRole('button', { name: /reset demo data/i }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  violations.push(...(await scan(page, 'reset confirmation')));
  expect(violations).toEqual([]);
});

test('keyboard: skip link, persona menu, and dialog focus return', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Keyboard walkthrough runs on the desktop project');
  await enter(page, 'Student');
  // Load the page fresh: after the in-app navigation above, Chromium starts sequential focus
  // navigation from where the (removed) welcome button was, which made the first Tab racy.
  await page.goto('/student');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  // The first Tab reaches the skip link, which moves focus to the main region.
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main#main')).toBeFocused();

  // Persona menu opens from the keyboard and closes with Escape, returning focus.
  const trigger = page.getByRole('button', { name: /demo persona:/i });
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(trigger).toBeFocused();

  // A dialog traps focus and returns it to its trigger on Escape.
  await page.goto('/student/classes/ses-emma-reschedule-demo');
  const open = page.getByRole('button', { name: 'Request reschedule' });
  await open.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Request a new time' });
  await expect(dialog).toBeVisible();
  for (let i = 0; i < 25; i += 1) {
    await page.keyboard.press('Tab');
    const inside = await dialog.evaluate((el) => el.contains(document.activeElement));
    expect(inside, 'focus stays inside the dialog').toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(open).toBeFocused();
});

test('reduced motion is respected', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, 'Student');
  await page.goto('/student/classes/ses-emma-reschedule-demo?reschedule=1');
  const dialog = page.getByRole('dialog', { name: 'Request a new time' });
  await expect(dialog).toBeVisible();
  const duration = await dialog.evaluate((el) => getComputedStyle(el).animationDuration);
  expect(['0s', '0.01ms', '1e-05s']).toContain(duration);
});
