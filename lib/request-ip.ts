import { NextRequest } from "next/server";

// Next.js removed `request.ip`/`request.geo` in v15 — the platform (Vercel)
// sets `x-forwarded-for` on incoming requests instead.
export function getClientIp(req: NextRequest): string {
  const forwardedFor = req.headers.get("x-forwarded-for");
  if (forwardedFor) return forwardedFor.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}
