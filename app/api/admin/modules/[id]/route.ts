import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requireAdmin } from "@/lib/require-admin";
import { db } from "@/lib/db";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin({ anonymousStatus: 403 });
  if (!guard.ok) return guard.response;
  const { id } = await params;
  const learningModule = await db.learningModule.findUnique({
    where: { id: parseInt(id) },
    include: { lessons: { orderBy: { position: "asc" } } },
  });
  if (!learningModule) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(learningModule);
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin({ anonymousStatus: 403 });
  if (!guard.ok) return guard.response;
  const { id } = await params;
  const body = await req.json();
  const learningModule = await db.learningModule.update({
    where: { id: parseInt(id) },
    data: {
      title: body.title ?? undefined,
      description: body.description ?? undefined,
      position: body.position ?? undefined,
      published: body.published ?? undefined,
    },
  });
  revalidateTag("learning-modules", { expire: 0 });
  return NextResponse.json(learningModule);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin({ anonymousStatus: 403 });
  if (!guard.ok) return guard.response;
  const { id } = await params;
  await db.learningModule.delete({ where: { id: parseInt(id) } });
  revalidateTag("learning-modules", { expire: 0 });
  return NextResponse.json({ ok: true });
}
