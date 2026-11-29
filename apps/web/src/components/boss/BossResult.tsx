import { useEffect, useMemo, useRef } from 'react';
import type { BossState } from '@sushi/shared';
import { useEnterKey } from '../../hooks/useEnterKey';
import type { TypingEngine } from '../../hooks/useTypingEngine';
import { formatAcc, formatDuration } from '../../lib/format';
import { aggregateTyping } from '../../lib/typingAnalysis';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

const TH = 'px-3 py-2 text-left font-medium';
const TD = 'px-3 py-2';

export interface BossResultProps {
  boss: BossState;
  engine: TypingEngine;
  saveFailed: boolean;
  onAgain: () => void;
}

/** How the fight went, and how each weak key held up. */
export function BossResult({ boss, engine, saveFailed, onAgain }: BossResultProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  useEnterKey(onAgain);
  const typed = useMemo(
    () => aggregateTyping(engine.state.text, engine.recording),
    [engine.state.text, engine.recording],
  );
  const won = boss.status === 'WON';

  return (
    <Card className="flex flex-col items-start gap-4">
      <h2
        ref={heading}
        tabIndex={-1}
        className="font-display text-[1.75rem] leading-9 font-semibold"
      >
        {won ? `You beat ${boss.name.replace(/^The/, 'the')}!` : `${boss.name} wins this time.`}
      </h2>
      <p className="text-muted">Fight time: {formatDuration(boss.elapsedMs)}</p>
      {boss.items.length > 0 && (
        <table className="text-sm tabular-nums">
          <caption className="sr-only">Your weak keys in this fight</caption>
          <thead className="border-b border-border text-xs text-muted uppercase">
            <tr>
              {['Keys', 'Typed', 'Errors', 'Speed'].map((h) => (
                <th key={h} scope="col" className={TH}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {boss.items.map((item) => {
              const s = typed.find((t) => t.item === item);
              return (
                <tr key={item} className="border-b border-border last:border-0">
                  <th scope="row" className={`${TD} text-left font-mono text-base`}>
                    {item === ' ' ? 'space' : item}
                  </th>
                  <td className={TD}>{s?.attempts ?? 0}</td>
                  <td className={TD}>
                    {s && s.attempts > 0 ? formatAcc((s.errors / s.attempts) * 100) : '—'}
                  </td>
                  <td className={TD}>
                    {s && s.samples > 0 ? `${Math.round(s.totalMs / s.samples)} ms` : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {saveFailed && (
        <p role="alert" className="text-sm text-error">
          Couldn&apos;t save this fight.
        </p>
      )}
      <Button onClick={onAgain}>Fight again</Button>
    </Card>
  );
}
