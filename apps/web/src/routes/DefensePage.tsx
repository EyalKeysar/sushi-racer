import { useEffect, useRef, useState } from 'react';
import { TOWER_KINDS, type TowerKind } from '@sushi/shared';
import { action, numbered, quitCommand } from '../commands/page';
import { useCommands } from '../commands/useCommands';

import { DefensePlay } from '../components/defense/DefensePlay';
import { DefenseResult } from '../components/defense/DefenseResult';
import { LAYOUT_IDS, LAYOUTS, type LayoutId } from '../components/defense/maps';
import { GameBoard } from '../components/games/GameBoard';
import { SpectatorBanner } from '../components/layout/SpectatorBanner';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useDefense } from '../hooks/useDefense';
import { useRating } from '../hooks/useRating';
import { useSpectatorDevice } from '../hooks/useSpectatorDevice';
import { apiPost } from '../lib/api';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const LAYOUT_KEY = 'sr.defenseLayout';
const waves = (row: { score: number }) => String(row.score);

function storedLayout(): LayoutId {
  const stored = localStorage.getItem(LAYOUT_KEY);
  return LAYOUT_IDS.find((id) => id === stored) ?? 'zigzag';
}

const SPOTS = [1, 2, 3, 4, 5, 6].map((n) => `Spot ${n}`);

/** One game, from the first building phase to the result. */
function Game(props: {
  rating: number;
  layout: LayoutId;
  onAgain: () => void;
  onSaved: () => void;
}) {
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 32));
  const defense = useDefense({ seed, rating: props.rating });
  const { game, done, targets } = defense;
  const [saveFailed, setSaveFailed] = useState(false);
  const reported = useRef(false);
  const playedMs = defense.playedMs;
  const saved = useRef(props.onSaved);
  saved.current = props.onSaved;
  const building = !done && game.phase === 'BUILD';
  useCommands(
    building
      ? [
          action(['start'], 'Start the next wave (or type ready)', defense.ready),
          {
            id: 'build',
            words: ['build'],
            summary: 'Build or raise a tower on a spot',
            group: 'page',
            args: [
              {
                name: 'tower',
                kind: 'choice',
                choices: () => TOWER_KINDS.map((value) => ({ value })),
              },
              { name: 'spot', kind: 'choice', choices: () => numbered(SPOTS) },
            ],
            run: ({ tower, spot }) => {
              const said = defense.build(tower as TowerKind, Number(spot));
              return said.startsWith('You can') ? { error: said } : { message: said };
            },
          },
        ]
      : [],
  );

  // one result per game
  useEffect(() => {
    if (!done || reported.current) return;
    reported.current = true;
    apiPost('/api/games/results', {
      game: 'DEFENSE',
      score: game.cleared,
      durationMs: playedMs(),
      meta: { served: game.served, flawless: game.flawless },
    })
      .then(() => saved.current())
      .catch(() => setSaveFailed(true));
  }, [done, game, playedMs]);

  if (done) {
    return (
      <DefenseResult
        cleared={game.cleared}
        served={game.served}
        totalKeystrokes={targets.totalKeystrokes}
        correctKeystrokes={targets.correctKeystrokes}
        saveFailed={saveFailed}
        onAgain={props.onAgain}
      />
    );
  }
  return <DefensePlay defense={defense} layout={props.layout} />;
}

/** /defense – serve the customers before they walk off the belt. */
export function DefensePage() {
  useDocumentTitle('Belt Defense');
  const spectator = useSpectatorDevice();
  const rating = useRating();
  const [layout, setLayout] = useState(storedLayout);
  /** 0 before the first game; each new game gets its own number */
  const [run, setRun] = useState(0);
  const [saves, setSaves] = useState(0);
  useCommands([
    ...(run === 0 && !spectator && rating !== null
      ? [action(['start'], 'Open the shop', () => setRun(1))]
      : []),
    quitCommand,
  ]);

  return (
    <div className="flex flex-col gap-6">
      {spectator && <SpectatorBanner />}
      <div className="flex flex-wrap items-center gap-4">
        <h1 tabIndex={-1} className="mr-auto font-display text-[1.75rem] leading-9 font-semibold">
          Belt Defense
        </h1>
        <label className="flex items-center gap-2 text-sm font-medium">
          Layout
          <select
            className="h-10 rounded-md border border-border bg-surface px-2"
            value={layout}
            onChange={(e) => {
              localStorage.setItem(LAYOUT_KEY, e.target.value);
              setLayout(e.target.value as LayoutId);
            }}
          >
            {LAYOUT_IDS.map((id) => (
              <option key={id} value={id}>
                {LAYOUTS[id].name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {run === 0 ? (
        <Card className="flex flex-col items-start gap-3">
          <p>
            Customers walk along the belt, each asking for a word. Serve them by typing it before
            they get to the end. Between waves, spend your coins on towers.
          </p>
          <p className="text-muted">Everything works from the keyboard.</p>
          {!spectator && (
            <Button loading={rating === null} onClick={() => setRun(1)}>
              Open the shop
            </Button>
          )}
        </Card>
      ) : (
        <Game
          key={`game-${run}`}
          rating={rating ?? 40}
          layout={layout}
          onAgain={() => setRun((n) => n + 1)}
          onSaved={() => setSaves((n) => n + 1)}
        />
      )}

      <GameBoard key={`board-${saves}`} game="DEFENSE" scoreLabel="Waves" formatScore={waves} />
    </div>
  );
}
