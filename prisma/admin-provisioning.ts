// Create or promote the administrator account named by SEED_ADMIN_EMAIL and
// SEED_ADMIN_PASSWORD. Kept free of Prisma imports so tests can pass a fake db.
// Only relative imports with the .ts extension, so Node runs this file directly.

import bcrypt from "bcryptjs";
import { normalizeEmail } from "../lib/email.ts";

type ExistingUser = {
  id: number;
  emailAddress: string | null;
  isAdmin: boolean | null;
  emailVerifiedAt: Date | null;
};

export type AdminProvisioningDb = {
  user: {
    findMany(args: {
      where: { emailAddress: { equals: string; mode: "insensitive" } };
      orderBy: { id: "asc" };
    }): Promise<ExistingUser[]>;
    create(args: {
      data: {
        emailAddress: string;
        passwordDigest: string;
        isAdmin: true;
        emailVerifiedAt: Date;
      };
    }): Promise<unknown>;
    update(args: {
      where: { id: number };
      data: { isAdmin?: true; emailAddress?: string };
    }): Promise<unknown>;
  };
};

export type AdminProvisioningResult = {
  status: "created" | "promoted" | "already_admin" | "missing_config";
  missing?: string[];
};

// DATABASE_URL is required here because node-postgres falls back to PG* variables
// or localhost without it, which would change the wrong database.
const REQUIRED_VARIABLES = ["DATABASE_URL", "SEED_ADMIN_EMAIL", "SEED_ADMIN_PASSWORD"] as const;

// Output carries the email and the outcome only, never the password.
export async function provisionAdmin(
  db: AdminProvisioningDb,
  env: Record<string, string | undefined>,
  log: (message: string) => void
): Promise<AdminProvisioningResult> {
  const missing = REQUIRED_VARIABLES.filter((name) => !env[name]?.trim());
  if (missing.length > 0) {
    for (const name of missing) {
      log(`Missing environment variable: ${name}`);
    }
    return { status: "missing_config", missing: [...missing] };
  }

  const email = normalizeEmail(env.SEED_ADMIN_EMAIL!);
  const password = env.SEED_ADMIN_PASSWORD!;

  // Accounts older than normalizeEmail may differ in case, so the lookup ignores
  // case. Compare again here so only the same address can become an administrator,
  // and prefer the exact address because that is the account sign-in reaches.
  const matches = await db.user.findMany({
    where: { emailAddress: { equals: email, mode: "insensitive" } },
    orderBy: { id: "asc" },
  });
  const sameAddress = matches.filter(
    (user) => user.emailAddress !== null && normalizeEmail(user.emailAddress) === email
  );
  const existing = sameAddress.find((user) => user.emailAddress === email) ?? sameAddress[0];

  if (!existing) {
    await db.user.create({
      data: {
        emailAddress: email,
        passwordDigest: await bcrypt.hash(password, 12),
        isAdmin: true,
        emailVerifiedAt: new Date(),
      },
    });
    log(`Created administrator account for ${email}.`);
    return { status: "created" };
  }

  const unverifiedNote = existing.emailVerifiedAt
    ? ""
    : " Its email is not verified yet, so it cannot sign in until the email is verified.";

  // Sign-in looks up the normalized address, so an older spelling must be rewritten
  // or the account stays unreachable. No exact match exists here, so this stays unique.
  const emailFix = existing.emailAddress === email ? {} : { emailAddress: email };
  const emailNote = existing.emailAddress === email ? "" : " Its email was rewritten in lowercase so it can sign in.";

  if (existing.isAdmin === true) {
    if (emailFix.emailAddress) {
      await db.user.update({ where: { id: existing.id }, data: emailFix });
      log(`The account for ${email} is already an administrator.${emailNote}${unverifiedNote}`);
    } else {
      log(`The account for ${email} is already an administrator; nothing changed.${unverifiedNote}`);
    }
    return { status: "already_admin" };
  }

  await db.user.update({ where: { id: existing.id }, data: { isAdmin: true, ...emailFix } });
  log(`Promoted the existing account for ${email} to administrator; its password was not changed.${emailNote}${unverifiedNote}`);
  return { status: "promoted" };
}
