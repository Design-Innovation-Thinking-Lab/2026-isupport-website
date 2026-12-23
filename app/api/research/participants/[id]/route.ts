import { NextResponse } from "next/server";
import { requireResearchStaff } from "@/lib/require-research-staff";
import { db } from "@/lib/db";
import type { Prisma } from "@/app/generated/prisma/client";
import { STATUS_VALUES, type StatusValue } from "@/lib/research/labels";
import { defaultWaitlistStart, STUDY_GROUP_VALUES, type StudyGroupValue } from "@/lib/research/study-group";
import { dateColumnToKey, isDateKey } from "@/lib/research/time";

type Ctx = { params: Promise<{ id: string }> };

const MAX_PHONE = 40;
const MAX_NOTE = 5000;

function badRequest(field: string) {
  return NextResponse.json({ error: "invalid_body", field }, { status: 400 });
}

/** 字串欄位：可清空（空字串或 null 存成 null），超過長度上限算錯誤。 */
function cleanText(value: unknown, max: number): { ok: true; value: string | null } | { ok: false } {
  if (value === null) return { ok: true, value: null };
  if (typeof value !== "string") return { ok: false };
  const text = value.trim();
  if (text.length > max) return { ok: false };
  return { ok: true, value: text === "" ? null : text };
}

/**
 * 研究助理改單一受測者：電話、備註、狀態、組別與使用開始日、後測開啟與完成、解除綁定、清除系統標記。
 * 只更新請求裡有帶的欄位。備註或系統標記在這段時間被別人改過時回 409 { error: "changed" }，不覆寫。
 */
export async function PATCH(req: Request, { params }: Ctx) {
  const guard = await requireResearchStaff();
  if (!guard.ok) return guard.response;

  const { id: rawId } = await params;
  if (!/^\d+$/.test(rawId)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const id = Number(rawId);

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

  const data: Prisma.ParticipantUncheckedUpdateManyInput = {};

  if ("contactPhone" in input) {
    const phone = cleanText(input.contactPhone, MAX_PHONE);
    if (!phone.ok) return badRequest("contactPhone");
    data.contactPhone = phone.value;
  }
  if ("note" in input) {
    const note = cleanText(input.note, MAX_NOTE);
    if (!note.ok) return badRequest("note");
    data.note = note.value;
  }
  // 打開頁面時看到的備註與系統標記（選填）：存檔時資料庫裡已經不是這個內容，就是別人改過，回 409 不覆寫
  for (const key of ["noteBase", "systemNoteBase"] as const) {
    if (key in input && input[key] !== null && typeof input[key] !== "string") return badRequest(key);
  }
  let status: StatusValue | undefined;
  if ("status" in input) {
    if (typeof input.status !== "string" || !STATUS_VALUES.includes(input.status as StatusValue)) {
      return badRequest("status");
    }
    status = input.status as StatusValue;
    data.status = status;
  }
  for (const key of ["posttestOpened", "posttestDone", "unbind", "clearSystemNote"] as const) {
    if (key in input && typeof input[key] !== "boolean") return badRequest(key);
  }

  // 組別：null 或空字串代表「未設定」；使用開始日只接受 YYYY-MM-DD 的真實日期，null 或空字串代表沒帶
  let group: StudyGroupValue | null | undefined;
  if ("studyGroup" in input) {
    const value = input.studyGroup;
    if (value === null || value === "") group = null;
    else if (typeof value === "string" && STUDY_GROUP_VALUES.includes(value as StudyGroupValue)) {
      group = value as StudyGroupValue;
    } else return badRequest("studyGroup");
  }
  let startInput: string | null | undefined;
  if ("usageStartOn" in input) {
    const value = input.usageStartOn;
    if (value === null || value === "") startInput = null;
    else if (isDateKey(value)) startInput = value;
    else return badRequest("usageStartOn");
  }

  const existing = await db.participant.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "not_found" }, { status: 404 });

  if (group !== undefined || startInput !== undefined) {
    const finalGroup = group !== undefined ? group : existing.studyGroup;
    if (finalGroup === "waitlist") {
      // 等待組沒帶開始日：沿用原本設的；原本沒有就填「收案日加一個曆月」
      const kept =
        startInput === undefined && existing.studyGroup === "waitlist" && existing.usageStartOn
          ? dateColumnToKey(existing.usageStartOn)
          : null;
      const start = startInput ?? kept ?? defaultWaitlistStart(existing);
      data.studyGroup = "waitlist";
      data.usageStartOn = new Date(`${start}T00:00:00Z`);
    } else {
      // 開始日只屬於等待組：改回介入組或未設定就清掉，也不接受替非等待組設開始日
      if (startInput) return badRequest("usageStartOn");
      data.studyGroup = finalGroup;
      data.usageStartOn = null;
    }
  }

  const now = new Date();
  if (input.posttestOpened === true) data.posttestOpenedAt = existing.posttestOpenedAt ?? now;
  if (input.posttestOpened === false) data.posttestOpenedAt = null;
  if (input.posttestDone === true) data.posttestDoneAt = existing.posttestDoneAt ?? now;
  if (input.posttestDone === false) data.posttestDoneAt = null;
  // 退出時間：改成已退出時記下（原本就是已退出則沿用），改回其他狀態時清空。研究匯出只算退出之前的活動
  if (status !== undefined) {
    data.withdrawnAt = status === "withdrawn" ? (existing.status === "withdrawn" ? (existing.withdrawnAt ?? now) : now) : null;
  }
  const unbindUserId = input.unbind === true ? existing.userId : null;
  if (input.unbind === true) {
    data.userId = null;
    data.boundAt = null;
  }
  if (input.clearSystemNote === true) data.systemNote = null;

  if (Object.keys(data).length === 0) return badRequest("empty");

  // 備註與系統標記用「資料庫裡還是當初看到的內容」當條件寫入：兩位助理同時改、或匯入剛好加了標記，後到的不會蓋掉
  const where: Prisma.ParticipantWhereInput = { id };
  if ("note" in data) where.note = "noteBase" in input ? (input.noteBase as string | null) : existing.note;
  if ("systemNote" in data) where.systemNote = "systemNoteBase" in input ? (input.systemNoteBase as string | null) : existing.systemNote;

  const written = await db.$transaction(async (tx) => {
    const { count } = await tx.participant.updateMany({ where, data });
    if (count !== 1) return false;
    // 解除綁定：綁定紀錄記下解除時間（同一個帳號之後重綁同一個編號時，綁定時間沿用第一次的，見 /api/join）
    if (unbindUserId !== null) {
      await tx.participantBinding.updateMany({
        where: { participantId: id, userId: unbindUserId, unboundAt: null },
        data: { unboundAt: now },
      });
    }
    return true;
  });
  if (!written) return NextResponse.json({ error: "changed" }, { status: 409 });
  return NextResponse.json({ ok: true });
}
