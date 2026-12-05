import { useEffect, useRef, useState } from 'react';
import { useCommands } from '../../commands/useCommands';
import { copyText } from '../../lib/clipboard';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

function CopyButton({ label, copy }: { label: string; copy: () => Promise<boolean> }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <Button variant="secondary" onClick={async () => setCopied(await copy())}>
      {copied ? 'Copied!' : label}
    </Button>
  );
}

/** DESIGN §4.7 – shareable link and code. */
export function InvitePanel({ code, basePath = '/r' }: { code: string; basePath?: string }) {
  const link = `${window.location.origin}${basePath}/${code}`;
  const linkRef = useRef<HTMLInputElement>(null);
  useCommands([
    {
      id: 'copy',
      words: ['copy'],
      summary: 'Copy the invitation link or code',
      group: 'page',
      args: [
        {
          name: 'what',
          kind: 'choice',
          choices: () => [{ value: 'link' }, { value: 'code' }],
        },
      ],
      run: async ({ what }) => {
        const text = what === 'code' ? code : link;
        return (await copyText(text))
          ? { message: what === 'code' ? 'Code copied.' : 'Link copied.' }
          : { error: `Could not copy here. The ${String(what)} is ${text}` };
      },
    },
  ]);
  return (
    <Card className="flex flex-col gap-4">
      <h2 className="font-display text-xl font-semibold">Invite friends</h2>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium">
          Link:
          <input
            ref={linkRef}
            readOnly
            value={link}
            onFocus={(e) => e.target.select()}
            className="h-10 min-w-0 flex-1 rounded-md border border-border bg-surface-2 px-3 font-mono text-sm"
          />
        </label>
        <CopyButton label="Copy link" copy={() => copyText(link, linkRef.current)} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm font-medium">Code:</span>
        <span
          data-testid="room-code"
          className="font-display text-[2rem] leading-10 font-bold tracking-[0.3em]"
        >
          {code}
        </span>
        <CopyButton label="Copy code" copy={() => copyText(code)} />
      </div>
      <p className="text-sm text-muted">
        Friends on the same network can open the link or type the code{' '}
        {basePath === '/r' ? 'on the home page' : 'on the Play page'}.
      </p>
    </Card>
  );
}
