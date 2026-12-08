import { createWriteStream, mkdirSync, readdirSync, rmSync, type WriteStream } from 'node:fs';
import path from 'node:path';

const pad = (n: number) => String(n).padStart(2, '0');
const day = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * R12 – log lines also go to `<dir>/<name>-YYYY-MM-DD.log` (one file per local day). Files older
 * than `keepDays` are deleted when a new day starts.
 */
export function createLogFile(file: string, keepDays: number, now = () => new Date()) {
  const dir = path.dirname(path.resolve(file));
  const base = path.basename(file, path.extname(file));
  /** the day of one of our daily files (`<base>-YYYY-MM-DD.log`), or null */
  const dayOf = (name: string) => {
    const d = name.slice(base.length + 1, -'.log'.length);
    const ours = name.startsWith(`${base}-`) && name.endsWith('.log');
    return ours && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(d) ? d : null;
  };
  let current: { day: string; stream: WriteStream } | null = null;

  function prune(today: Date) {
    const oldest = new Date(today);
    oldest.setDate(oldest.getDate() - keepDays + 1);
    const cutoff = day(oldest);
    for (const name of readdirSync(dir)) {
      const d = dayOf(name);
      if (d && d < cutoff) rmSync(path.join(dir, name), { force: true });
    }
  }

  return {
    write(line: string) {
      const today = now();
      const d = day(today);
      if (current?.day !== d) {
        current?.stream.end();
        mkdirSync(dir, { recursive: true });
        current = {
          day: d,
          stream: createWriteStream(path.join(dir, `${base}-${d}.log`), { flags: 'a' }),
        };
        prune(today);
      }
      current.stream.write(line + '\n');
    },
    close() {
      return new Promise<void>((resolve) => {
        if (!current) return resolve();
        current.stream.end(resolve);
        current = null;
      });
    },
  };
}
