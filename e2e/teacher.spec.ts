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

async function enterTeacher(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /enter teacher portal/i }).click();
  await expect(page.getByRole('heading', { name: 'Good to see you, Sofia' })).toBeVisible();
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

test('teacher completes Emma’s lesson with homework and progress; it persists and reaches the student', async ({
  page,
}) => {
  const errors = trackErrors(page);
  await enterTeacher(page);

  const main = page.getByRole('main');
  await main.getByRole('link', { name: 'Complete lesson' }).click();
  const dialog = page.getByRole('dialog', { name: 'Complete lesson' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Toronto');

  await dialog.getByRole('radio', { name: 'Present' }).check();
  await dialog.getByLabel(/topics covered/i).fill('Ordering at a restaurant');
  await dialog.getByLabel(/lesson notes/i).fill('Emma handled the role-play confidently.');
  await dialog.getByRole('checkbox', { name: 'Assign homework' }).check();
  await dialog.getByLabel(/homework title/i).fill('Menu dialogue');
  await dialog.getByLabel(/^instructions/i).fill('Write a six-line dialogue ordering a meal.');
  await dialog.getByLabel(/due date/i).fill('2026-12-15');
  await dialog.getByRole('checkbox', { name: /record progress/i }).check();
  await dialog.getByLabel('Speaking').selectOption('4');
  await dialog.getByLabel(/performance observations/i).fill('Speaking with more confidence.');
  await dialog.getByRole('button', { name: 'Complete lesson' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/lesson completed/i).first()).toBeVisible();

  // Persisted across a reload: nothing left awaiting completion.
  await page.goto('/teacher');
  await expect(page.getByText('All caught up')).toBeVisible();

  // Emma's record shows the new homework and the progress change.
  await page.goto('/teacher/students/stu-emma-wilson');
  await expect(page.getByRole('heading', { name: 'Emma Wilson', level: 1 })).toBeVisible();
  await expect(page.getByText('Menu dialogue')).toBeVisible();
  await expect(
    page
      .getByRole('list', { name: 'Progress history' })
      .getByRole('listitem')
      .first()
      .getByLabel('Speaking up 1'),
  ).toBeVisible();

  // Student persona sees the notes and the new homework count.
  await switchPersona(page, /emma wilson/i);
  await expect(page.getByRole('heading', { name: 'Hello, Emma' })).toBeVisible();
  await expect(page.getByText(/Emma handled the role-play confidently\./)).toBeVisible();

  expect(errors).toEqual([]);
});

test('teacher reviews submitted homework with feedback and a score', async ({ page }) => {
  const errors = trackErrors(page);
  await enterTeacher(page);
  await page.getByRole('main').getByRole('link', { name: 'Review', exact: true }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/feedback/i).fill('Clear structure; watch your accents.');
  await dialog.getByLabel(/score/i).fill('86');
  await dialog.getByRole('button', { name: 'Save review' }).click();
  await expect(page.getByText(/feedback saved/i).first()).toBeVisible();
  // Persisted: after a reload the dashboard has nothing left to review.
  await page.goto('/teacher/homework?status=submitted');
  await expect(page.getByRole('status')).toContainText('Showing 0 of 3');
  await page.goto('/teacher');
  await expect(page.getByText('Nothing to review')).toBeVisible();
  expect(errors).toEqual([]);
});

test('teacher schedule navigates weeks and teacher availability blocks stranding a booked lesson', async ({
  page,
}) => {
  const errors = trackErrors(page);
  await enterTeacher(page);
  await page.goto('/teacher/schedule');
  await expect(page.getByRole('heading', { name: 'My schedule', level: 1 })).toBeVisible();
  await expect(page.getByText('Dec 7 – Dec 13, 2026')).toBeVisible();
  await page.getByRole('button', { name: 'Next week' }).click();
  await expect(page.getByText('Dec 14 – Dec 20, 2026')).toBeVisible();
  await page.getByRole('button', { name: 'Today', exact: true }).click();
  await expect(page.getByText('Dec 7 – Dec 13, 2026')).toBeVisible();

  await page.goto('/teacher/availability');
  await page.getByRole('button', { name: /remove saturday/i }).click();
  await expect(page.getByRole('list', { name: 'Affected lessons' })).toContainText('Emma Wilson');
  await page.getByRole('button', { name: 'Save availability' }).click();
  await expect(page.getByText(/outside/i).first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: /remove saturday/i })).toBeVisible();
  expect(errors).toEqual([]);
});
