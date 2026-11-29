import type { Passage, PrismaClient } from '@prisma/client';
import type { PassageDTO } from '@sushi/shared';

export function toDTO(p: Passage): PassageDTO {
  return { id: p.id, text: p.text, title: p.title, author: p.author, year: p.year };
}

/** In-memory cache of passages, loaded once at boot. */
export class PassageService {
  private active: Passage[] = [];
  private byId = new Map<string, Passage>();

  constructor(
    private readonly prisma: PrismaClient,
    private readonly fixedId?: string,
  ) {}

  async loadAll(): Promise<void> {
    const all = await this.prisma.passage.findMany({ orderBy: { id: 'asc' } });
    this.active = all.filter((p) => p.active);
    this.byId = new Map(all.filter((p) => p.active || p.id === this.fixedId).map((p) => [p.id, p]));
    if (this.active.length === 0) throw new Error('No active passages. Run npm run db:deploy.');
  }

  /** the texts of the active passages, in id order */
  activeTexts(): string[] {
    return this.active.map((p) => p.text);
  }

  get fixedPassageId(): string | undefined {
    return this.fixedId;
  }

  /** Active passage, or the configured fixed passage even if inactive. */
  getById(id: string): Passage | undefined {
    return this.byId.get(id);
  }

  random(excludeIds: string[] = [], rand: () => number = Math.random): Passage {
    if (this.fixedId) {
      const fixed = this.byId.get(this.fixedId);
      if (fixed) return fixed;
    }
    const exclude = new Set(excludeIds);
    const pool = this.active.filter((p) => !exclude.has(p.id));
    const from = pool.length > 0 ? pool : this.active;
    const p = from[Math.floor(rand() * from.length)];
    if (!p) throw new Error('No passages loaded');
    return p;
  }
}
