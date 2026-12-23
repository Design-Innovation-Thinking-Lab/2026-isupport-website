import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requireAdmin } from "@/lib/require-admin";
import { db } from "@/lib/db";

export async function GET() {
  const guard = await requireAdmin({ anonymousStatus: 403 });
  if (!guard.ok) return guard.response;

  const resources = await db.externalResource.findMany({
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(resources);
}

export async function POST(req: Request) {
  const guard = await requireAdmin({ anonymousStatus: 403 });
  if (!guard.ok) return guard.response;

  const { title, url, summary, category, reviewedAt } = await req.json();
  const resource = await db.externalResource.create({
    data: {
      title: title || null,
      url: url || null,
      summary: summary || null,
      category: category || null,
      reviewedAt: reviewedAt ? new Date(reviewedAt) : null,
    },
  });
  revalidateTag("external-resources", { expire: 0 });
  return NextResponse.json(resource, { status: 201 });
}
