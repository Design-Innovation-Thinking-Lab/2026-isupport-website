import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requireAdmin } from "@/lib/require-admin";
import { db } from "@/lib/db";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin({ anonymousStatus: 403 });
  if (!guard.ok) return guard.response;
  const { id } = await params;
  const body = await req.json();
  const lesson = await db.lesson.update({
    where: { id: parseInt(id) },
    data: {
      title: body.title ?? undefined,
      position: body.position ?? undefined,
      durationSeconds: body.durationSeconds ?? undefined,
      audioUrl: body.audioUrl ?? undefined,
      description: body.description ?? undefined,
    },
  });
  revalidateTag("learning-modules", { expire: 0 });
  return NextResponse.json(lesson);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin({ anonymousStatus: 403 });
  if (!guard.ok) return guard.response;
  const { id } = await params;
  await db.lesson.delete({ where: { id: parseInt(id) } });
  revalidateTag("learning-modules", { expire: 0 });
  return NextResponse.json({ ok: true });
}
