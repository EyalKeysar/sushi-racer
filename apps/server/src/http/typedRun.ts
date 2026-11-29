import { z } from 'zod';

/** What a client reports about a text it typed on its own (practice, daily). */
export const typedRunShape = {
  durationMs: z.number().int().min(1000).max(3_600_000),
  totalKeystrokes: z.number().int().min(0).max(100_000),
  correctKeystrokes: z.number().int().min(0).max(100_000),
};

/** correct keystrokes cannot outnumber all keystrokes: `.refine(keystrokesAddUp, KEYSTROKES)` */
export const keystrokesAddUp = (b: { totalKeystrokes: number; correctKeystrokes: number }) =>
  b.correctKeystrokes <= b.totalKeystrokes;

export const KEYSTROKES = {
  message: 'correctKeystrokes cannot exceed totalKeystrokes',
  path: ['correctKeystrokes'],
};
