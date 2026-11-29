import { expect, test } from '@playwright/test';
import { input, typePassage } from './helpers';

test('a guest practises and the run is saved', async ({ page }) => {
  await page.goto('/practice');
  await expect(input(page)).toBeEditable({ timeout: 10_000 });
  await input(page).focus();
  await typePassage(page, 40, 55);

  await expect(page.getByRole('button', { name: 'Practice again' })).toBeVisible();
  await expect(page.getByText('Saved to your profile ✓')).toBeVisible();
});
