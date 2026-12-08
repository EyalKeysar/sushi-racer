import { expect, test } from '@playwright/test';

test('an unknown address shows the lost plate and leads home', async ({ page }) => {
  await page.goto('/no-such-page');
  await expect(
    page.getByRole('heading', { name: 'This plate went around the belt and never came back.' }),
  ).toBeVisible();
  await expect(page).toHaveTitle('Page not found · Sushi Racer');
  await page.getByRole('link', { name: 'Back home' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('a page that fails to load shows the error screen, and Reload recovers', async ({ page }) => {
  // the leaderboard's code arrives on demand (R14); losing it is a real way for a page to fail
  await page.route(/\/assets\/LeaderboardPage-[\w-]+\.js$/, (route) => route.abort());
  await page.goto('/');
  await page.getByRole('link', { name: 'Leaderboard' }).first().click();

  const heading = page.getByRole('heading', { name: 'Something went wrong in the kitchen.' });
  await expect(heading).toBeVisible();
  await expect(heading).toBeFocused();
  // the header stays, so the player can still leave
  await expect(page.getByRole('link', { name: 'Leaderboard' }).first()).toBeVisible();

  await page.unroute(/\/assets\/LeaderboardPage-[\w-]+\.js$/);
  await page.getByRole('button', { name: 'Reload' }).click();
  await expect(page.getByRole('heading', { name: 'Leaderboard', exact: true })).toBeVisible();
});
