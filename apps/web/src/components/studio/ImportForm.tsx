import { useState, type ChangeEvent, type FormEvent } from 'react';
import { STUDIO_MAX_TEXT_CHARS } from '@sushi/shared';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

const TOO_LARGE = 'That is too large: 5 MB at most.';

export interface ImportFormProps {
  busy: boolean;
  onPreview: (text: string) => void;
}

/** Step 1: paste text, or choose a text file. */
/** ids the passage studio's commands reach for */
export const STUDIO_TEXT_ID = 'studio-text';
export const STUDIO_FILE_ID = 'studio-file';

export function ImportForm({ busy, onPreview }: ImportFormProps) {
  const [pasted, setPasted] = useState('');
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  // a loaded file stays out of the textarea: millions of characters would make it crawl
  const text = file?.text ?? pasted;

  async function choose(e: ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const chosen = input.files?.[0];
    input.value = ''; // so the same file can be chosen again
    if (!chosen) return;
    setError(null);
    if (chosen.size > STUDIO_MAX_TEXT_CHARS) {
      setFile(null);
      setError(TOO_LARGE);
      return;
    }
    try {
      setFile({ name: chosen.name, text: await chosen.text() });
    } catch {
      setError('Could not read that file.');
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (text.length > STUDIO_MAX_TEXT_CHARS) setError(TOO_LARGE);
    else if (text.trim()) onPreview(text);
  }

  return (
    <Card>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <h2 className="font-display text-xl font-semibold">1. Bring your text</h2>
        <p className="text-sm font-medium">Only import text you have the right to use.</p>
        {file ? (
          <p className="flex flex-wrap items-center gap-3">
            <span>
              Loaded {file.name} ({file.text.length.toLocaleString('en-US')} characters)
            </span>
            <Button variant="ghost" onClick={() => setFile(null)}>
              Remove file
            </Button>
          </p>
        ) : (
          <label className="flex flex-col gap-1 text-sm font-medium">
            Text
            <textarea
              id={STUDIO_TEXT_ID}
              rows={8}
              value={pasted}
              onChange={(e) => {
                setPasted(e.target.value);
                setError(null);
              }}
              className="rounded-md border border-border bg-surface p-3 font-mono text-sm"
            />
          </label>
        )}
        <label className="flex flex-col gap-1 text-sm font-medium">
          Choose a .txt file
          <input
            id={STUDIO_FILE_ID}
            type="file"
            accept=".txt,text/plain"
            onChange={(e) => void choose(e)}
            className="text-sm"
          />
        </label>
        {error && (
          <p role="alert" className="text-error">
            {error}
          </p>
        )}
        <Button type="submit" className="self-start" loading={busy} disabled={!text.trim()}>
          Preview passages
        </Button>
      </form>
    </Card>
  );
}
