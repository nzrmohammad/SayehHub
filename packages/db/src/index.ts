import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  __sayehPrisma?: PrismaClient;
};

export const prisma =
  globalForPrisma.__sayehPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__sayehPrisma = prisma;
}

export * from '@prisma/client';
