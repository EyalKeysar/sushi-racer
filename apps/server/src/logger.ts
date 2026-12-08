import { config } from './config';
import { createLogFile } from './logFile';

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 } as const;
type Level = keyof typeof LEVELS;

const file = config.LOG_FILE ? createLogFile(config.LOG_FILE, config.LOG_KEEP_DAYS) : null;

function emit(level: Level, msg: string, data?: Record<string, unknown>) {
  if (LEVELS[level] < LEVELS[config.LOG_LEVEL]) return;
  const line = JSON.stringify({ t: new Date().toISOString(), level, msg, ...data });
  if (level === 'error' || level === 'warn') process.stderr.write(line + '\n');
  else process.stdout.write(line + '\n');
  file?.write(line);
}

export const log = {
  debug: (msg: string, data?: Record<string, unknown>) => emit('debug', msg, data),
  info: (msg: string, data?: Record<string, unknown>) => emit('info', msg, data),
  warn: (msg: string, data?: Record<string, unknown>) => emit('warn', msg, data),
  error: (msg: string, data?: Record<string, unknown>) => emit('error', msg, data),
  /** finish writing the log file (shutdown) */
  close: () => file?.close() ?? Promise.resolve(),
};
