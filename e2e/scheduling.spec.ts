import { expect, test, type Page } from '@playwright/test';

/** Wednesday 2026-12-09, 10:00 Toronto. Seeds are generated around this date. */
const FIXED_NOW = new Date('2026-12-09T15:00:00Z');

async function switchPersona(page: Page, name: RegExp) {
  await page.getByRole('button', { name: /demo persona:/i }).click();
  await page.getByRole('menuitemradio', { name }).click();
}

test.describe.configure({ timeout: 90_000 });

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: FIXED_NOW });
});

test('scheduling blocks double-booking, needs an explicit override outside hours, and edits keep the class', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await page.getByRole('button', { name: 'Enter Admin Portal' }).click();
  await page.goto('/admin/students/stu-emma-wilson');
  // Upcoming classes are listed first (2), then previous ones (4).
  const classes = page.getByRole('button', { name: /Spanish Fluency A1: open class details/ });
  await expect(page.getByRole('heading', { name: 'Upcoming classes' })).toBeVisible();
  await expect(classes).toHaveCount(6);

  await page.getByRole('button', { name: 'Schedule class' }).click();
  const dialog = page.getByRole('dialog', { name: 'Schedule class' });
  const submit = dialog.getByRole('button', { name: /^Schedule \d* ?class/ });

  // Emma (and Sofia) already have a class at this time.
  await dialog.getByLabel(/first class date/i).fill('2026-12-12');
  await dialog.getByLabel(/start time/i).fill('12:00');
  await expect(
    dialog.getByText('1 of 1 classes conflict — nothing will be booked until fixed.'),
  ).toBeVisible();
  await expect(dialog.getByText(/already has a class Sat Dec 12, 12:00 PM/)).toBeVisible();
  await expect(submit).toBeDisabled();

  // Sofia teaches Mei at this time: teacher double-booking is blocked too.
  await dialog.getByLabel(/first class date/i).fill('2026-12-11');
  await dialog.getByLabel(/start time/i).fill('14:00');
  await expect(dialog.getByText(/Teacher already has a class Fri Dec 11, 2:00 PM/)).toBeVisible();
  await expect(submit).toBeDisabled();

  // A weekly series with any conflict books nothing (all or nothing).
  await dialog.getByLabel(/first class date/i).fill('2026-12-12');
  await dialog.getByLabel(/start time/i).fill('12:00');
  await dialog.getByLabel('Repeat').selectOption('3');
  await expect(dialog.getByText(/^2 of 3 classes conflict/)).toBeVisible();
  await expect(submit).toBeDisabled();

  // Outside Sofia's hours (Monday 20:00) needs an explicit override; double-booking never does.
  await dialog.getByLabel('Repeat').selectOption('1');
  await dialog.getByLabel(/first class date/i).fill('2026-12-14');
  await dialog.getByLabel(/start time/i).fill('20:00');
  await expect(dialog.getByText('1 of 1 classes are outside the teacher’s working hours.')).toBeVisible();
  await expect(submit).toBeDisabled();
  await dialog.getByLabel(/I confirm booking outside/).check();
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(dialog).toHaveCount(0);
  await expect(classes).toHaveCount(7);

  // Edit the new class to a normal time; it keeps its identity and length.
  await classes.nth(1).click();
  const details = page.getByRole('dialog');
  await details.getByRole('button', { name: 'Edit or reschedule' }).click();
  await details.getByLabel('Start time').fill('10:00');
  await expect(
    details.getByText('Available: no conflicts and inside the teacher’s working hours.'),
  ).toBeVisible();
  await details.getByRole('button', { name: 'Save new time' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(classes).toHaveCount(7);
  await expect(classes.nth(1).locator('xpath=ancestor::li[1]')).toContainText('10:00 AM–11:00 AM');

  // Teacher and student both see the class at its new time.
  await switchPersona(page, /sofia martinez/i);
  await page.goto('/teacher/schedule?view=agenda&week=2026-12-14');
  await expect(page.getByRole('main').getByText('10:00 AM–11:00 AM').first()).toBeVisible();
  await switchPersona(page, /emma wilson/i);
  await page.goto('/student/classes');
  await expect(page.getByText('Monday, December 14, 2026')).toBeVisible();
  await expect(page.getByRole('main')).toContainText('10:00 AM–11:00 AM');

  // A reload keeps everything.
  await page.reload();
  await expect(page.getByText('Monday, December 14, 2026')).toBeVisible();
  expect(errors).toEqual([]);
});

test('payment validation: invalid, over-balance and paid invoices are refused', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Enter Admin Portal' }).click();
  await page.goto('/admin/payments?q=1051');
  await page.getByRole('button', { name: 'Record payment for TLA-INV-1051' }).first().click();
  const dialog = page.getByRole('dialog');
  const amount = dialog.getByLabel(/amount/i);
  const record = dialog.getByRole('button', { name: 'Record payment' });

  await amount.fill('0');
  await record.click();
  await expect(dialog.getByText('The amount must be greater than zero.')).toBeVisible();
  await amount.fill('480.01');
  await record.click();
  await expect(dialog.getByText('The payment cannot exceed the balance of $480.00.')).toBeVisible();
  await expect(dialog).toBeVisible(); // nothing recorded

  await amount.fill('480');
  await record.click();
  await expect(page.getByText('TLA-INV-1051 is now paid in full.')).toBeVisible();
  // A paid invoice offers no further payment.
  await expect(page.getByRole('button', { name: 'Record payment for TLA-INV-1051' })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Payment history' }).click();
  await expect(page.getByRole('main')).toContainText('TLA-INV-1051');
});

test('persona isolation: direct links to other people’s records are refused', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Enter Student Portal' }).click(); // Emma
  // Another student's class and invoice.
  await page.goto('/student/classes/ses-mei-01');
  await expect(page.getByText('Class not available')).toBeVisible();
  await page.goto('/student/payments?invoice=inv-diego-pte');
  await expect(page.getByText('Invoice not available')).toBeVisible();
  // A portal that is not the persona's own redirects to the persona's home.
  await page.goto('/teacher/homework');
  await expect(page).toHaveURL(/\/student$/);

  await switchPersona(page, /daniel okafor/i);
  await page.goto('/teacher/students/stu-emma-wilson'); // Emma is Sofia's student
  await expect(page.getByText('Student not available')).toBeVisible();
  await page.goto('/teacher/schedule?lesson=ses-emma-completion-demo');
  await expect(page.getByText('Lesson not available')).toBeVisible();
  // Unknown routes show a helpful not-found page.
  await page.goto('/teacher/no-such-page');
  await expect(page.getByRole('heading', { name: 'Page not found', level: 1 })).toBeVisible();
  await page.getByRole('link', { name: 'Go to your overview' }).click();
  await expect(page).toHaveURL(/\/teacher$/);
});
