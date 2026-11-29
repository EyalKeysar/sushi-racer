import { FOG_LEVELS, type FogLevel } from '@sushi/shared';
import { FOG_LABELS } from '../../lib/rules';

export type FogSelectProps =
  | {
      /** offer "Off" (table rules) */
      allowOff: true;
      value: FogLevel | null;
      onChange: (value: FogLevel | null) => void;
    }
  | { allowOff?: false; value: FogLevel; onChange: (value: FogLevel) => void };

export function FogSelect(props: FogSelectProps) {
  return (
    <label className="flex items-center gap-2 text-sm font-medium">
      Fog of Rice
      <select
        value={props.value ?? ''}
        onChange={(e) => {
          const level = FOG_LEVELS.find((l) => l === e.target.value);
          if (props.allowOff) props.onChange(level ?? null);
          else if (level) props.onChange(level);
        }}
        className="h-9 rounded-md border border-border bg-surface px-2 text-sm"
      >
        {props.allowOff && <option value="">Off</option>}
        {FOG_LEVELS.map((level) => (
          <option key={level} value={level}>
            {FOG_LABELS[level]}
          </option>
        ))}
      </select>
    </label>
  );
}
