import { expect, test, type Page } from '@playwright/test';

const OLD = 'first-pass-123';
const NEW = 'second-pass-456';

async function logIn(page: Page, username: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
}

async function logOut(page: Page, username: string) {
  await page.getByRole('button', { name: username }).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await expect(page.getByRole('button', { name: username })).toHaveCount(0);
}

test('sign up, log out, log in and change the password', async ({ page }) => {
  // names are unique per run: the e2e database is kept between runs
  const username = `e2e_${Date.now().toString(36)}`;

  await page.goto('/signup');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(OLD);
  await page.getByLabel('Confirm password').fill(OLD);
  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page.getByRole('button', { name: username })).toBeVisible();

  await logOut(page, username);
  await logIn(page, username, OLD);
  await expect(page.getByRole('button', { name: username })).toBeVisible();

  await page.getByRole('button', { name: username }).click();
  await page.getByRole('menuitem', { name: 'Account' }).click();
  await page.getByLabel('Current password').fill(OLD);
  await page.getByLabel('New password', { exact: true }).fill(NEW);
  await page.getByLabel('Repeat new password').fill(NEW);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText('Password changed.')).toBeVisible();

  await logOut(page, username);
  await logIn(page, username, OLD);
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('button', { name: username })).toHaveCount(0);
  await logIn(page, username, NEW);
  await expect(page.getByRole('button', { name: username })).toBeVisible();
});
