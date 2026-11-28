import { PrismaClient } from '@prisma/client';
import { seedPassages } from './seedPassages';

const prisma = new PrismaClient();

seedPassages(prisma)
  .then((n) => {
    console.log(`Seeded ${n} passages`);
  })
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
