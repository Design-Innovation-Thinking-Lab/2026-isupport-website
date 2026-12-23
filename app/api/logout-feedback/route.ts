import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

const VALID_SENTIMENTS = ["happy", "unhappy"] as const;

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { sentiment } = body;

  if (!VALID_SENTIMENTS.includes(sentiment)) {
    return NextResponse.json({ error: "無效的回饋內容" }, { status: 400 });
  }

  const session = await auth();
  const userId = session?.user?.id ? parseInt(session.user.id) : null;

  await db.logoutFeedback.create({
    data: { userId, sentiment },
  });

  return NextResponse.json({ ok: true });
}
