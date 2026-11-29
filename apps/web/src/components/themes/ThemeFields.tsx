import { BELT_STYLES, PARTICLES, SCENERY, THEME_NAME_MAX, type ThemeSpec } from '@sushi/shared';

const SELECT = 'h-10 rounded-md border border-border bg-surface px-2 text-sm';
const FIELD = 'flex flex-col gap-1 text-sm font-medium';

const OPTIONS = [
  { key: 'belt', label: 'Belt', values: BELT_STYLES },
  { key: 'scenery', label: 'Scenery', values: SCENERY },
  { key: 'particles', label: 'Particles', values: PARTICLES },
] as const;

export interface ThemeFieldsProps {
  draft: ThemeSpec;
  onChange: (draft: ThemeSpec) => void;
  /** what a new theme can start from */
  bases: readonly ThemeSpec[];
  onStartFrom: (base: ThemeSpec) => void;
}

/** Everything about a theme except its colours. */
export function ThemeFields({ draft, onChange, bases, onStartFrom }: ThemeFieldsProps) {
  return (
    <div className="flex flex-wrap items-end gap-4">
      <label className={FIELD}>
        Start from
        <select
          className={SELECT}
          value=""
          onChange={(e) => {
            const base = bases.find((b) => b.id === e.target.value);
            if (base) onStartFrom(base);
          }}
        >
          <option value="">Choose a look…</option>
          {bases.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </label>
      <label className={FIELD}>
        Name
        <input
          type="text"
          className={SELECT}
          maxLength={THEME_NAME_MAX}
          value={draft.name}
          onChange={(e) => onChange({ ...draft, name: e.target.value })}
        />
      </label>
      {OPTIONS.map(({ key, label, values }) => (
        <label key={key} className={FIELD}>
          {label}
          <select
            className={SELECT}
            value={draft[key]}
            // the options are exactly the allowed values
            onChange={(e) => onChange({ ...draft, [key]: e.target.value } as ThemeSpec)}
          >
            {values.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}
