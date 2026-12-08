import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadConfig } from '../config';
import { prisma } from '../db';
import { maintenanceJobs } from '../maintenance/jobs';
import { AUTO_PREFIX, autoBackups, backupDatabase, pruneAutoBackups } from './backup';

const temps: string[] = [];
const tempDir = () => {
  const d = mkdtempSync(path.join(os.tmpdir(), 'sr-backup-'));
  temps.push(d);
  return d;
};
afterEach(() => {
  for (const d of temps.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('automatic backups', () => {
  it('writes sushi-auto files and keeps only the newest N, never touching manual ones', () => {
    const dir = tempDir();
    for (let day = 1; day <= 9; day++) {
      writeFileSync(
        path.join(dir, `sushi-auto-202612${String(day).padStart(2, '0')}-030000.db`),
        '',
      );
    }
    writeFileSync(path.join(dir, 'sushi-20261201-120000.db'), ''); // manual
    writeFileSync(path.join(dir, 'notes.txt'), '');
    const deleted = pruneAutoBackups(dir, 7);
    expect(deleted.map((f) => path.basename(f))).toEqual([
      'sushi-auto-20261202-030000.db',
      'sushi-auto-20261201-030000.db',
    ]);
    expect(autoBackups(dir)).toHaveLength(7);
    expect(readdirSync(dir)).toContain('sushi-20261201-120000.db');
    expect(readdirSync(dir)).toContain('notes.txt');
  });

  it('makes a real automatic backup of the database', async () => {
    const dir = tempDir();
    const file = await backupDatabase(prisma, dir, new Date(), AUTO_PREFIX);
    expect(existsSync(file)).toBe(true);
    expect(autoBackups(dir)).toEqual([file]);
  });

  it('schedules the backup job from the last backup, or not at all when off', () => {
    const dir = tempDir();
    const config = loadConfig({ ...process.env, SR_BACKUP_DIR: dir });
    const jobs = maintenanceJobs({ prisma, config });
    expect(jobs.map((j) => j.name)).toEqual(['cleanup', 'backup']);
    expect(jobs[1]?.firstAfterMs).toBe(2 * 60 * 1000); // never backed up: soon
    const off = loadConfig({ ...process.env, SR_BACKUP_DIR: dir, SR_BACKUP_EVERY_HOURS: '0' });
    expect(maintenanceJobs({ prisma, config: off }).map((j) => j.name)).toEqual(['cleanup']);
  });
});
