import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';

/**
 * Asks for secrets on the terminal without showing what is typed, so they never appear on
 * screen, in shell history or in the process list. From a pipe it reads one line per question.
 * Lines are queued as they arrive: a pipe may deliver every answer in one chunk, before the
 * next question is asked.
 */
export function createSecretPrompt() {
  let muted = false;
  const output = new Writable({
    write(chunk: Buffer, _enc, done) {
      if (!muted) process.stdout.write(chunk);
      done();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });
  const lines: string[] = [];
  let waiting: ((line: string | null) => void) | null = null;
  let ended = false;
  rl.on('line', (line) => {
    if (waiting) {
      const w = waiting;
      waiting = null;
      w(line);
    } else {
      lines.push(line);
    }
  });
  rl.on('close', () => {
    ended = true;
    waiting?.(null);
    waiting = null;
  });

  return {
    /** the answer, or '' when the input ended first */
    async ask(question: string): Promise<string> {
      muted = false;
      process.stdout.write(question);
      muted = true; // hide the typing (a terminal echoes through `output`)
      const line =
        lines.shift() ??
        (ended ? null : await new Promise<string | null>((resolve) => (waiting = resolve)));
      muted = false;
      if (process.stdin.isTTY) process.stdout.write('\n');
      return line ?? '';
    },
    close: () => rl.close(),
  };
}
