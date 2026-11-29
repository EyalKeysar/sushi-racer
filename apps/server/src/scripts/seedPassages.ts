import { readFileSync } from 'node:fs';
import type { PrismaClient } from '@prisma/client';
import { difficulty, validatePassage, validateSnippet, type CodeLanguage } from '@sushi/shared';

export interface PassageSeed {
  id: string;
  title: string;
  author: string;
  year: number;
  text: string;
  active?: boolean;
}

export function loadPassageFile(): PassageSeed[] {
  const url = new URL('../../prisma/passages.json', import.meta.url);
  return JSON.parse(readFileSync(url, 'utf8')) as PassageSeed[];
}

export interface SnippetSeed {
  id: string;
  title: string;
  language: CodeLanguage;
  text: string;
}

export function loadSnippetFile(): SnippetSeed[] {
  const url = new URL('../../prisma/snippets.json', import.meta.url);
  return JSON.parse(readFileSync(url, 'utf8')) as SnippetSeed[];
}

/** Idempotent upsert of the code passages. Returns the number seeded. */
export async function seedSnippets(prisma: PrismaClient, snippets = loadSnippetFile()) {
  for (const s of snippets) {
    const problem = validateSnippet(s);
    if (problem) throw new Error(`Snippet ${s.id}: ${problem}`);
  }
  for (const s of snippets) {
    const data = {
      title: s.title,
      author: 'Sushi Racer',
      year: 2026,
      text: s.text,
      charCount: s.text.length,
      kind: 'code',
      language: s.language,
    };
    await prisma.passage.upsert({
      where: { id: s.id },
      create: { id: s.id, ...data },
      update: data,
    });
  }
  return snippets.length;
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
      difficulty: difficulty(p.text),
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
