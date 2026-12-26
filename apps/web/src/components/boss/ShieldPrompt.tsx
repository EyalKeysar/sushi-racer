import { useEffect, useRef, useState } from 'react';
import { Card } from '../ui/Card';

export interface ShieldPromptProps {
  word: string;
  /** leave out for a word with no deadline */
  msLeft?: number;
  totalMs: number;
  label?: string;
  /** the word was typed exactly */
  onBlock: () => void;
}

/** An incoming attack: type the word before the bar runs out. Takes the focus when it appears. */
export function ShieldPrompt({
  word,
  msLeft,
  totalMs,
  onBlock,
  label = 'Block the attack! Type:',
}: ShieldPromptProps) {
  const [value, setValue] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);
  const share = totalMs > 0 ? Math.max(0, Math.min(1, (msLeft ?? 0) / totalMs)) : 0;
  const wrong = !word.startsWith(value);

  return (
    <Card className="flex flex-col items-center gap-3 border-2 border-error">
      <p className="font-medium">{label}</p>
      <p className="font-mono text-3xl font-semibold" data-testid="shield-word">
        {word}
      </p>
      <input
        ref={input}
        aria-label="Shield word"
        aria-invalid={wrong}
        className={`w-64 max-w-full rounded-md border-2 bg-bg px-3 py-2 text-center font-mono text-xl ${
          wrong ? 'border-error' : 'border-border'
        }`}
        value={value}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        onChange={(e) => {
          // the word has no spaces, so one typed or pasted here is ignored
          const next = e.target.value.replace(/\s/g, '');
          if (next === value) return;
          setValue(next);
          if (next === word) onBlock();
        }}
      />
      {msLeft !== undefined && (
        <>
          <div className="h-2 w-64 max-w-full overflow-hidden rounded-full bg-surface-2">
            <div className="h-full bg-error" style={{ width: `${share * 100}%` }} />
          </div>
          <p className="font-mono text-sm tabular-nums">{(msLeft / 1000).toFixed(1)} s</p>
        </>
      )}
    </Card>
  );
}
