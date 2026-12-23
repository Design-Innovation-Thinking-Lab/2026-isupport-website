import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/require-admin";
import { db } from "@/lib/db";

/** 管理員把使用者設為研究助理或取消。body：{ isResearchStaff: boolean } */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const { id } = await params;
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
    return NextResponse.json({ error: "Invalid user id" }, { status: 400 });
  }
  const userId = Number(id);

  const body = await req.json().catch(() => null);
  if (!body || typeof body.isResearchStaff !== "boolean") {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  try {
    await db.user.update({ where: { id: userId }, data: { isResearchStaff: body.isResearchStaff } });
  } catch (error) {
    console.error("Failed to update research staff flag", {
      adminUserId: guard.user.id,
      targetUserId: userId,
      error,
    });
    return NextResponse.json({ error: "Failed to update research staff flag" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, isResearchStaff: body.isResearchStaff });
}
