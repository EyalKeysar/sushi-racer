import { useEffect, useState } from 'react';
import { THEME_TOKENS, type ThemeSpec, type ThemeToken } from '@sushi/shared';

const HEX = /^#[0-9a-fA-F]{6}$/;

function ColorRow({
  token,
  value,
  onChange,
}: {
  token: ThemeToken;
  value: string;
  onChange: (value: string) => void;
}) {
  // what is being typed; only a complete colour is passed on
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);

  return (
    <div className="flex items-center gap-2">
      <input
        type="color"
        aria-label={`${token} colour`}
        className="h-9 w-12 shrink-0 cursor-pointer rounded-sm border border-border bg-surface"
        value={value.toLowerCase()}
        onChange={(e) => onChange(e.target.value)}
      />
      <label className="flex flex-1 items-center justify-between gap-2 text-sm">
        <span>{token}</span>
        <input
          type="text"
          maxLength={7}
          spellCheck={false}
          aria-invalid={!HEX.test(text)}
          className={`w-24 rounded-sm border bg-bg px-2 py-1 font-mono text-sm ${
            HEX.test(text) ? 'border-border' : 'border-error'
          }`}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (HEX.test(e.target.value)) onChange(e.target.value);
          }}
          onBlur={() => setText(value)}
        />
      </label>
    </div>
  );
}

/** One colour per token, as a picker and as hex text. */
export function ColorEditor({
  colors,
  onChange,
}: {
  colors: ThemeSpec['colors'];
  onChange: (colors: ThemeSpec['colors']) => void;
}) {
  return (
    <fieldset className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
      <legend className="mb-2 font-display text-lg font-semibold">Colours</legend>
      {THEME_TOKENS.map((token) => (
        <ColorRow
          key={token}
          token={token}
          value={colors[token]}
          onChange={(value) => onChange({ ...colors, [token]: value })}
        />
      ))}
    </fieldset>
  );
}
