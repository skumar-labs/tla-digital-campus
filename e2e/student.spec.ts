import { expect, test, type Page } from '@playwright/test';

/** Wednesday 2026-12-09, 10:00 Toronto. Seeds are generated around this date. */
const FIXED_NOW = new Date('2026-12-09T15:00:00Z');
const DEMO = 'ses-emma-reschedule-demo';

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

async function enter(page: Page, portal: 'Admin' | 'Teacher' | 'Student') {
  await page.goto('/');
  await page.getByRole('button', { name: `Enter ${portal} Portal` }).click();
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

test('Workflow B: Emma requests a new time, the admin approves, Emma and Sofia see the move', async ({
  page,
}) => {
  const errors = trackErrors(page);
  await enter(page, 'Student');
  await expect(page.getByRole('heading', { name: 'Hello, Emma' })).toBeVisible();
  const next = page.getByRole('region', { name: 'Next lesson' });
  await expect(next).toContainText('Saturday, December 12 · 12:00 PM');
  await next.getByRole('link', { name: 'Request reschedule' }).click();

  const dialog = page.getByRole('dialog', { name: 'Request a new time' });
  await expect(dialog).toContainText('Currently Sat Dec 12, 12:00 PM–1:00 PM');
  // An invalid manual time is refused before review.
  await dialog.getByRole('radio', { name: 'Another time' }).check();
  await dialog.getByLabel(/^date/i).fill('2026-12-12');
  await dialog.getByLabel(/start time/i).fill('17:00');
  await expect(dialog.getByText(/outside Sofia Martinez's working hours/)).toBeVisible();
  // Pick the first suggested free slot instead.
  const first = dialog.getByRole('radio').first();
  await first.check();
  const slot = (
    await dialog
      .locator('label')
      .filter({ has: page.locator('input[type=radio]') })
      .first()
      .innerText()
  ).trim();
  await dialog.getByLabel(/reason/i).fill('Family lunch on Saturday.');
  await dialog.getByRole('button', { name: 'Review request' }).click();
  const review = page.getByRole('dialog', { name: 'Review your request' });
  await expect(review).toContainText(slot);
  await review.getByRole('button', { name: 'Send request' }).click();
  await expect(page.getByText(/Request sent/).first()).toBeVisible();
  // The class keeps its time until approval.
  await expect(page.getByRole('list', { name: 'Reschedule requests' })).toContainText('Pending');
  await expect(page.getByText('Sat Dec 12, 12:00 PM–1:00 PM').first()).toBeVisible();

  await switchPersona(page, /academy admin/i);
  await page.goto('/admin/requests');
  await page.getByRole('button', { name: /approve emma wilson’s request/i }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Approve request' }).click();
  await expect(page.getByText(/Request approved/).first()).toBeVisible();

  await switchPersona(page, /sofia martinez/i);
  await page.goto(`/teacher/schedule?lesson=${DEMO}`);
  const [day, time] = [slot.slice(0, 10), slot.match(/, (\d{1,2}:\d{2})/)![1]!];
  await expect(page.getByRole('dialog')).toContainText(time);
  await expect(page.getByRole('dialog')).toContainText(day.replace(/^(\w{3}) /, '$1, '));
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await switchPersona(page, /emma wilson/i);
  await page.goto(`/student/classes/${DEMO}`);
  await expect(page.getByText(slot).first()).toBeVisible();
  await expect(page.getByRole('list', { name: 'Reschedule requests' })).toContainText('Approved');
  await page.goto('/student/notifications');
  await expect(page.getByText('Reschedule approved')).toBeVisible();
  // The completion-demo lesson is untouched.
  await page.goto('/student/classes/ses-emma-completion-demo');
  await expect(page.getByText('Notes pending')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Workflow B (decline): the original time stays and Emma sees the reason', async ({ page }) => {
  await enter(page, 'Student');
  await page.goto(`/student/classes/${DEMO}?reschedule=1`);
  const dialog = page.getByRole('dialog', { name: 'Request a new time' });
  await dialog.getByLabel(/reason/i).fill('Exam that morning.');
  await dialog.getByRole('button', { name: 'Review request' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Send request' }).click();
  await expect(page.getByText(/Request sent/).first()).toBeVisible();

  await switchPersona(page, /academy admin/i);
  await page.goto('/admin/requests');
  await page.getByRole('button', { name: /decline emma wilson’s request/i }).click();
  await page
    .getByRole('dialog')
    .getByLabel(/reason/i)
    .fill('Sofia is away that afternoon.');
  await page.getByRole('dialog').getByRole('button', { name: 'Decline request' }).click();
  await expect(page.getByText(/Request declined/).first()).toBeVisible();

  await switchPersona(page, /emma wilson/i);
  await page.goto(`/student/classes/${DEMO}`);
  await expect(page.getByText('Sat Dec 12, 12:00 PM–1:00 PM').first()).toBeVisible();
  await expect(page.getByText('Academy’s reason: Sofia is away that afternoon.')).toBeVisible();
  // A new request is possible again.
  await expect(page.getByRole('button', { name: 'Request reschedule' })).toBeVisible();
});

test('Workflow C: teach → Emma submits → Sofia reviews → Emma sees feedback; reload and reset', async ({
  page,
}) => {
  const errors = trackErrors(page);
  await enter(page, 'Teacher');
  await page.getByRole('main').getByRole('link', { name: 'Complete lesson' }).click();
  const complete = page.getByRole('dialog', { name: 'Complete lesson' });
  await complete.getByRole('radio', { name: 'Present' }).check();
  await complete.getByLabel(/lesson notes/i).fill('Great café role-play today.');
  await complete.getByRole('checkbox', { name: 'Assign homework' }).check();
  await complete.getByLabel(/homework title/i).fill('Café dialogue');
  await complete.getByLabel(/^instructions/i).fill('Write a six-line café dialogue.');
  await complete.getByLabel(/due date/i).fill('2026-12-15');
  await complete.getByRole('checkbox', { name: /record progress/i }).check();
  await complete.getByLabel('Speaking').selectOption('4');
  await complete.getByLabel(/performance observations/i).fill('More confident speaking.');
  await complete.getByRole('button', { name: 'Complete lesson' }).click();
  await expect(complete).toBeHidden();

  await switchPersona(page, /emma wilson/i);
  await expect(page.getByText('Great café role-play today.')).toBeVisible();
  await page.goto('/student/progress');
  await expect(page.getByRole('img', { name: 'Speaking: 4 out of 5' })).toBeVisible();
  await page.goto('/student/homework');
  await page.getByRole('button', { name: 'Open and submit Café dialogue' }).click();
  const hw = page.getByRole('dialog', { name: 'Café dialogue' });
  await hw.getByLabel(/your response/i).fill('—Hola, un café con leche, por favor.');
  await hw.getByRole('button', { name: 'Submit homework' }).click();
  await hw.getByRole('button', { name: 'Confirm and submit' }).click();
  await expect(page.getByText(/Homework submitted/).first()).toBeVisible();

  await switchPersona(page, /sofia martinez/i);
  await page.goto('/teacher/homework?status=submitted');
  await page.getByRole('button', { name: 'Review Café dialogue' }).first().click();
  const review = page.getByRole('dialog');
  await expect(review).toContainText('un café con leche');
  await review.getByLabel(/feedback/i).fill('¡Perfecto! Natural and polite.');
  await review.getByLabel(/score/i).fill('92');
  await review.getByRole('button', { name: 'Save review' }).click();
  await expect(page.getByText(/Feedback saved/).first()).toBeVisible();

  await switchPersona(page, /emma wilson/i);
  await page.reload();
  await expect(page.getByText('¡Perfecto! Natural and polite.')).toBeVisible();

  await switchPersona(page, /academy admin/i);
  await page.goto('/admin/students/stu-emma-wilson');
  await expect(page.getByText('Café dialogue').first()).toBeVisible();

  // Workflow F: reset restores the seed (homework gone, lesson awaiting again).
  await page.goto('/admin/settings');
  await page.getByRole('button', { name: /reset demo data/i }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: /reset demo data/i })
    .click();
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole('button', { name: 'Enter Student Portal' }).click();
  await page.goto('/student/homework?show=all');
  await expect(page.getByText('Café dialogue')).toHaveCount(0);
  await page.goto('/student/classes/ses-emma-completion-demo');
  await expect(page.getByText('Notes pending')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Workflows D and E: payments reach Emma’s portal; Diego’s reminder is his alone', async ({ page }) => {
  await enter(page, 'Admin');
  await page.goto('/admin/payments?q=1051');
  await page.getByRole('button', { name: 'Record payment for TLA-INV-1051' }).first().click();
  await page
    .getByRole('dialog')
    .getByLabel(/amount/i)
    .fill('200');
  await page.getByRole('dialog').getByRole('button', { name: 'Record payment' }).click();
  await expect(page.getByText(/\$280\.00 remains on TLA-INV-1051/)).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await switchPersona(page, /emma wilson/i);
  await page.goto('/student/payments');
  await expect(page.getByRole('region', { name: 'Fee summary' })).toContainText('Balance due$280.00');
  await expect(page.getByRole('list', { name: 'Payment history' })).toContainText('$200.00');

  await switchPersona(page, /academy admin/i);
  await page.goto('/admin/payments?q=1051');
  await page.getByRole('button', { name: 'Record payment for TLA-INV-1051' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Record payment' }).click();
  await expect(page.getByText('TLA-INV-1051 is now paid in full.')).toBeVisible();
  await page.goto('/admin/payments?invoice=inv-diego-pte');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /send reminder/i })
    .click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Simulate reminder' }).click();
  await expect(page.getByText(/Reminder simulated for Diego/)).toBeVisible();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).last().click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await switchPersona(page, /emma wilson/i);
  await page.goto('/student/payments');
  await expect(page.getByRole('region', { name: 'Fee summary' })).toContainText('Balance due$0.00');
  await page.goto('/student/notifications');
  await expect(page.getByText('Payment reminder')).toHaveCount(0);

  await switchPersona(page, /diego/i);
  await page.goto('/student/notifications');
  await expect(page.getByText('Payment reminder').first()).toBeVisible();
  await expect(page.getByText('Simulated · not sent').first()).toBeVisible();
});

test('student screens have no horizontal overflow', async ({ page }) => {
  await enter(page, 'Student');
  for (const path of [
    '/student',
    '/student/classes',
    `/student/classes/${DEMO}`,
    '/student/homework',
    '/student/progress',
    '/student/payments',
    '/student/notifications',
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

test('mobile: student drawer navigation and homework submission', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Drawer is only used at small widths');
  await enter(page, 'Student');
  await page.getByRole('button', { name: /open navigation menu/i }).click();
  await page
    .getByRole('dialog')
    .getByRole('link', { name: /homework/i })
    .click();
  await expect(page).toHaveURL(/\/student\/homework$/);
  await page.getByRole('button', { name: 'Open and submit Write about your weekend plans' }).click();
  const hw = page.getByRole('dialog', { name: 'Write about your weekend plans' });
  await hw.getByRole('button', { name: 'Submit homework' }).click();
  await expect(hw.getByText(/Write your response/)).toBeVisible();
  await hw.getByLabel(/your response/i).fill('El sábado voy al mercado.');
  await hw.getByRole('button', { name: 'Submit homework' }).click();
  await hw.getByRole('button', { name: 'Confirm and submit' }).click();
  await expect(page.getByRole('button', { name: /^Submitted \(1\)/ })).toBeVisible();
});
