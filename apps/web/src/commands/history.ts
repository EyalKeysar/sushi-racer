/** Lines run in the command line, newest first, kept in this browser. Never holds passwords. */

const KEY = 'sr.cmdHistory';
const MAX = 50;

export function loadHistory(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(stored) ? stored.filter((l): l is string => typeof l === 'string') : [];
  } catch {
    return [];
  }
}

export function addToHistory(line: string): string[] {
  const trimmed = line.trim();
  const before = loadHistory();
  if (!trimmed || before[0] === trimmed) return before;
  const next = [trimmed, ...before].slice(0, MAX);
  localStorage.setItem(KEY, JSON.stringify(next));
  return next;
}
