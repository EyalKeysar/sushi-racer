import type { PrismaClient } from '@prisma/client';
import type { AuditEntry } from '@sushi/shared';
import { log } from '../logger';

const AUDIT_SHOWN = 100;

/**
 * Records one admin action, in the database (shown in the Server tab) and in the log, which an
 * admin cannot change from the app, so the trail survives a database edit.
 */
export async function writeAudit(
  prisma: PrismaClient,
  adminId: string,
  action: string,
  target = '',
): Promise<void> {
  await prisma.auditLog.create({ data: { adminId, action, target } });
  log.info('Admin action', { audit: true, adminId, action, target });
}

/** The newest actions, with the admin's current name. */
export async function recentAudit(prisma: PrismaClient): Promise<AuditEntry[]> {
  const rows = await prisma.auditLog.findMany({
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: AUDIT_SHOWN,
  });
  const admins = await prisma.user.findMany({
    where: { id: { in: [...new Set(rows.map((r) => r.adminId))] } },
    select: { id: true, username: true },
  });
  const names = new Map(admins.map((a) => [a.id, a.username]));
  return rows.map((r) => ({
    id: r.id,
    admin: names.get(r.adminId) ?? null,
    action: r.action,
    target: r.target,
    createdAt: r.createdAt.toISOString(),
  }));
}
