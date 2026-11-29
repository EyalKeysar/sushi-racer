import { CODE_LANGUAGES, type CodeLanguage } from '@sushi/shared';
import { LANGUAGE_LABELS } from '../../lib/rules';

export interface LanguageSelectProps {
  label: string;
  /** adds a first option for "no code" under this name */
  none?: string;
  value: CodeLanguage | null;
  onChange: (value: CodeLanguage | null) => void;
}

export function LanguageSelect({ label, none, value, onChange }: LanguageSelectProps) {
  return (
    <label className="flex items-center gap-2 text-sm font-medium">
      {label}
      <select
        value={value ?? ''}
        onChange={(e) => onChange(CODE_LANGUAGES.find((l) => l === e.target.value) ?? null)}
        className="h-9 rounded-md border border-border bg-surface px-2 text-sm"
      >
        {none !== undefined && <option value="">{none}</option>}
        {CODE_LANGUAGES.map((l) => (
          <option key={l} value={l}>
            {LANGUAGE_LABELS[l]}
          </option>
        ))}
      </select>
    </label>
  );
}
