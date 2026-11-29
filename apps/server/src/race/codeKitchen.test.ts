import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import {
  DEFAULT_RULES,
  mulberry32,
  stripIndent,
  typedLength,
  validateSnippet,
  type Identity,
  type PassageDTO,
} from '@sushi/shared';
import { createApp } from '../app';
import { createSession } from '../auth/sessions';
import { prisma } from '../db';
import type { Deps } from '../deps';
import type { RaceRecord } from '../results/recorder';
import { loadSnippetFile } from '../scripts/seedPassages';
import { clearLeaderboardCache } from '../stats/leaderboard';
import { createUser } from '../../test/fixtures';
import { cookieHeader, makeDeps } from '../../test/helpers';
import { Bot } from './Bot';
import { saveRaceResults } from './persist';
import { Race } from './Race';
import { RaceManager } from './RaceManager';

const CODE = 'def add(a, b):\n    total = a + b\n    return total';
const PASSAGE: PassageDTO = {
  id: 'code-test',
  text: CODE,
  title: 'Add',
  author: 'Sushi Racer',
  year: 2026,
  kind: 'code',
  language: 'python',
};
const guest = (n: number): Identity => ({
  kind: 'guest',
  id: `code${n}`,
  displayName: `Guest ${n}`,
  sushi: 'tamago',
});
const PYTHON = { ...DEFAULT_RULES, language: 'python' } as const;

describe('code snippets', () => {
  it('every seeded snippet follows the rules, at least 15 per language', () => {
    const snippets = loadSnippetFile();
    for (const s of snippets) expect(validateSnippet(s), s.id).toBeNull();
    expect(new Set(snippets.map((s) => s.id)).size).toBe(snippets.length);
    for (const language of ['python', 'javascript', 'c']) {
      expect(snippets.filter((s) => s.language === language).length).toBeGreaterThanOrEqual(15);
    }
  });

  it('refuses bad snippets', () => {
    const ok = 'x = 1\n'.repeat(8).trimEnd();
    expect(validateSnippet({ text: ok })).toBeNull();
    for (const [text, problem] of [
      [`\t${ok}`, 'tabs'],
      [`${ok} é`, 'ASCII'],
      ['x = 1', 'length'],
      ['x'.repeat(601), 'length'],
      [ok.replace('1\n', '1 \n'), 'trailing'],
      [`\n${ok}`, 'empty line'],
      [`${ok}\n`, 'empty line'],
      ['x = 1\n'.repeat(21).trimEnd(), 'more than 20 lines'],
    ] as const) {
      expect(validateSnippet({ text })).toContain(problem);
    }
  });
});

describe('Code Kitchen races', () => {
  beforeEach(() => vi.useFakeTimers({ now: 3_000_000 }));
  afterEach(() => vi.useRealTimers());

  it('bots type the code without indentation and reach the end', () => {
    const bot = new Bot(CODE, 60, mulberry32(5), true);
    const plain = new Bot(stripIndent(CODE), 60, mulberry32(5));
    expect(bot.finishMs).toBe(plain.finishMs);
    let last = 0;
    for (let ms = 0; ms <= bot.finishMs; ms += 100) {
      const at = bot.progressAt(ms);
      expect(at).toBeGreaterThanOrEqual(last);
      expect(typedLength(CODE, at)).toBe(plain.progressAt(ms));
      last = at;
    }
    expect(bot.progressAt(bot.finishMs)).toBe(CODE.length);
  });

  it('computes speed from typed characters only', () => {
    const race = new Race({
      mode: 'PRIVATE',
      passage: PASSAGE,
      timings: { countdownMs: 1000, lobbyFillMs: 8000 },
      emitter: { toSocket: () => {} },
      rng: mulberry32(1),
    });
    race.addHuman(guest(1), 's1');
    race.addBot(60);
    race.startCountdown();
    vi.advanceTimersByTime(1000 + 6000);
    const typed = typedLength(CODE, CODE.length);
    expect(typed).toBeLessThan(CODE.length);
    const result = race.handleFinish('g:code1', {
      raceId: race.raceId,
      totalKeystrokes: typed,
      correctKeystrokes: typed,
    });
    expect(result.wpm).toBe(Math.round((typed / 5 / 0.1) * 100) / 100);
  });

  it('switches a room to code, with a new round, and keeps the language on rematch', async () => {
    vi.useRealTimers();
    const deps = await makeDeps();
    vi.useFakeTimers({ now: 3_000_000 });
    const saved: RaceRecord[] = [];
    const m = new RaceManager({
      emitter: { toSocket: () => {} },
      passages: deps.passages,
      timings: { countdownMs: 1000, lobbyFillMs: 8000 },
    });
    const { code } = m.rooms.create(guest(1));
    const room = m.rooms.byCode.get(code)!;
    m.rooms.join(guest(1), 's1', code);
    m.rooms.addBot(guest(1), 's1');
    const prose = { raceId: room.raceId };

    m.rooms.setRules(guest(1), 's1', PYTHON);
    expect(room.passage).toMatchObject({ kind: 'code', language: 'python' });
    expect(room.raceId).not.toBe(prose.raceId);
    expect(room.racers.find((r) => r.isBot)!.bot!.text).toBe(room.passage.text);

    const first = { raceId: room.raceId, passage: room.passage.id };
    m.rooms.setRules(guest(1), 's1', { ...PYTHON, suddenDeath: true }); // same text
    expect(room.raceId).toBe(first.raceId);
    m.rooms.setRules(guest(1), 's1', PYTHON);

    m.rooms.start(guest(1), 's1');
    vi.advanceTimersByTime(1000 + 5000);
    m.finish(guest(1), { raceId: room.raceId, totalKeystrokes: 9, correctKeystrokes: 9 });
    await saveRaceResults({ recordRace: async (r) => void saved.push(r), onSaved: () => {} }, room);
    expect(saved[0]!.results[0]).toMatchObject({
      textKind: 'code',
      language: 'python',
      ranked: false,
      rules: 'CODE:python',
    });

    m.rooms.rematch(guest(1), 's1');
    expect(room.passage).toMatchObject({ kind: 'code', language: 'python' });
    expect(room.passage.id).not.toBe(first.passage);
    m.rooms.setRules(guest(1), 's1', DEFAULT_RULES);
    expect(room.passage.kind).toBe('prose');
  });
});

