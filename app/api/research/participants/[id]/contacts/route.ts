import { NextResponse } from "next/server";
import { requireResearchStaff } from "@/lib/require-research-staff";
import { db } from "@/lib/db";
import { OUTCOME_VALUES, type OutcomeValue } from "@/lib/research/labels";
import { parseTaipeiDateTime } from "@/lib/research/time";

type Ctx = { params: Promise<{ id: string }> };

const MAX_CONTENT = 5000;

function badRequest(field: string) {
  return NextResponse.json({ error: "invalid_body", field }, { status: 400 });
}

/**
 * 新增一筆電話紀錄。撰寫者記成目前登入的研究助理。
 * contactedAt、nextContactAt 沒帶時區時以台北時間解讀（`2026-12-12` 或 `2026-12-12T09:30`）。
 */
export async function POST(req: Request, { params }: Ctx) {
  const guard = await requireResearchStaff();
  if (!guard.ok) return guard.response;

  const { id: rawId } = await params;
  if (!/^\d+$/.test(rawId)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const participantId = Number(rawId);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  const input = body as Record<string, unknown>;

  const contactedAt = parseTaipeiDateTime(input.contactedAt);
  if (!contactedAt) return badRequest("contactedAt");

  if (typeof input.outcome !== "string" || !OUTCOME_VALUES.includes(input.outcome as OutcomeValue)) {
    return badRequest("outcome");
  }
  const outcome = input.outcome as OutcomeValue;

  let content: string | null = null;
  if (input.content !== undefined && input.content !== null) {
    if (typeof input.content !== "string" || input.content.length > MAX_CONTENT) return badRequest("content");
    content = input.content.trim() === "" ? null : input.content.trim();
  }

  let nextContactAt: Date | null = null;
  if (input.nextContactAt !== undefined && input.nextContactAt !== null && input.nextContactAt !== "") {
    nextContactAt = parseTaipeiDateTime(input.nextContactAt);
    if (!nextContactAt) return badRequest("nextContactAt");
  }

  const participant = await db.participant.findUnique({ where: { id: participantId }, select: { id: true } });
  if (!participant) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const log = await db.contactLog.create({
    data: { participantId, staffUserId: guard.user.id, contactedAt, outcome, content, nextContactAt },
  });
  return NextResponse.json({ ok: true, id: log.id }, { status: 201 });
}
