import { useCallback, useState } from 'react';
import { FINGER_NAMES, fingersFor } from '@sushi/shared';
import { keyFor } from '../../lib/typingAnalysis';
import { Card } from '../ui/Card';
import { FINGER_NOTE } from './FingerReport';
import { Hands } from './Hands';

const KEY = 'sr.fingerGuide';

/** Whether the finger guide is on, remembered in this browser. */
export function useFingerGuide() {
  const [on, setOn] = useState(() => localStorage.getItem(KEY) === '1');
  const set = useCallback((next: boolean) => {
    localStorage.setItem(KEY, next ? '1' : '0');
    setOn(next);
  }, []);
  return [on, set] as const;
}

export function FingerGuideToggle({
  on,
  onChange,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm font-medium">
      <input
        type="checkbox"
        className="h-4 w-4 accent-primary"
        checked={on}
        onChange={(e) => onChange(e.target.checked)}
      />
      Finger guide
    </label>
  );
}

/** Lights up the finger (and for shifted characters the opposite pinky) for the next key. */
export function FingerGuide({ next }: { next: string | undefined }) {
  const fingers = next === undefined ? [] : fingersFor(next, keyFor);
  return (
    <Card className="flex flex-col items-center gap-2">
      <Hands active={fingers} />
      <p className="text-sm font-medium">
        {fingers.length ? fingers.map((f) => FINGER_NAMES[f]).join(' + ') : '—'}
      </p>
      <p className="text-xs text-muted">{FINGER_NOTE}</p>
    </Card>
  );
}
