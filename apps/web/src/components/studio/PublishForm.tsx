import { useState, type FormEvent } from 'react';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { TextField } from '../ui/TextField';

export interface PublishDetails {
  title: string;
  author: string;
  year: number;
}

export interface PublishFormProps {
  count: number;
  /** passages that break a rule */
  invalid: number;
  busy: boolean;
  onShowInvalid: () => void;
  onPublish: (details: PublishDetails) => void;
}

/** Step 3: where the text is from, then publish. */
export function PublishForm({ count, invalid, busy, onShowInvalid, onPublish }: PublishFormProps) {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [year, setYear] = useState('');
  const asYear = Number(year);
  const yearOk =
    year.trim() !== '' && Number.isInteger(asYear) && asYear >= -3000 && asYear <= 2100;
  const ready = count > 0 && invalid === 0 && !!title.trim() && !!author.trim() && yearOk;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (ready) onPublish({ title: title.trim(), author: author.trim(), year: asYear });
  }

  return (
    <Card>
      <form onSubmit={submit} className="flex max-w-xl flex-col gap-3">
        <h2 className="font-display text-xl font-semibold">3. Publish</h2>
        <TextField
          label="Title"
          value={title}
          maxLength={100}
          onChange={(e) => setTitle(e.target.value)}
        />
        <TextField
          label="Author"
          value={author}
          maxLength={100}
          onChange={(e) => setAuthor(e.target.value)}
        />
        <TextField
          label="Year"
          type="number"
          min={-3000}
          max={2100}
          value={year}
          onChange={(e) => setYear(e.target.value)}
          className="w-32"
        />
        {invalid > 0 && (
          <p className="flex flex-wrap items-center gap-2 text-error">
            {invalid === 1 ? '1 passage needs' : `${invalid} passages need`} fixing.
            <Button variant="ghost" onClick={onShowInvalid}>
              Show
            </Button>
          </p>
        )}
        <Button type="submit" className="self-start" disabled={!ready} loading={busy}>
          Publish {count} {count === 1 ? 'passage' : 'passages'}
        </Button>
      </form>
    </Card>
  );
}
