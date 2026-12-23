import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requireAdmin } from "@/lib/require-admin";
import { db } from "@/lib/db";

export async function POST(req: Request) {
  const guard = await requireAdmin({ anonymousStatus: 403 });
  if (!guard.ok) return guard.response;

  const body = await req.json();
  const lesson = await db.lesson.create({
    data: {
      learningModuleId: body.learningModuleId,
      title: body.title,
      position: body.position ?? null,
      durationSeconds: body.durationSeconds ?? null,
      audioUrl: body.audioUrl ?? null,
      description: body.description ?? null,
    },
  });
  revalidateTag("learning-modules", { expire: 0 });
  return NextResponse.json(lesson, { status: 201 });
}
