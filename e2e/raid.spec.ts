import { expect, test } from '@playwright/test';

/**
 * Two players sit at a raid table and type nothing: the chef's attacks take every heart and the
 * raid ends lost for both. Winning would take minutes of typing, so the loss covers the whole
 * life of a raid (create, join by link, start, attacks, result) in far less time.
 */
test('two players lose a raid to the Hungry Chef', async ({ browser }) => {
  test.setTimeout(240_000);
  const hostContext = await browser.newContext();
  const friendContext = await browser.newContext();
  const host = await hostContext.newPage();
  const friend = await friendContext.newPage();

  await host.goto('/raid');
  await expect(host).toHaveURL(/\/raid\/[A-Z2-9]{6}$/);
  const code = new URL(host.url()).pathname.split('/').pop()!;
  await friend.goto(`/raid/${code}`);
  await expect(host.getByText('2 of 6 at the table.')).toBeVisible();
  await expect(friend.getByText('Waiting for the host to start the raid…')).toBeVisible();

  await host.getByRole('button', { name: 'Start raid' }).click();
  for (const page of [host, friend]) {
    await expect(page.getByRole('heading', { name: 'The chef is still hungry.' })).toBeVisible({
      timeout: 200_000,
    });
    await expect(page.getByRole('table', { name: 'What each player did' })).toBeVisible();
  }

  await hostContext.close();
  await friendContext.close();
});
