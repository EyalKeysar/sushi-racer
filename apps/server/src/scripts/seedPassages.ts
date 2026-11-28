import { readFileSync } from 'node:fs';
import type { PrismaClient } from '@prisma/client';

export interface PassageSeed {
  id: string;
  title: string;
  author: string;
  year: number;
  text: string;
  active?: boolean;
}

const ASCII = /^[\x20-\x7E]+$/;

export function validatePassage(p: PassageSeed): string | null {
  if (!ASCII.test(p.text)) return 'text must be printable ASCII';
  if (p.text.includes('  ')) return 'text has double spaces';
  if (p.text !== p.text.trim()) return 'text has leading/trailing spaces';
  if (p.text.length < 20 || p.text.length > 450) return 'text length must be 20–450';
  return null;
}

export function loadPassageFile(): PassageSeed[] {
  const url = new URL('../../prisma/passages.json', import.meta.url);
  return JSON.parse(readFileSync(url, 'utf8')) as PassageSeed[];
}

/** Idempotent upsert of all passages. Returns the number seeded. */
export async function seedPassages(prisma: PrismaClient, passages = loadPassageFile()) {
  for (const p of passages) {
    const problem = validatePassage(p);
    if (problem) throw new Error(`Passage ${p.id}: ${problem}`);
  }
  for (const p of passages) {
    const data = {
      title: p.title,
      author: p.author,
      year: p.year,
      text: p.text,
      charCount: p.text.length,
      active: p.active ?? true,
    };
    await prisma.passage.upsert({
      where: { id: p.id },
      create: { id: p.id, ...data },
      update: data,
    });
  }
  return passages.length;
}
