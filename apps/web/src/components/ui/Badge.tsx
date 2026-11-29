export type BadgeVariant = 'bot' | 'host' | 'you' | 'dnf' | 'eaten';

const STYLES: Record<BadgeVariant, string> = {
  bot: 'bg-surface-2 text-muted',
  host: 'bg-[#F6C744] text-[#1F2A24]',
  you: 'bg-primary text-on-primary',
  dnf: 'bg-surface-2 text-muted',
  eaten: 'bg-error-bg text-error',
};

const LABELS: Record<BadgeVariant, string> = {
  bot: 'BOT',
  host: 'HOST',
  you: 'YOU',
  dnf: 'DNF',
  eaten: 'EATEN',
};

export function Badge({ variant }: { variant: BadgeVariant }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs leading-4 font-semibold uppercase ${STYLES[variant]}`}
    >
      {variant === 'host' && <CrownIcon />}
      {LABELS[variant]}
    </span>
  );
}

function CrownIcon() {
  return (
    <svg width="10" height="8" viewBox="0 0 10 8" aria-hidden="true">
      <path d="M0 8 L1 2 L3.5 4.5 L5 0 L6.5 4.5 L9 2 L10 8 Z" fill="currentColor" />
    </svg>
  );
}

const MEDALS: Record<number, string> = { 1: '#E6B422', 2: '#B8C0C8', 3: '#C47F45' };

/** DESIGN §6.5 place badge. */
export function PlaceBadge({ place, size = 22 }: { place: number; size?: number }) {
  const medal = MEDALS[place];
  return (
    <span
      className={`place-badge inline-flex items-center justify-center rounded-full font-display font-bold ${
        medal ? 'text-[#1F2A24]' : 'bg-surface-2 text-text'
      }`}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.55),
        backgroundColor: medal,
      }}
      aria-label={`Place ${place}`}
    >
      {place}
    </span>
  );
}
