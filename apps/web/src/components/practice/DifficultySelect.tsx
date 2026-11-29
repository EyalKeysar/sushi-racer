import { DIFFICULTY_LEVELS } from '@sushi/shared';

export interface DifficultySelectProps {
  /** null = any */
  value: number | null;
  onChange: (value: number | null) => void;
}

export function DifficultySelect({ value, onChange }: DifficultySelectProps) {
  return (
    <label className="flex items-center gap-2 text-sm font-medium">
      Difficulty
      <select
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
        className="h-9 rounded-md border border-border bg-surface px-2 text-sm"
      >
        <option value="">Any</option>
        {DIFFICULTY_LEVELS.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
}
