import { useRef } from 'react';
import type { ThemeSpec } from '@sushi/shared';
import { readTheme, THEME_FILE_MAX_BYTES } from '../../themes/custom';
import { Button } from '../ui/Button';

function download(spec: ThemeSpec) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(spec, null, 2)], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  const slug = spec.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  link.download = `${slug || 'theme'}.theme.json`;
  link.click();
  URL.revokeObjectURL(url);
}

/** Export the theme to a file, or import one. */
export function FileButtons({
  spec,
  disabled,
  onImport,
}: {
  spec: ThemeSpec;
  /** the draft can't be exported as it is */
  disabled: boolean;
  onImport: (result: ThemeSpec | { error: string }) => void;
}) {
  const input = useRef<HTMLInputElement>(null);

  async function read(file: File) {
    if (file.size > THEME_FILE_MAX_BYTES) {
      onImport({ error: 'That file is too big for a theme.' });
      return;
    }
    try {
      onImport(readTheme(await file.text()));
    } catch {
      onImport({ error: 'That file could not be read.' });
    }
  }

  return (
    <>
      <Button variant="secondary" disabled={disabled} onClick={() => download(spec)}>
        Export
      </Button>
      <Button variant="secondary" onClick={() => input.current?.click()}>
        Import
      </Button>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        aria-label="Theme file"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          // the same file can be chosen again
          e.target.value = '';
          if (file) void read(file);
        }}
      />
    </>
  );
}
