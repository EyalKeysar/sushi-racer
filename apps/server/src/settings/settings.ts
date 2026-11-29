import type { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { DEFAULT_SETTINGS, type ServerSettings } from '@sushi/shared';

/** one schema per setting: stored values and admin input are checked against it */
export const settingSchemas = {
  registrationOpen: z.boolean(),
  emotesEnabled: z.boolean(),
  studioAccess: z.enum(['admins', 'accounts']),
};

export interface Settings {
  get(): Promise<ServerSettings>;
  update(partial: Partial<ServerSettings>): Promise<ServerSettings>;
}

function parseStored(value: string): unknown {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return undefined;
  }
}

/** Server-wide settings, kept in the `Setting` table and cached in memory. */
export function createSettings(prisma: PrismaClient): Settings {
  let cache: Promise<ServerSettings> | null = null;

  async function load(): Promise<ServerSettings> {
    const rows = await prisma.setting.findMany();
    const result: Record<string, unknown> = { ...DEFAULT_SETTINGS };
    for (const { key, value } of rows) {
      if (!Object.hasOwn(settingSchemas, key)) continue;
      const schema = settingSchemas[key as keyof ServerSettings];
      const parsed = schema.safeParse(parseStored(value));
      if (parsed.success) result[key] = parsed.data; // anything unreadable keeps the default
    }
    return result as unknown as ServerSettings;
  }

  function get(): Promise<ServerSettings> {
    cache ??= load().catch((err: unknown) => {
      cache = null;
      throw err;
    });
    return cache;
  }

  return {
    get,
    async update(partial) {
      const changes = Object.entries(partial).filter(([, v]) => v !== undefined);
      await prisma.$transaction(
        changes.map(([key, v]) => {
          const value = JSON.stringify(v);
          return prisma.setting.upsert({
            where: { key },
            create: { key, value },
            update: { value },
          });
        }),
      );
      cache = null;
      return get();
    },
  };
}
