import { useState } from 'react';
import { dailyRunSeed, encounterFor, localDay, reachable } from '@sushi/shared';
import { action, quitCommand } from '../../commands/page';
import type { Command } from '../../commands/types';
import { useCommands } from '../../commands/useCommands';
import { NODE_NAMES } from '../../components/run/nodeNames';
import { SpectatorBanner } from '../../components/layout/SpectatorBanner';
import { OutcomeCard } from '../../components/run/OutcomeCard';
import { RunStatus } from '../../components/run/RunStatus';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Dialog } from '../../components/ui/Dialog';
import { Spinner } from '../../components/ui/Spinner';
import { useRun, type Run } from '../../hooks/useRun';
import { useSpectatorDevice } from '../../hooks/useSpectatorDevice';
import { RunEncounter } from './RunEncounter';
import { RunEvent } from './RunEvent';
import { RunMap } from './RunMap';
import { RunShop } from './RunShop';
import { RunSummary } from './RunSummary';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const randomSeed = () => Math.floor(Math.random() * 2 ** 32);

/** The start screen: continue, or begin a new run. */
function Start({ game, onPlay }: { game: Run; onPlay: () => void }) {
  /** the seed waiting for "yes, drop my current run" */
  const [replacing, setReplacing] = useState<number | null>(null);
  const saved = game.run?.status === 'ACTIVE' ? game.run : null;
  const begin = (seed: number) => {
    game.start(seed);
    setReplacing(null);
    onPlay();
  };
  const ask = (seed: number) => (saved ? setReplacing(seed) : begin(seed));
  const seeds = { new: randomSeed, daily: () => dailyRunSeed(localDay(new Date())) };
  useCommands([
    {
      id: 'start',
      words: ['start'],
      summary: 'Continue your run, or begin a new or daily one',
      group: 'page',
      args: [
        {
          name: 'run',
          kind: 'choice',
          optional: true,
          choices: () => [
            ...(saved ? [{ value: 'continue', summary: 'Continue run' }] : []),
            { value: 'new', summary: 'New run' },
            { value: 'daily', summary: "Today's run" },
          ],
        },
      ],
      available: () => game.ready || 'The run is still loading.',
      confirm: ({ run }) =>
        saved && run !== undefined && run !== 'continue'
          ? 'Your current run is thrown away. Type y to confirm.'
          : null,
      run: ({ run }) => {
        if (run === 'new' || run === 'daily') begin(seeds[run]());
        else if (saved) onPlay();
        else begin(randomSeed());
      },
    },
    quitCommand,
  ]);

  return (
    <Card className="flex flex-col items-start gap-3">
      <p>
        Three acts of races, fog, sudden death, defense and bosses. Keep your sushi fresh to the
        end.
      </p>
      {saved && (
        <p className="text-muted">
          A run is waiting: act {saved.act}, floor {saved.floor}, freshness {saved.freshness}.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {saved && <Button onClick={onPlay}>Continue run</Button>}
        <Button
          variant={saved ? 'secondary' : 'primary'}
          disabled={!game.ready}
          onClick={() => ask(randomSeed())}
        >
          New run
        </Button>
        <Button
          variant="secondary"
          disabled={!game.ready}
          onClick={() => ask(dailyRunSeed(localDay(new Date())))}
        >
          Today&apos;s run
        </Button>
      </div>
      <Dialog open={replacing !== null} onClose={() => setReplacing(null)} title="Start over?">
        <p className="text-muted">Your current run is thrown away.</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setReplacing(null)}>
            Keep it
          </Button>
          <Button variant="danger" onClick={() => replacing !== null && begin(replacing)}>
            Start over
          </Button>
        </div>
      </Dialog>
    </Card>
  );
}

/** `node <n>` picks one of the open nodes on this floor, as the map's buttons do */
function mapCommands(game: Run, onBack: () => void): Command[] {
  const run = game.run!;
  const nodes = run.map[run.act - 1]?.[run.floor - 1] ?? [];
  const open = new Set(reachable(run));
  return [
    {
      id: 'node',
      words: ['node'],
      summary: 'Go to a node on this floor (1 is the leftmost)',
      group: 'page',
      args: [
        {
          name: 'node',
          kind: 'choice',
          choices: () =>
            nodes
              .map((kind, i) => ({ value: String(i + 1), summary: NODE_NAMES[kind], i }))
              .filter((c) => open.has(c.i)),
        },
      ],
      run: ({ node }) => void game.dispatch({ type: 'choose-node', node: Number(node) - 1 }),
    },
    action(['quit'], 'Save the run and leave', onBack),
    action(['abandon'], 'Give up this run', () => game.dispatch({ type: 'abandon' }), {
      confirm: () => 'Give up this run? Type y to confirm.',
    }),
  ];
}

/** The screen the run is at. */
function Playing({
  game,
  onBack,
  countdownMs,
}: {
  game: Run;
  onBack: () => void;
  countdownMs?: number;
}) {
  const { run, outcome, dispatch } = game;
  const [giveUp, setGiveUp] = useState(false);
  useCommands(
    run?.status === 'ACTIVE' && run.phase === 'MAP' && !outcome ? mapCommands(game, onBack) : [],
  );
  if (!run) return null;
  if (outcome) return <OutcomeCard outcome={outcome} onContinue={game.dismissOutcome} />;
  if (run.status !== 'ACTIVE') {
    return <RunSummary run={run} onRetry={() => game.start(run.seed)} onBack={onBack} />;
  }
  const encounter = encounterFor(run);
  if (encounter) {
    return (
      <RunEncounter
        // a new one for every node, and for every try at a boss
        key={run.path.length}
        encounter={encounter}
        onDone={game.finishEncounter}
        countdownMs={countdownMs}
      />
    );
  }
  return (
    <>
      <RunStatus run={run} />
      {run.phase === 'MAP' && (
        <>
          <RunMap run={run} onChoose={(node) => dispatch({ type: 'choose-node', node })} />
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={onBack}>
              Save and leave
            </Button>
            <Button variant="ghost" onClick={() => setGiveUp(true)}>
              Give up
            </Button>
          </div>
        </>
      )}
      {run.phase === 'SHOP' && <RunShop run={run} dispatch={dispatch} />}
      {(run.phase === 'REWARD' || run.phase === 'TEA' || run.phase === 'MYSTERY') && (
        <RunEvent run={run} dispatch={dispatch} />
      )}
      <Dialog open={giveUp} onClose={() => setGiveUp(false)} title="Give up this run?">
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setGiveUp(false)}>
            Keep going
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setGiveUp(false);
              dispatch({ type: 'abandon' });
            }}
          >
            Give up
          </Button>
        </div>
      </Dialog>
    </>
  );
}

