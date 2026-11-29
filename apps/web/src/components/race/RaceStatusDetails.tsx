import { progressPct, type RacerDTO } from '@sushi/shared';

/** DESIGN §9 – a screen-reader friendly progress summary below the track. */
export function RaceStatusDetails({
  racers,
  passageLength,
}: {
  racers: RacerDTO[];
  passageLength: number;
}) {
  return (
    <details className="text-sm text-muted">
      <summary className="cursor-pointer select-none">Race status</summary>
      <ul className="mt-2 flex flex-col gap-1">
        {racers.map((r) => (
          <li key={r.racerId}>
            {r.displayName}
            {r.isBot ? ' (bot)' : ''}: {Math.floor(progressPct(r.progressChars, passageLength))}%
            {r.place !== null ? `, finished ${r.place}` : ''}
            {r.eliminated ? ', eaten' : ''}
          </li>
        ))}
      </ul>
    </details>
  );
}
