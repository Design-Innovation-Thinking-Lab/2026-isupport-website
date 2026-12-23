import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requireAdmin } from "@/lib/require-admin";
import { db } from "@/lib/db";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin({ anonymousStatus: 403 });
  if (!guard.ok) return guard.response;

  const { id } = await params;
  const { title, url, summary, category, reviewedAt } = await req.json();
  const resource = await db.externalResource.update({
    where: { id: parseInt(id) },
    data: {
      title: title ?? undefined,
      url: url ?? undefined,
      summary: summary ?? undefined,
      category: category ?? undefined,
      reviewedAt: reviewedAt ? new Date(reviewedAt) : undefined,
    },
  });
  revalidateTag("external-resources", { expire: 0 });
  return NextResponse.json(resource);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin({ anonymousStatus: 403 });
  if (!guard.ok) return guard.response;

  const { id } = await params;
  await db.externalResource.delete({ where: { id: parseInt(id) } });
  revalidateTag("external-resources", { expire: 0 });
  return NextResponse.json({ ok: true });
}
