import { expect, type Page } from '@playwright/test';

export type DemoRole = 'Admin' | 'Teacher' | 'Student';

const HOME: Record<DemoRole, RegExp> = { Admin: /\/admin$/, Teacher: /\/teacher$/, Student: /\/student$/ };

/** The login page's own heading ("Welcome back", not the admin's "Welcome back, Khushboo"). */
export function loginHeading(page: Page) {
  return page.getByRole('heading', { name: 'Welcome back', level: 1, exact: true });
}

/** Signs out through the persona menu and waits for the login page. */
export async function signOut(page: Page) {
  await page.getByRole('button', { name: /demo persona:/i }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(loginHeading(page)).toBeVisible();
}

/**
 * Signs in with a demo shortcut (Admin → academy admin, Teacher → Sofia Martinez,
 * Student → Emma Wilson). If a persona is already signed in, signs out first.
 */
export async function signIn(page: Page, role: DemoRole) {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  if (!(await loginHeading(page).isVisible())) await signOut(page);
  await page
    .getByRole('region', { name: 'Explore the demo' })
    .getByRole('button', { name: new RegExp(`^${role}`) })
    .click();
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(HOME[role]);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}
