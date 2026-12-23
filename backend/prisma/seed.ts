import { prisma } from '../src/config/prisma';
import { runSeed } from '../src/db/seedData';

runSeed()
  .catch((e) => {
    console.error('[RideSync Seed Error]', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
