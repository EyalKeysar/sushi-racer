import { usePrefs } from '../../context/PrefsContext';

function GlobeIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
    </svg>
  );
}

/** Chooses the world. A native select laid over an icon, so it takes little room in the header. */
export function WorldPicker() {
  const { world, setWorld, worlds } = usePrefs();
  return (
    <span className="relative inline-flex h-10 w-10 items-center justify-center rounded-md text-text focus-within:outline-3 focus-within:outline-focus hover:bg-surface-2">
      <GlobeIcon />
      <select
        aria-label="World"
        title="World"
        value={world}
        onChange={(e) => setWorld(e.target.value)}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        <option value="classic" className="bg-surface text-text">
          Classic
        </option>
        {worlds.map((w) => (
          <option key={w.id} value={w.id} className="bg-surface text-text">
            {w.name}
          </option>
        ))}
      </select>
    </span>
  );
}
