// R32 – the JavaScript the first page needs must stay under the budget (run after `npm run build`).
// It counts the entry script and the chunks index.html preloads, as written to disk (not gzipped).
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const BUDGET_KB = 600;

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dist = path.join(root, 'apps', 'web', 'dist');

/** paths of the scripts a fresh visit downloads before the first page shows */
export function firstLoadScripts(html) {
  const tags = html.match(/<(script|link)\b[^>]*>/g) ?? [];
  const files = [];
  for (const tag of tags) {
    const isEntry = tag.startsWith('<script') && /type="module"/.test(tag);
    const isPreload = tag.startsWith('<link') && /rel="modulepreload"/.test(tag);
    const ref = /(?:src|href)="([^"]+)"/.exec(tag)?.[1];
    if ((isEntry || isPreload) && ref) files.push(ref);
  }
  return files;
}

function main() {
  const index = path.join(dist, 'index.html');
  if (!existsSync(index)) {
    console.error('No web build found. Run npm run build first.');
    process.exit(1);
  }
  const files = firstLoadScripts(readFileSync(index, 'utf8'));
  let total = 0;
  for (const file of files) {
    const bytes = statSync(path.join(dist, file.replace(/^\//, ''))).size;
    total += bytes;
    console.log(`${(bytes / 1024).toFixed(1).padStart(8)} KB  ${file}`);
  }
  const kb = total / 1024;
  console.log(`${kb.toFixed(1).padStart(8)} KB  first page (budget ${BUDGET_KB} KB)`);
  if (kb > BUDGET_KB) {
    console.error(`Over budget by ${(kb - BUDGET_KB).toFixed(1)} KB.`);
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
