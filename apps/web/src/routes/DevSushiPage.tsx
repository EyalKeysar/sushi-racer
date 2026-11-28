import { useState } from 'react';
import { PLATE_RIMS, SUSHI_KINDS, SUSHI_NAMES, type SushiKind } from '@sushi/shared';
import { Sushi } from '../components/sushi/Sushi';
import { SushiPicker } from '../components/sushi/SushiPicker';
import { Card } from '../components/ui/Card';
import { TypingPanel } from '../components/race/TypingPanel';
import { useTypingEngine } from '../hooks/useTypingEngine';

/** Dev-only gallery (/dev/sushi). Later tasks append component demos here. */
export function DevSushiPage() {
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
      <TypingDemo />
    </div>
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