describe('Code Kitchen API', () => {
  let deps: Deps;
  beforeAll(async () => {
    deps = await makeDeps();
  });
  afterAll(() => clearLeaderboardCache());

  it('serves code by language and keeps prose callers on prose', async () => {
    const app = createApp(deps);
    for (const language of ['python', 'javascript', 'c']) {
      const res = await request(app).get(`/api/passages/random?kind=code&language=${language}`);
      expect(res.body.passage).toMatchObject({ kind: 'code', language });
    }
    const any = await request(app).get('/api/passages/random?kind=code');
    expect(any.body.passage.kind).toBe('code');
    for (let i = 0; i < 50; i++) {
      expect((await request(app).get('/api/passages/random')).body.passage.kind).toBe('prose');
    }
    const bad = await request(app).get('/api/passages/random?kind=code&language=cobol');
    expect(bad.status).toBe(400);
  });

  it('saves practice runs as unranked code results with typed-length speed', async () => {
    const app = createApp(deps);
    const me = await request(app).get('/api/me');
    const passage = deps.passages.getById('code-py-01')!;
    const res = await request(app)
      .post('/api/practice/results')
      .set('Cookie', cookieHeader(me.headers['set-cookie']))
      .send({
        passageId: passage.id,
        durationMs: 60_000,
        totalKeystrokes: 60,
        correctKeystrokes: 60,
        rules: 'CODE:python',
      });
    const typed = typedLength(passage.text, passage.text.length);
    expect(res.body.result.wpm).toBe(Math.round((typed / 5) * 100) / 100);
    const row = await prisma.raceResult.findFirstOrThrow({
      where: { guestId: me.body.identity.id },
    });
    expect(row).toMatchObject({ textKind: 'code', language: 'python', ranked: false });
  });

  it('ranks code results per language', async () => {
    const user = await createUser('coder');
    const add = (language: string, speed: number, mode = 'PRIVATE') =>
      prisma.race.create({
        data: {
          id: `lang-${language}-${speed}-${user.id}`,
          mode,
          passageId: 'code-py-01',
          racerCount: 2,
          startedAt: new Date(),
          endedAt: new Date(),
          results: {
            create: {
              userId: user.id,
              displayName: user.username,
              sushi: 'tamago',
              mode,
              slot: 0,
              finished: true,
              wpm: speed,
              accuracy: 99,
              progressChars: 10,
              ranked: false,
              textKind: 'code',
              language,
            },
          },
        },
      });
    await add('python', 33);
    await add('c', 21);
    await add('python', 90, 'PRACTICE'); // practice never counts on a board
    clearLeaderboardCache();
    const cookie = `sr_session=${await createSession(prisma, user.id)}`;
    const app = createApp(deps);
    const board = async (query: string) =>
      (await request(app).get(`/api/leaderboard${query}`).set('Cookie', cookie)).body;
    expect((await board('?language=python')).you).toMatchObject({ wpm: 33, races: 1 });
    expect((await board('?language=c')).you).toMatchObject({ wpm: 21 });
    expect((await board('?language=javascript')).you).toBeNull();
    expect((await board('')).you).toBeNull(); // the prose board takes ranked results only
    expect((await request(app).get('/api/leaderboard?language=x')).status).toBe(400);
  });
});
