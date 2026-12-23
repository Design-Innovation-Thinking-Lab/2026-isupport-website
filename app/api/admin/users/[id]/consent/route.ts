import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/require-admin";
import { db } from "@/lib/db";
import { RESEARCH_CONSENT_VERSION } from "@/lib/research";

export async function PATCH(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  const adminUser = guard.user;

  const { id } = await params;
  if (!/^[1-9]\d*$/.test(id)) {
    return NextResponse.json({ error: "Invalid user id" }, { status: 400 });
  }

  const userId = Number(id);
  if (!Number.isSafeInteger(userId)) {
    return NextResponse.json({ error: "Invalid user id" }, { status: 400 });
  }

  const consent = {
    researchConsentGranted: false,
    researchConsentAt: new Date(),
    researchConsentVersion: RESEARCH_CONSENT_VERSION,
  };

  try {
    await db.profile.upsert({
      where: { userId },
      create: { userId, ...consent },
      update: consent,
    });
  } catch (error) {
    console.error("Failed to update research consent", {
      adminUserId: adminUser.id,
      targetUserId: userId,
      error,
    });
    return NextResponse.json({ error: "Failed to update research consent" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
