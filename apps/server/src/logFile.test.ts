import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createLogFile } from './logFile';

const temps: string[] = [];
afterEach(() => {
  for (const d of temps.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('createLogFile', () => {
  it('writes one file per day and deletes files older than the limit', async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'sr-log-'));
    temps.push(dir);
    writeFileSync(path.join(dir, 'sushi-racer-2026-11-01.log'), 'old\n');
    writeFileSync(path.join(dir, 'sushi-racer-2026-12-01.log'), 'recent\n');
    writeFileSync(path.join(dir, 'other.log'), 'not ours\n');
    let now = new Date(2026, 11, 8, 23, 59);
    const file = createLogFile(path.join(dir, 'sushi-racer.log'), 14, () => now);
    file.write('{"a":1}');
    now = new Date(2026, 11, 9, 0, 1);
    file.write('{"b":2}');
    await file.close();
    expect(readdirSync(dir).sort()).toEqual([
      'other.log',
      'sushi-racer-2026-12-01.log',
      'sushi-racer-2026-12-08.log',
      'sushi-racer-2026-12-09.log',
    ]);
    expect(readFileSync(path.join(dir, 'sushi-racer-2026-12-09.log'), 'utf8')).toBe('{"b":2}\n');
  });
});
