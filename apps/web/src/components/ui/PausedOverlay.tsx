/** Covers a paused game's typing card; place it inside a `relative` box. */
export function PausedOverlay() {
  return (
    <p
      role="status"
      className="absolute inset-0 flex items-center justify-center rounded-lg bg-surface/90 font-medium"
    >
      Paused
    </p>
  );
}
