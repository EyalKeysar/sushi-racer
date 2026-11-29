import type { Page } from '@playwright/test';

/** the `test-short` passage, forced by SR_FIXED_PASSAGE_ID */
export const PASSAGE = 'Fresh salmon rides the belt to the counter.';

export const input = (page: Page) => page.getByRole('textbox', { name: 'Type the passage here' });

/** Human-like typing: one key at a time with random pauses. */
export async function typePassage(page: Page, minMs: number, maxMs: number) {
  for (const ch of PASSAGE) {
    await page.keyboard.type(ch);
    await page.waitForTimeout(minMs + Math.random() * (maxMs - minMs));
  }
}
