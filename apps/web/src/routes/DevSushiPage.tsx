import { useState } from 'react';
import {
  PLATE_RIMS,
  SUSHI_KINDS,
  SUSHI_NAMES,
  type RaceStatus,
  type SushiKind,
} from '@sushi/shared';
import { Track } from '../components/race/Track';
import { CountdownOverlay } from '../components/race/CountdownOverlay';
import { useCountdown } from '../hooks/useCountdown';
import { makeRacer } from '../test/fixtures';
import { Sushi } from '../components/sushi/Sushi';
import { SushiPicker } from '../components/sushi/SushiPicker';
import { Card } from '../components/ui/Card';
import { TypingPanel } from '../components/race/TypingPanel';
import { useTypingEngine } from '../hooks/useTypingEngine';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

/** Dev-only gallery (/dev/sushi). Later tasks append component demos here. */
export function DevSushiPage() {
  useDocumentTitle('Sushi gallery');
  const [picked, setPicked] = useState<SushiKind>('salmon-nigiri');
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-4xl font-bold">Sushi gallery</h1>
      {(['', 'dark'] as const).map((mode) => (
        <div key={mode || 'light'} className={mode}>
          <Card className="grid grid-cols-2 gap-6 sm:grid-cols-4">
            {SUSHI_KINDS.map((kind) => (
              <figure key={kind} className="flex flex-col items-center gap-2">
                <Sushi kind={kind} size={128} />
                <Sushi kind={kind} size={56} />
                <figcaption className="text-sm text-muted">{SUSHI_NAMES[kind]}</figcaption>
              </figure>
            ))}
          </Card>
        </div>
      ))}
      <Card className="flex flex-wrap gap-4">
        {PLATE_RIMS.map((rim, i) => (
          <Sushi
            key={rim}
            kind={SUSHI_KINDS[i % SUSHI_KINDS.length] ?? 'inari'}
            rim={rim}
            size={56}
          />
        ))}
      </Card>
      <Card className="max-w-md">
        <SushiPicker value={picked} onChange={setPicked} />
        <p className="mt-2 text-sm text-muted">Picked: {SUSHI_NAMES[picked]}</p>
      </Card>
      <TrackDemo />
      <TypingDemo />
    </div>
  );
}

function TrackDemo() {
  const [p, setP] = useState([10, 45, 80]);
  const [status, setStatus] = useState<RaceStatus>('RACING');
  const [target, setTarget] = useState<number | null>(null);
  const msLeft = useCountdown(target);
  const racers = p.map((v, i) =>
    makeRacer({
      racerId: `r${i}`,
      slot: i,
      displayName: ['Wasabi482', 'sakura_kid', 'Kappa Chan'][i] ?? `r${i}`,
      sushi: SUSHI_KINDS[i * 2] ?? 'inari',
      isBot: i === 2,
      progressChars: v,
      wpm: 40 + i * 10,
      status: v >= 100 ? 'FINISHED' : 'RACING',
      place: v >= 100 ? 1 : null,
    }),
  );
  return (
    <Card className="flex flex-col gap-4">
      <h2 className="font-display text-xl font-semibold">Track demo</h2>
      <Track
        racers={racers}
        you="r0"
        status={status}
        passageLength={100}
        maxRacers={5}
        showEmptySlots
        overlay={target !== null && msLeft > -1 ? <CountdownOverlay msLeft={msLeft} /> : null}
      />
      <div className="flex flex-wrap items-center gap-4">
        {p.map((v, i) => (
          <input
            key={i}
            type="range"
            min={0}
            max={100}
            value={v}
            aria-label={`Lane ${i + 1} progress`}
            onChange={(e) =>
              setP((prev) => prev.map((x, k) => (k === i ? Number(e.target.value) : x)))
            }
          />
        ))}
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as RaceStatus)}
          aria-label="Status"
        >
          {['WAITING', 'COUNTDOWN', 'RACING', 'FINISHED'].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <button className="text-link underline" onClick={() => setTarget(Date.now() + 3000)}>
          Start countdown
        </button>
        <button className="text-link underline" onClick={() => setTarget(null)}>
          Hide countdown
        </button>
      </div>
    </Card>
  );
}

const DEMO_TEXT = 'Fresh salmon rides the belt to the counter.';

function TypingDemo() {
  const [perfGo] = useState(() => performance.now());
  const engine = useTypingEngine(DEMO_TEXT, { locked: false, perfGo });
  return (
    <Card>
      <h2 className="mb-4 font-display text-xl font-semibold">Typing demo</h2>
      <TypingPanel
        engine={engine}
        locked={false}
        elapsedMs={performance.now() - perfGo}
        finishedSlot={
          <div className="flex items-center gap-4">
            <p>Finished in {engine.finishedAtMs} ms.</p>
            <button className="text-link underline" onClick={() => engine.reset(DEMO_TEXT)}>
              Again
            </button>
          </div>
        }
      />
    </Card>
  );
}
