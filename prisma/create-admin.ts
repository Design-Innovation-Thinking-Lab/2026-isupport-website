// Create or promote the administrator account.
// Run: npm run db:create-admin  (needs DATABASE_URL, SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD)

import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client.ts";
import { config } from "dotenv";
import { provisionAdmin } from "./admin-provisioning.ts";

config();

// pg.Pool connects on the first query, so a run that stops at missing
// configuration never opens a database connection.
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const db = new PrismaClient({ adapter: new PrismaPg(pool) });

// No top-level await: tsx runs this file as CommonJS (package.json has no
// "type": "module").
async function main() {
  try {
    const result = await provisionAdmin(db, process.env, console.log);
    if (result.status === "missing_config") process.exitCode = 1;
  } catch (error) {
    console.error("Administrator provisioning failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  } finally {
    await db.$disconnect();
    await pool.end();
  }
}

main();
