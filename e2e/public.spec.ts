import { expect, test } from '@playwright/test';
import { input, typePassage } from './helpers';

test('a guest finishes a public race against bots', async ({ page }) => {
  await page.goto('/race');
  await expect(input(page)).toBeEditable({ timeout: 10_000 });
  await input(page).focus();
  await typePassage(page, 40, 55);

  await expect(page.getByRole('heading', { name: 'Public race · Results' })).toBeVisible({
    timeout: 20_000,
  });
});
