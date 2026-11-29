import { PrismaClient } from '@prisma/client';
import { seedPassages, seedSnippets } from './seedPassages';

const prisma = new PrismaClient();

async function seed() {
  console.log(`Seeded ${await seedPassages(prisma)} passages`);
  console.log(`Seeded ${await seedSnippets(prisma)} code snippets`);
}

seed()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
