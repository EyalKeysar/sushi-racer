import type { Passage, PrismaClient } from '@prisma/client';
import type { PassageDTO } from '@sushi/shared';

export function toDTO(p: Passage): PassageDTO {
  return { id: p.id, text: p.text, title: p.title, author: p.author, year: p.year };
}

export interface PassageFilter {
  /** 1..5; ignored if no passage has it */
  difficulty?: number;
}

/** a passage is playable while the seed keeps it active and no admin has switched it off */
const playable = (p: Passage) => p.active && !p.disabled;

/** In-memory cache of passages, loaded at boot and after admin or studio changes. */
export class PassageService {
  private proseList: Passage[] = [];
  private byId = new Map<string, Passage>();

  constructor(
    private readonly prisma: PrismaClient,
    private readonly fixedId?: string,
  ) {}

  async loadAll(): Promise<void> {
    const all = await this.prisma.passage.findMany({ orderBy: { id: 'asc' } });
    this.proseList = all.filter((p) => playable(p) && p.kind === 'prose');
    this.byId = new Map(
      all.filter((p) => playable(p) || p.id === this.fixedId).map((p) => [p.id, p]),
    );
    if (this.proseList.length === 0) {
      throw new Error('No active passages. Run npm run db:deploy.');
    }
  }

  /** reload after passages changed */
  reload(): Promise<void> {
    return this.loadAll();
  }

  /** the playable prose passages, in id order */
  prose(): readonly Passage[] {
    return this.proseList;
  }

  get fixedPassageId(): string | undefined {
    return this.fixedId;
  }

  /** Playable passage, or the configured fixed passage even if inactive. */
  getById(id: string): Passage | undefined {
    return this.byId.get(id);
  }

  random(
    excludeIds: string[] = [],
    rand: () => number = Math.random,
    filter: PassageFilter = {},
  ): Passage {
    if (this.fixedId) {
      const fixed = this.byId.get(this.fixedId);
      if (fixed) return fixed;
    }
    const exclude = new Set(excludeIds);
    const wanted = this.proseList.filter(
      (p) => filter.difficulty === undefined || p.difficulty === filter.difficulty,
    );
    const matching = wanted.length > 0 ? wanted : this.proseList;
    const pool = matching.filter((p) => !exclude.has(p.id));
    const from = pool.length > 0 ? pool : matching;
    const p = from[Math.floor(rand() * from.length)];
    if (!p) throw new Error('No passages loaded');
    return p;
  }
}
