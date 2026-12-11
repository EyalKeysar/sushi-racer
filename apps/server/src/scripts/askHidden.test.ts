import { PassThrough } from 'node:stream';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => vi.restoreAllMocks());

describe('createSecretPrompt', () => {
  it('reads one piped line per question, even when all arrive at once', async () => {
    const input = new PassThrough();
    vi.spyOn(process, 'stdin', 'get').mockReturnValue(input as unknown as typeof process.stdin);
    const written: string[] = [];
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
      written.push(String(chunk));
      return true;
    });
    const { createSecretPrompt } = await import('./askHidden');
    const prompt = createSecretPrompt();
    input.write('first-secret\nsecond-secret\n');
    expect(await prompt.ask('New password: ')).toBe('first-secret');
    expect(await prompt.ask('Type it again: ')).toBe('second-secret');
    input.end();
    expect(await prompt.ask('More: ')).toBe('');
    prompt.close();
    expect(written.join('')).not.toContain('secret');
    expect(written.join('')).toContain('New password: ');
  });
});
