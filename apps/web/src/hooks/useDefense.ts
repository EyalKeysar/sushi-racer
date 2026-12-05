import { useCallback, useEffect, useRef, useState } from 'react';
import {
  buildTower,
  createDefense,
  serveWord,
  startWave,
  stepDefense,
  TOWER_KINDS,
  type DefenseSpot,
  type DefenseState,
  type TargetAction,
  type TargetState,
  type TowerKind,
} from '@sushi/shared';
import { useReducedMotion } from './useMediaQuery';
import { usePauseSignal } from './usePauseSignal';
import { useTargetTyping } from './useTargetTyping';

const TICK_MS = 50;
/** with reduced motion the picture changes four times a second */
const CALM_TICK_MS = 250;
const COMMANDS = [...TOWER_KINDS, 'ready'];

export interface DefenseOptions {
  seed: number;
  rating: number;
  firstWave?: number;
  extraHearts?: number;
  /** stop after clearing this many waves (default: play until the hearts run out) */
  waves?: number;
}

/** what can be typed at now: the commands between waves, the customers during one */
function wanted(game: DefenseState): Array<{ id: string; word: string }> {
  if (game.phase === 'BUILD') return COMMANDS.map((word) => ({ id: word, word }));
  return game.customers.map(({ id, word }) => ({ id, word }));
}

/** what happened between two states, for screen readers */
function news(before: DefenseState, after: DefenseState): string | null {
  if (after.phase === 'OVER' && before.phase !== 'OVER') return 'No hearts left. Game over.';
  if (before.phase === 'BUILD' && after.phase === 'WAVE') return `Wave ${after.wave} started.`;
  if (after.cleared > before.cleared) return `Wave ${after.cleared} cleared.`;
  if (after.hearts < before.hearts) return `A customer left. ${after.hearts} hearts left.`;
  return null;
}

/** One game of Belt Defense: time, typing and building. Remount to start another. */
export function useDefense(options: DefenseOptions) {
  const [first] = useState(() => createDefense(options.seed, options.rating, options));
  const [game, setGame] = useState(first);
  const gameRef = useRef(first);
  const [paused, setPaused] = useState(false);
  const [armed, setArmedState] = useState<TowerKind | null>(null);
  // also read between renders: one input event can name a tower and a spot
  const armedRef = useRef<TowerKind | null>(null);
  const setArmed = useCallback((tower: TowerKind | null) => {
    armedRef.current = tower;
    setArmedState(tower);
  }, []);
  const [announcement, setAnnouncement] = useState('');
  const playedMs = useRef(0);
  const reduced = useReducedMotion();
  const lastWave = options.waves ? (options.firstWave ?? 1) + options.waves - 1 : Infinity;
  const done = game.phase === 'OVER' || game.cleared >= lastWave;

  const onTyped = useRef<(next: TargetState, action: TargetAction) => void>(() => {});
  const typing = useTargetTyping({
    locked: paused || done,
    onChange: (next, action) => onTyped.current(next, action),
  });
  const { dispatch, current } = typing;

  /** brings the targets in line with the game */
  const sync = useCallback(() => {
    const list = wanted(gameRef.current);
    const words = new Map(list.map((t) => [t.id, t.word]));
    for (const t of current().targets) {
      if (words.get(t.id) !== t.word) dispatch({ type: 'remove', id: t.id });
    }
    for (const target of list) dispatch({ type: 'add', target });
  }, [current, dispatch]);

  const change = useCallback(
    (move: (s: DefenseState) => DefenseState) => {
      const before = gameRef.current;
      const after = move(before);
      if (after === before) return;
      gameRef.current = after;
      setGame(after);
      const said = news(before, after);
      if (said) setAnnouncement(said);
      if (after.phase !== before.phase) setArmed(null);
      sync();
    },
    [sync, setArmed],
  );

  useEffect(sync, [sync]);

  onTyped.current = (next, action) => {
    const id = next.completedId;
    if (action.type !== 'insert' || id === null) return;
    if (gameRef.current.phase === 'WAVE') change((s) => serveWord(s, id));
    else if (id === 'ready') ready();
    else {
      setArmed(id as TowerKind);
      sync(); // the word can be typed again
    }
  };

  /** builds (or raises) a tower on spot 1–6 between waves; says how it went */
  const build = useCallback(
    (tower: TowerKind, spotNumber: number): string => {
      const spot = (spotNumber - 1) as DefenseSpot;
      const before = gameRef.current;
      change((s) => buildTower(s, tower, spot));
      const said =
        gameRef.current === before
          ? `You can't build ${tower} on spot ${spotNumber}.`
          : `${tower} built on spot ${spotNumber}.`;
      setAnnouncement(said);
      if (gameRef.current !== before) setArmed(null);
      return said;
    },
    [change, setArmed],
  );

  const ready = useCallback(() => change(startWave), [change]);

  const type = useCallback(
    (char: string) => {
      if (paused) return;
      // between waves the numbers place the armed tower
      if (gameRef.current.phase === 'BUILD' && /^[1-6]$/.test(char)) {
        const armed = armedRef.current;
        if (armed) build(armed, Number(char));
        return;
      }
      dispatch({ type: 'insert', char });
    },
    [paused, build, dispatch],
  );

  const escape = useCallback(() => {
    if (gameRef.current.phase === 'WAVE') {
      setPaused((p) => !p);
      return;
    }
    setArmed(null);
    dispatch({ type: 'release' });
  }, [dispatch, setArmed]);

  const release = useCallback(() => dispatch({ type: 'release' }), [dispatch]);

  // the customers move by the time that really passed
  const running = game.phase === 'WAVE' && !paused && !done;
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    const t = setInterval(
      () => {
        const now = performance.now();
        const dt = now - last;
        last = now;
        playedMs.current += dt;
        change((s) => stepDefense(s, dt));
      },
      reduced ? CALM_TICK_MS : TICK_MS,
    );
    return () => clearInterval(t);
  }, [running, reduced, change]);

  // a hidden tab or the command line pauses a wave; it waits for you to resume
  const pause = usePauseSignal();
  useEffect(() => {
    if (pause && gameRef.current.phase === 'WAVE') setPaused(true);
  }, [pause]);

  return {
    game,
    done,
    paused,
    armed,
    announcement,
    targets: typing.state,
    playedMs: () => Math.round(playedMs.current),
    type,
    build,
    ready,
    escape,
    release,
    resume: () => setPaused(false),
  };
}

export type Defense = ReturnType<typeof useDefense>;
