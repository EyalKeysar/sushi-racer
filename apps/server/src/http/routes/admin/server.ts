import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import type { AdminServerDTO } from '@sushi/shared';
import { recentAudit, writeAudit } from '../../../admin/audit';
import { backupDatabase, lastAutoBackupAt } from '../../../admin/backup';
import type { Deps } from '../../../deps';
import { settingSchemas } from '../../../settings/settings';
import { VERSION } from '../../../version';

const settingsBody = z.object(settingSchemas).partial().strict();

/** size of the SQLite database, without having to know where its file is */
async function databaseBytes(prisma: PrismaClient): Promise<number> {
  const pragma = async (name: 'page_count' | 'page_size') => {
    const [row] = await prisma.$queryRawUnsafe<Record<string, unknown>[]>(`PRAGMA ${name}`);
    return Number(row?.[name] ?? 0);
  };
  return (await pragma('page_count')) * (await pragma('page_size'));
}

/** Settings, server facts and backups. */
export function adminServerRouter(deps: Deps) {
  const { prisma } = deps;
  const r = Router();

  r.get('/settings', async (_req, res) => {
    res.json(await deps.settings.get());
  });

  r.post('/settings', async (req, res) => {
    const changes = settingsBody.parse(req.body);
    const settings = await deps.settings.update(changes);
    const target = Object.entries(changes)
      .map(([key, value]) => `${key}=${String(value)}`)
      .join(', ');
    await writeAudit(prisma, req.identity.id, 'settings.update', target);
    res.json(settings);
  });

  r.get('/server', async (_req, res) => {
    const body: AdminServerDTO = {
      version: VERSION,
      uptimeSec: Math.round(process.uptime()),
      dbBytes: await databaseBytes(prisma),
      lastAutoBackupAt: lastAutoBackupAt(deps.config.BACKUP_DIR)?.toISOString() ?? null,
      audit: await recentAudit(prisma),
    };
    res.json(body);
  });

  r.post('/backup', async (req, res) => {
    const file = await backupDatabase(prisma, deps.config.BACKUP_DIR);
    await writeAudit(prisma, req.identity.id, 'backup', file);
    res.json({ file });
  });

  return r;
}
