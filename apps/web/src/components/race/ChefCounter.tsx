/** DESIGN §6.1 – wooden counter spanning all lanes, with a noren curtain on top. */
export function ChefCounter() {
  return (
    <div
      aria-hidden="true"
      className="relative h-full min-h-[56px] overflow-hidden rounded-r-lg border-l-4 border-wood-dark bg-wood"
    >
      {[0.3, 0.55, 0.8].map((y) => (
        <div
          key={y}
          className="absolute inset-x-0 h-px bg-wood-dark opacity-40"
          style={{ top: `${y * 100}%` }}
        />
      ))}
      <div className="absolute inset-x-0 top-0 h-1 bg-wood-dark" />
      <div className="absolute top-1 left-1/2 flex -translate-x-1/2 gap-[2px]">
        {[0, 1, 2].map((i) => (
          <div key={i} className="noren-flap relative h-[18px] w-[20px] rounded-b-sm bg-noren">
            {i === 1 && (
              <div className="absolute top-[5px] left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-white" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
