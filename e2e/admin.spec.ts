import { expect, test, type Page } from '@playwright/test';

/** Wednesday 2026-12-09, 10:00 Toronto. Seeds are generated around this date. */
const FIXED_NOW = new Date('2026-12-09T15:00:00Z');

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

async function enterAdmin(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /enter admin portal/i }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back, Khushboo' })).toBeVisible();
}

async function switchPersona(page: Page, name: RegExp) {
  await page.getByRole('button', { name: /demo persona:/i }).click();
  await page.getByRole('menuitemradio', { name }).click();
}

// These workflows switch personas and load 20+ pages each; they take 15–25 s on an idle
// machine. The default 30 s budget proved too tight on a busy one (see the Phase 5 QA report).
test.describe.configure({ timeout: 90_000 });

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: FIXED_NOW });
});

test('register, enrol with a weekly schedule, and see it in every portal after a reload', async ({
  page,
}) => {
  const errors = trackErrors(page);
  await enterAdmin(page);

  await page.getByRole('link', { name: 'Register student' }).click();
  await page.getByLabel(/first name/i).fill('Zara');
  await page.getByLabel(/last name/i).fill('Okonkwo');
  await page.getByLabel(/e-mail/i).fill('zara.okonkwo@example.com');
  await page.getByRole('button', { name: 'Register student' }).click();
  await expect(page.getByRole('heading', { name: 'Zara Okonkwo' })).toBeVisible();

  await page.getByRole('main').getByRole('link', { name: 'New enrolment' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Course' }).first()).toHaveAttribute(
    'aria-current',
    'step',
  );
  await page.getByLabel(/^course/i).selectOption('crs-es-a1');
  await page.getByRole('button', { name: /continue/i }).click();
  await page.getByLabel('Sofia Martinez').check();
  await page.getByRole('button', { name: /continue/i }).click();
  await page.getByLabel(/agreed fee \(cad\)/i).fill('480');
  await page.getByRole('button', { name: /continue/i }).click();
  await page.getByLabel(/first class date/i).fill('2026-12-14');
  await page.getByLabel(/start time/i).fill('10:00');
  await page.getByLabel('Repeat').selectOption('2');
  await expect(page.getByText('2 classes ready to book.')).toBeVisible();
  await page.getByRole('button', { name: /continue/i }).click();
  await page.getByRole('button', { name: 'Confirm enrolment' }).click();
  await expect(page.getByRole('heading', { name: 'Zara Okonkwo' })).toBeVisible();
  await expect(page.getByText(/is enrolled in Spanish Fluency A1/)).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Upcoming classes' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Spanish Fluency A1: open class details/ })).toHaveCount(2);

  await switchPersona(page, /sofia martinez/i);
  await expect(page.getByRole('heading', { name: 'Good to see you, Sofia' })).toBeVisible();
  await expect(page.getByRole('link', { name: /^My students 5/ })).toBeVisible();

  await switchPersona(page, /zara okonkwo/i);
  await expect(page.getByRole('heading', { name: 'Hello, Zara' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Next lesson' })).toContainText(
    'Monday, December 14 · 10:00 AM',
  );
  expect(errors).toEqual([]);
});

test('approve Arjun’s reschedule request', async ({ page }) => {
  await enterAdmin(page);
  await page.goto('/admin/requests');
  await expect(page.getByText('Proposed time is free for teacher and student.')).toBeVisible();
  await page.getByRole('button', { name: /approve arjun mehta’s request/i }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Approve request' }).click();
  await expect(page.getByRole('tab', { name: /pending 0/i })).toBeVisible();
  await page.getByRole('tab', { name: /approved/i }).click();
  await expect(page.getByText('Arjun Mehta')).toBeVisible();
});

test('Emma pays in two parts and Diego gets a simulated reminder', async ({ page }) => {
  await enterAdmin(page);
  await page.goto('/admin/payments?q=1051');
  await page.getByRole('button', { name: 'Record payment for TLA-INV-1051' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/amount/i).fill('200');
  await dialog.getByRole('button', { name: 'Record payment' }).click();
  await expect(page.getByText(/\$280\.00 remains on TLA-INV-1051/)).toBeVisible();
  await page.getByRole('button', { name: 'Record payment for TLA-INV-1051' }).first().click();
  await expect(page.getByRole('dialog').getByLabel(/amount/i)).toHaveValue('280.00');
  await page.getByRole('dialog').getByRole('button', { name: 'Record payment' }).click();
  await expect(page.getByText('TLA-INV-1051 is now paid in full.')).toBeVisible();

  await page.goto('/admin/payments?invoice=inv-diego-pte');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /send reminder/i })
    .click();
  await expect(page.getByRole('alertdialog')).toContainText('no e-mail or text message is sent');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Simulate reminder' }).click();
  await expect(page.getByText(/Reminder simulated for Diego/)).toBeVisible();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).last().click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await switchPersona(page, /emma wilson/i);
  await expect(page.getByText(/^Balance due:/)).toHaveText('Balance due: $0.00');
});

test('cancel a class from the calendar with a confirmation', async ({ page }) => {
  await enterAdmin(page);
  await page.goto('/admin/calendar?view=agenda&week=2026-12-14');
  await page.getByRole('button', { name: /IELTS Preparation: open class details/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Cancel class' }).click();
  await expect(dialog.getByText(/declined automatically/)).toBeVisible();
  await dialog.getByLabel(/reason/i).fill('Teacher unavailable');
  await dialog.getByRole('button', { name: 'Cancel class' }).click();
  await expect(
    page.getByText(/Class cancelled\. 1 pending reschedule request declined automatically/),
  ).toBeVisible();
  await page.goto('/admin/requests?tab=declined');
  await expect(page.getByText('“Session cancelled”', { exact: false })).toBeVisible();
});

test('admin screens have no horizontal overflow', async ({ page }) => {
  await enterAdmin(page);
  for (const path of [
    '/admin',
    '/admin/students',
    '/admin/students/stu-emma-wilson',
    '/admin/students/new',
    '/admin/enrol?studentId=stu-liam-obrien',
    '/admin/teachers',
    '/admin/teachers/tch-sofia-martinez',
    '/admin/courses',
    '/admin/calendar',
    '/admin/requests',
    '/admin/payments',
  ]) {
    await page.goto(path);
    await expect(page.getByRole('main')).toBeVisible();
    await page.waitForLoadState('networkidle');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `${path} overflows horizontally`).toBeLessThanOrEqual(0);
  }
});

// Phase 5 regression: the payments table was clipped inside its scroll area on laptop widths.
for (const width of [1280, 1440]) {
  test(`payments table fits without inner scrolling at ${width}px`, async ({ page, isMobile }) => {
    test.skip(isMobile, 'Desktop widths only; phones use the card list');
    await page.setViewportSize({ width, height: 900 });
    await enterAdmin(page);
    await page.goto('/admin/payments');
    const table = page.getByRole('table');
    await expect(table).toBeVisible();
    const clipped = await table.evaluate((el) => {
      const scroller = el.parentElement!;
      return scroller.scrollWidth - scroller.clientWidth;
    });
    expect(clipped, 'hidden table width in px').toBeLessThanOrEqual(1);
  });
}

test('mobile: navigate to Students from the drawer and register with validation', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Drawer is only used at small widths');
  await enterAdmin(page);
  await page.getByRole('button', { name: /open navigation menu/i }).click();
  await page
    .getByRole('dialog')
    .getByRole('link', { name: /students/i })
    .click();
  await expect(page).toHaveURL(/\/admin\/students$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('link', { name: 'Register student' }).click();
  await page.getByRole('button', { name: 'Register student' }).click();
  await expect(page.getByText('Enter a first name.')).toBeVisible();
  await page.getByLabel(/first name/i).fill('Mobile');
  await page.getByLabel(/last name/i).fill('Tester');
  await page.getByLabel(/e-mail/i).fill('mobile.tester@example.com');
  await page.getByRole('button', { name: 'Register student' }).click();
  await expect(page.getByRole('heading', { name: 'Mobile Tester' })).toBeVisible();
});
