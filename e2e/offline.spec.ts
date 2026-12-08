import { expect, test, type WebSocketRoute } from '@playwright/test';
import { input, PASSAGE, typeText } from './helpers';

test('a race survives a dropped connection', async ({ page, context }) => {
  // every socket goes through here, so the test can cut it like a network drop
  let offline = false;
  const sockets: WebSocketRoute[] = [];
  const held: WebSocketRoute[] = [];
  await page.routeWebSocket(/\/socket\.io\//, (ws) => {
    // like a dead network: a reconnect attempt waits until the network comes back
    if (offline) {
      held.push(ws);
      return;
    }
    ws.connectToServer();
    sockets.push(ws);
  });

  await page.goto('/race');
  await expect(input(page)).toBeEditable({ timeout: 10_000 });
  await input(page).focus();
  const half = Math.floor(PASSAGE.length / 2);
  await typeText(page, PASSAGE.slice(0, half), 40, 55);

  offline = true;
  await context.setOffline(true);
  await Promise.all(sockets.splice(0).map((ws) => ws.close()));
  await expect(page.getByRole('status').filter({ hasText: 'Reconnecting…' })).toBeVisible();

  await page.waitForTimeout(3000);
  offline = false;
  await context.setOffline(false);
  for (const ws of held.splice(0)) ws.connectToServer();
  await expect(page.getByText('Reconnected')).toBeVisible({ timeout: 15_000 });

  await input(page).focus();
  await typeText(page, PASSAGE.slice(half), 40, 55);
  await expect(page.getByRole('heading', { name: 'Public race · Results' })).toBeVisible({
    timeout: 30_000,
  });
  const you = page.getByRole('table', { name: 'Race results' }).locator('tbody tr', {
    hasText: 'YOU',
  });
  expect(Number(await you.locator('td').nth(2).innerText())).toBeGreaterThan(0);
});
