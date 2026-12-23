import { PrismaClient } from "@/app/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.DATABASE_URL!;

// Supabase session pooler (port 5432) caps clients at pool_size (15 on the free plan).
// pg's default of 10 connections per serverless instance exhausted it on 2026-12-04
// (EMAXCONNSESSION), so keep each instance small and release idle connections quickly.
const POOL_MAX = 3;

function createPrismaClient() {
  const adapter = new PrismaPg({
    connectionString,
    max: POOL_MAX,
    idleTimeoutMillis: 10_000,
  });
  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined;
};

export const db = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
