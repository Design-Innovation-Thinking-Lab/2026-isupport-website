import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function PATCH() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "未登入" }, { status: 401 });

  const userId = parseInt(session.user.id);

  // Most users reach the tour before they have a profile row, so create one
  // rather than failing the request and leaving the tour marked unfinished.
  await db.profile.upsert({
    where: { userId },
    create: { userId, tourDone: true },
    update: { tourDone: true },
  });

  return NextResponse.json({ ok: true });
}
