import { useId } from 'react';
import type { RaceRules } from '@sushi/shared';
import { FogSelect } from './FogSelect';
import { LanguageSelect } from '../ui/LanguageSelect';

export interface TableRulesProps {
  rules: RaceRules;
  onChange: (rules: RaceRules) => void;
}

/** The host's choice of how this table plays. */
export function TableRules({ rules, onChange }: TableRulesProps) {
  const hint = useId();
  return (
    <fieldset className="w-full rounded-md border border-border p-3">
      <legend className="px-1 text-sm font-semibold">Table rules</legend>
      <div className="flex flex-col gap-1">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            className="h-4 w-4 accent-primary"
            checked={rules.suddenDeath}
            aria-describedby={hint}
            onChange={(e) => onChange({ ...rules, suddenDeath: e.target.checked })}
          />
          Sudden Death
        </label>
        <p id={hint} className="pl-6 text-sm text-muted">
          One wrong key and you&apos;re out.
        </p>
        <FogSelect allowOff value={rules.fog} onChange={(fog) => onChange({ ...rules, fog })} />
        <LanguageSelect
          label="Code Kitchen"
          none="Off"
          value={rules.language}
          onChange={(language) => onChange({ ...rules, language })}
        />
      </div>
    </fieldset>
  );
}
