// One canonical form for an email address: no surrounding whitespace, all
// lower case. Apply it before every write, lookup, and rate-limit key so the
// same mailbox always maps to one account (the database unique index is
// case-sensitive and cannot do this on its own).
export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}
