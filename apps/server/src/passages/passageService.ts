import type { Passage, PrismaClient } from '@prisma/client';
import { CODE_LANGUAGES, type CodeLanguage, type PassageDTO, type TextKind } from '@sushi/shared';

export function toDTO(p: Passage): PassageDTO {
  return {
    id: p.id,
    text: p.text,
    title: p.title,
    author: p.author,
    year: p.year,
    kind: p.kind === 'code' ? 'code' : 'prose',
    language: CODE_LANGUAGES.find((l) => l === p.language) ?? null,
  };
}

export interface PassageFilter {
  /** prose unless asked otherwise */
  kind?: TextKind;
  /** code only */
  language?: CodeLanguage;
  /** 1..5; ignored if no passage has it */
  difficulty?: number;
}

/** a passage is playable while the seed keeps it active and no admin has switched it off */
const playable = (p: Passage) => p.active && !p.disabled;

/** In-memory cache of passages, loaded at boot and after admin or studio changes. */
export class PassageService {
  private proseList: Passage[] = [];
  private codeList: Passage[] = [];
  private byId = new Map<string, Passage>();

  constructor(
    private readonly prisma: PrismaClient,
    private readonly fixedId?: string,
  ) {}

  async loadAll(): Promise<void> {
    const all = await this.prisma.passage.findMany({ orderBy: { id: 'asc' } });
    this.proseList = all.filter((p) => playable(p) && p.kind === 'prose');
    this.codeList = all.filter((p) => playable(p) && p.kind === 'code');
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

  private matching({ kind = 'prose', language }: PassageFilter): Passage[] {
    const list = kind === 'code' ? this.codeList : this.proseList;
    return language ? list.filter((p) => p.language === language) : list;
  }

  /** whether any playable passage fits the kind and language */
  has(filter: PassageFilter): boolean {
    return this.matching(filter).length > 0;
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
    const { kind = 'prose', language } = filter;
    if (this.fixedId) {
      const fixed = this.byId.get(this.fixedId);
      if (fixed && fixed.kind === kind && (!language || fixed.language === language)) return fixed;
    }
    const exclude = new Set(excludeIds);
    const all = this.matching(filter);
    const wanted = all.filter(
      (p) => filter.difficulty === undefined || p.difficulty === filter.difficulty,
    );
    const matching = wanted.length > 0 ? wanted : all;
    const pool = matching.filter((p) => !exclude.has(p.id));
    const from = pool.length > 0 ? pool : matching;
    const p = from[Math.floor(rand() * from.length)];
    if (!p) throw new Error('No passages loaded');
    return p;
  }
}