/** /run – Sushi Run, a campaign of encounters. */
export function RunPage({ countdownMs }: { countdownMs?: number }) {
  useDocumentTitle('Sushi Run');
  const spectator = useSpectatorDevice();
  const game = useRun();
  const [playing, setPlaying] = useState(false);
  // a run that ended as it was loaded shows its summary straight away
  const over = !!game.run && game.run.status !== 'ACTIVE';

  return (
    <div className="flex flex-col gap-6">
      {spectator && <SpectatorBanner />}
      <h1 tabIndex={-1} className="font-display text-[1.75rem] leading-9 font-semibold">
        Sushi Run
      </h1>
      {game.forfeited && (
        <p role="status" className="rounded-md bg-warning-bg px-4 py-2">
          You left in the middle of an encounter, so it counts as lost.
        </p>
      )}
      {game.saveFailed && (
        <p role="alert" className="text-sm text-error">
          Couldn&apos;t save your run. It will be saved again at your next move.
        </p>
      )}
      {game.loading ? (
        <Card className="flex items-center gap-3 text-muted">
          <Spinner /> Looking for your run…
        </Card>
      ) : game.loadError ? (
        <Card role="alert" className="flex flex-wrap items-center gap-4">
          <p>{game.loadError}</p>
          <Button onClick={game.reload}>Try again</Button>
        </Card>
      ) : spectator ? null : playing || over ? (
        <Playing
          game={game}
          countdownMs={countdownMs}
          onBack={() => {
            setPlaying(false);
            if (over) game.reload();
          }}
        />
      ) : (
        <Start game={game} onPlay={() => setPlaying(true)} />
      )}
    </div>
  );
}
