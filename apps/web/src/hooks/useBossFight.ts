import { useCallback, useEffect, useRef, useState } from 'react';
import {
  blockAttack,
  bossWords,
  createBoss,
  hitBoss,
  PRACTICE_COUNTDOWN_MS,
  TEXT_REFILL_BELOW,
  tickBoss,
  weaknesses,
  WORDS,
  type BossState,
  type ProfileDTO,
} from '@sushi/shared';
import { useIdentity } from '../context/IdentityContext';
import { apiGet, apiPost } from '../lib/api';
import { keyStore } from '../lib/keyStore';
import { useSaveHistory } from './useSaveHistory';
import { useTypingEngine } from './useTypingEngine';

export type BossStage = 'loading' | 'ready' | 'countdown' | 'fight' | 'paused' | 'over';

const TICK_MS = 100;
const CHUNK_CHARS = 300;
const TARGETS = 3;
const DEFAULT_RATING = 40;

/** What the boss is made from: your weak keys and your speed. */
interface Scouting {
  items: string[];
  rating: number;
  seed?: number;
  hpMult?: number;
  shieldMult?: number;
}

/** A fight set up by someone else (the Sushi Run): it posts no result of its own. */
export interface BossSetup extends Omit<Scouting, 'items'> {
  /** null: your own weak keys */
  items: string[] | null;
}

/** the weak keys a word can actually contain, worst first */
const targets = (items: string[]) =>
  items.filter((item) => WORDS.some((w) => w.includes(item))).slice(0, TARGETS);

const newBoss = (scouting: Scouting) =>
  createBoss({ ...scouting, seed: scouting.seed ?? Math.floor(Math.random() * 2 ** 32) });

/** One boss fight after another: scouting, countdown, the fight and the result. */
/** `setup` must stay the same object for the life of the component. */
export function useBossFight(countdownMs = PRACTICE_COUNTDOWN_MS, setup?: BossSetup) {
  const { identity } = useIdentity();
  const who = identity?.id;
  const username = identity?.kind === 'user' ? identity.displayName : null;
  const [scouting, setScouting] = useState<Scouting | null>(null);
  const [stage, setStage] = useState<BossStage>('loading');
  const [boss, setBoss] = useState<BossState | null>(null);
  const [goAt, setGoAt] = useState<number | null>(null);
  const [perfGo, setPerfGo] = useState<number | null>(null);
  const [posted, setPosted] = useState<'no' | 'yes' | 'failed'>('no');
  const [fight, setFight] = useState(0);
  const bossRef = useRef<BossState | null>(null);
  const engine = useTypingEngine('', {
    locked: stage !== 'fight' || !!boss?.attack,
    perfGo,
  });
  const { reset, append, progressChars } = engine;
  const { text, committed } = engine.state;

  /** every change to the boss goes through here, so no update works on a stale state */
  const change = useCallback((next: (s: BossState) => BossState) => {
    const before = bossRef.current;
    if (!before) return;
    const after = next(before);
    if (after === before) return;
    bossRef.current = after;
    setBoss(after);
    if (after.status !== 'FIGHT') setStage('over');
  }, []);

  const meet = useCallback((from: Scouting) => {
    bossRef.current = newBoss(from);
    setBoss(bossRef.current);
    setStage('ready');
  }, []);

  useEffect(() => {
    if (!who) return;
    let stale = false;
    const history = keyStore.load().catch(() => []);
    const speed =
      username && !setup
        ? apiGet<{ profile: ProfileDTO }>(`/api/users/${username}`)
            .then(({ profile }) => profile.avgWpmAll)
            .catch(() => null)
        : Promise.resolve(null);
    void Promise.all([history, speed]).then(([items, avg]) => {
      if (stale) return;
      const weak = targets(weaknesses(items).map((w) => w.item));
      const found: Scouting = setup
        ? { ...setup, items: setup.items ?? weak }
        : { items: weak, rating: avg ?? DEFAULT_RATING };
      setScouting(found);
      meet(found);
    });
    return () => {
      stale = true;
    };
    // by id: changing your sushi must not restart a fight
  }, [who, username, setup, meet]);

  /** how much of the text has already hit the boss */
  const struck = useRef(0);

  const start = useCallback(() => {
    const ready = bossRef.current;
    if (!ready) return;
    const { state, chunk } = bossWords(ready, WORDS, CHUNK_CHARS);
    bossRef.current = state;
    setBoss(state);
    reset(chunk);
    struck.current = 0;
    setFight((n) => n + 1);
    setPosted('no');
    setPerfGo(null);
    setGoAt(Date.now() + countdownMs);
    setStage('countdown');
  }, [countdownMs, reset]);

  const again = useCallback(() => {
    if (!scouting) return;
    meet(scouting);
    start();
  }, [scouting, meet, start]);

  // each finished word hits
  useEffect(() => {
    if (committed <= struck.current) return;
    const words = text.slice(struck.current, committed).split(' ').filter(Boolean);
    struck.current = committed;
    change((s) => words.reduce(hitBoss, s));
  }, [committed, text, change]);

  // keep text ahead of the typist
  const remaining = text.length - progressChars;
  useEffect(() => {
    if (stage !== 'countdown' && stage !== 'fight') return;
    if (remaining >= TEXT_REFILL_BELOW || !bossRef.current) return;
    const { state, chunk } = bossWords(bossRef.current, WORDS, CHUNK_CHARS);
    bossRef.current = state;
    setBoss(state);
    append(chunk);
  }, [stage, remaining, append]);

  // countdown → fight; the clock carries on from where a pause left it
  useEffect(() => {
    if (stage !== 'countdown' || goAt === null) return;
    const t = setTimeout(
      () => {
        setPerfGo(performance.now() - (bossRef.current?.elapsedMs ?? 0));
        setStage('fight');
      },
      Math.max(0, goAt - Date.now()),
    );
    return () => clearTimeout(t);
  }, [stage, goAt]);

  // the boss moves by the time that really passed
  useEffect(() => {
    if (stage !== 'fight') return;
    let last = performance.now();
    const t = setInterval(() => {
      const now = performance.now();
      const dt = now - last;
      last = now;
      change((s) => tickBoss(s, dt));
    }, TICK_MS);
    return () => clearInterval(t);
  }, [stage, change]);

  // a hidden tab pauses; coming back counts down again
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        setStage((s) => (s === 'fight' || s === 'countdown' ? 'paused' : s));
      } else if (stage === 'paused') {
        setGoAt(Date.now() + countdownMs);
        setStage('countdown');
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [stage, countdownMs]);

  const block = useCallback(
    (attackId: number) => change((s) => blockAttack(s, attackId)),
    [change],
  );

  // one result per fight
  const reported = useRef(0);
  useEffect(() => {
    const s = bossRef.current;
    if (setup || stage !== 'over' || !s || reported.current === fight) return;
    reported.current = fight;
    apiPost('/api/games/results', {
      game: 'BOSS',
      score: s.status === 'WON' ? 1 : 0,
      durationMs: Math.round(s.elapsedMs),
      meta: { hearts: s.hearts, items: s.items },
    })
      .then(() => setPosted('yes'))
      .catch(() => setPosted('failed'));
  }, [setup, stage, fight]);

  useSaveHistory(engine, stage === 'over', fight);

  return { stage, boss, goAt, posted, engine, start, again, block };
}
