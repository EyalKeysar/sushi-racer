import { useRef, useState } from 'react';
import { useCommands } from '../../commands/useCommands';
import type { TypingRecording } from '../../lib/typingAnalysis';
import { Tabs } from '../ui/Tabs';
import { FingerReport } from '../xray/FingerReport';
import { KeyboardHeatmap } from './TypingReport';

type View = 'keys' | 'fingers';
const VIEWS: { value: View; label: string }[] = [
  { value: 'keys', label: 'Keys' },
  { value: 'fingers', label: 'Fingers' },
];

/** The keyboard heatmap, or the same game seen by finger. */
export function KeyReport({ text, recording }: { text: string; recording: TypingRecording }) {
  const [view, setView] = useState<View>('keys');
  const box = useRef<HTMLDivElement>(null);
  useCommands([
    {
      id: 'report',
      words: ['report'],
      summary: 'The typing report: by key or by finger',
      group: 'page',
      args: [{ name: 'view', kind: 'choice', optional: true, choices: () => VIEWS }],
      run: ({ view: chosen }) => {
        if (chosen === 'keys' || chosen === 'fingers') setView(chosen);
        box.current?.scrollIntoView?.({ block: 'center' });
      },
    },
  ]);
  return (
    <div ref={box} className="flex flex-col items-start gap-3">
      <Tabs label="Report view" options={VIEWS} value={view} onChange={setView} />
      <div className="w-full">
        {view === 'keys' ? (
          <KeyboardHeatmap text={text} recording={recording} />
        ) : (
          <FingerReport text={text} recording={recording} />
        )}
      </div>
    </div>
  );
}
