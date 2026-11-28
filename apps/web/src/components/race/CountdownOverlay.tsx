/** DESIGN §4.3 / §6.6 – plate-shaped countdown over the track. msLeft <= 0 shows "Go!". */
export function CountdownOverlay({ msLeft }: { msLeft: number }) {
  const go = msLeft <= 0;
  const label = go ? 'Go!' : String(Math.ceil(msLeft / 1000));
  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
      <div
        key={label}
        className={`countdown-pop flex h-40 w-40 items-center justify-center rounded-full border-8 border-primary bg-surface shadow-raised ${
          go ? 'countdown-go' : ''
        }`}
      >
        <span
          className={`font-display text-[6rem] leading-none font-bold ${go ? 'text-[3.5rem] text-success' : ''}`}
        >
          {label}
        </span>
      </div>
      <div className="sr-only" aria-live="assertive" role="status">
        {go ? 'Go!' : `Race starts in ${label}`}
      </div>
    </div>
  );
}
