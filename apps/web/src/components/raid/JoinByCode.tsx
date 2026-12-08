import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { normalizeRoomCode, ROOM_CODE_LENGTH } from '@sushi/shared';
import { Button } from '../ui/Button';

/** Type a friend's code to join their table. */
export function JoinByCode({ basePath, label }: { basePath: string; label: string }) {
  const [code, setCode] = useState('');
  const navigate = useNavigate();
  const ready = code.length === ROOM_CODE_LENGTH;

  function join(e: FormEvent) {
    e.preventDefault();
    if (ready) void navigate(`${basePath}/${code}`);
  }

  return (
    <form onSubmit={join} className="flex flex-wrap items-end gap-2">
      <label className="flex flex-col gap-1 text-sm font-medium">
        {label}
        <input
          value={code}
          onChange={(e) => setCode(normalizeRoomCode(e.target.value))}
          placeholder="ABC234"
          autoComplete="off"
          spellCheck={false}
          className="h-10 w-36 rounded-md border border-border bg-surface px-3 font-mono tracking-widest uppercase"
        />
      </label>
      <Button type="submit" variant="secondary" disabled={!ready}>
        Join
      </Button>
    </form>
  );
}
