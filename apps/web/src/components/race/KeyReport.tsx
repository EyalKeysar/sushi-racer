import { useState } from 'react';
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
  return (
    <div className="flex flex-col items-start gap-3">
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
