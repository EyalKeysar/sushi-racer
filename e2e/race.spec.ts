import { expect, test, type Page } from '@playwright/test';

/** the `test-short` passage, forced by SR_FIXED_PASSAGE_ID */
const PASSAGE = 'Fresh salmon rides the belt to the counter.';

const input = (page: Page) => page.getByRole('textbox', { name: 'Type the passage here' });

/** Human-like typing: one key at a time with random pauses. */
async function typePassage(page: Page, minMs: number, maxMs: number) {
  for (const ch of PASSAGE) {
    await page.keyboard.type(ch);
    await page.waitForTimeout(minMs + Math.random() * (maxMs - minMs));
  }
}

async function expectResults(page: Page, yourPlace: string) {
  await expect(page.getByRole('heading', { name: 'Private race · Results' })).toBeVisible({
    timeout: 20_000,
  });
  const rows = page.getByRole('table', { name: 'Race results' }).locator('tbody tr');
  await expect(rows).toHaveCount(2);
  await expect(rows.filter({ hasText: 'YOU' }).locator('td').first()).toHaveText(yourPlace);
  for (let i = 0; i < 2; i++) {
    const wpm = Number(await rows.nth(i).locator('td').nth(2).innerText());
    expect(wpm).toBeGreaterThan(0);
  }
}

test('two friends race in a private room', async ({ browser }) => {
  const hostContext = await browser.newContext();
  const friendContext = await browser.newContext();
  const host = await hostContext.newPage();
  const friend = await friendContext.newPage();

  await host.goto('/');
  await host.getByRole('button', { name: 'Race friends' }).click();
  await expect(host).toHaveURL(/\/r\/[A-Z2-9]{6}$/);
  const code = new URL(host.url()).pathname.split('/').pop()!;

  await friend.goto(`/r/${code}`);
  await expect(host.getByRole('heading', { name: 'Racers (2/10)' })).toBeVisible();
  await host.getByRole('button', { name: 'Start race' }).click();

  await expect(input(host)).toBeEditable({ timeout: 10_000 });
  await expect(input(friend)).toBeEditable({ timeout: 10_000 });
  await input(host).focus();
  await input(friend).focus();
  // the host types a little faster, so finishes first
  await Promise.all([typePassage(host, 40, 55), typePassage(friend, 75, 90)]);

  await expectResults(host, '1');
  await expectResults(friend, '2');

  await hostContext.close();
  await friendContext.close();
});
