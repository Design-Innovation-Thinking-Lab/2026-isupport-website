import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { RESEARCH_CONSENT_VERSION } from "@/lib/research";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "未登入" }, { status: 401 });

  const userId = parseInt(session.user.id);
  const body = await req.json().catch(() => null);

  if (!body || typeof body.granted !== "boolean") {
    return NextResponse.json({ error: "granted 必須為布林值" }, { status: 400 });
  }

  const consent = {
    researchConsentGranted: body.granted,
    researchConsentAt: new Date(),
    researchConsentVersion: RESEARCH_CONSENT_VERSION,
  };

  await db.profile.upsert({
    where: { userId },
    create: { userId, ...consent },
    update: consent,
  });

  return NextResponse.json({ ok: true });
}
