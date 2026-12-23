import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requireAdmin } from "@/lib/require-admin";
import { db } from "@/lib/db";

export async function GET() {
  const guard = await requireAdmin({ anonymousStatus: 403 });
  if (!guard.ok) return guard.response;

  const modules = await db.learningModule.findMany({
    orderBy: { position: "asc" },
    include: { _count: { select: { lessons: true } } },
  });
  return NextResponse.json(modules);
}

export async function POST(req: Request) {
  const guard = await requireAdmin({ anonymousStatus: 403 });
  if (!guard.ok) return guard.response;

  const { title, description, position, published } = await req.json();
  const learningModule = await db.learningModule.create({
    data: { title, description, position: position ?? null, published: published ?? false },
  });
  revalidateTag("learning-modules", { expire: 0 });
  return NextResponse.json(learningModule, { status: 201 });
}
