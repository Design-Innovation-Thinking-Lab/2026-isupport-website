import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  FORM_FIELD_TITLES,
  isFormValues,
  isValidStudyId,
  normalizeStudyId,
  pickAnswer,
} from "@/lib/research/form-mapping";
import { Prisma } from "@/app/generated/prisma/client";
import { addConflictNote, isSameParticipant } from "@/lib/research/study-id-conflict";

/**
 * 前測 Google Form 回覆匯入（由回覆試算表上的 Apps Script 呼叫，見 scripts/google-form/）。
 * 這支不走 requireResearchStaff，改驗共用密鑰：Authorization: Bearer <FORM_IMPORT_SECRET>。
 * 同研究編號再送一次：電話和第一次表單（或目前名單）相同視為同一人重送，只補空欄、不覆寫已有的值，保留已綁定的帳號；
 * 電話不同視為兩人誤填同一編號，不更新、回 409，並在既有那筆的系統標記 systemNote 記一行（規則見 lib/research/study-id-conflict.ts）。
 */

/** 兩份表單答案是不是相同（題目順序不同也算相同）。 */
function sameAnswers(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  const canon = (v: Record<string, unknown>) =>
    JSON.stringify(Object.keys(v).sort().map((k) => [k, v[k]]));
  return canon(a) === canon(b);
}

function isUniqueViolation(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === "P2002";
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

function secretMatches(header: string | null, secret: string): boolean {
  const match = /^Bearer\s+(.+)$/u.exec(header ?? "");
  if (!match) return false;
  return timingSafeEqual(digest(match[1].trim()), digest(secret));
}

export async function POST(req: Request) {
  const secret = process.env.FORM_IMPORT_SECRET;
  if (!secret) {
    console.error("form-import called but FORM_IMPORT_SECRET is not set");
    return NextResponse.json({ error: "not_configured" }, { status: 500 });
  }
  if (!secretMatches(req.headers.get("authorization"), secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (!body || !isFormValues(body.values)) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  const values = body.values;

  const rawStudyId = pickAnswer(values, FORM_FIELD_TITLES.studyId);
  const studyId = rawStudyId ? normalizeStudyId(rawStudyId) : "";
  if (!studyId) {
    // 題目標題不是敏感資料，回傳方便研究者對照 form-mapping.ts
    return NextResponse.json(
      { error: "missing_study_id", receivedTitles: Object.keys(values) },
      { status: 400 },
    );
  }
  if (!isValidStudyId(studyId)) {
    // 和 /api/join 同一條格式：收進來的編號受測者一定綁得上；不合格的留在試算表，Apps Script 紀錄看得到
    return NextResponse.json({ error: "invalid_study_id", studyId: studyId.slice(0, 40) }, { status: 400 });
  }

  const submitted = typeof body.submittedAt === "string" ? new Date(body.submittedAt) : null;
  const formSubmittedAt = submitted && !Number.isNaN(submitted.getTime()) ? submitted : null;

  const data = {
    fullName: pickAnswer(values, FORM_FIELD_TITLES.fullName),
    contactPhone: pickAnswer(values, FORM_FIELD_TITLES.contactPhone),
    formData: values,
    // 沒帶送出時間（或無法解析）就不覆寫原本的時間
    ...(formSubmittedAt ? { formSubmittedAt } : {}),
  };

  const incoming = { fullName: data.fullName, contactPhone: data.contactPhone };

  try {
    // 最多重試 3 次：同時有人建立同一編號（P2002）、同時有人改系統標記，或空欄剛好被補上，都重新讀一次再判斷
    for (let attempt = 0; attempt < 3; attempt++) {
      const existing = await db.participant.findUnique({
        where: { studyId },
        select: { fullName: true, contactPhone: true, formData: true, formSubmittedAt: true, systemNote: true },
      });

      if (!existing) {
        try {
          await db.participant.create({ data: { studyId, ...data } });
          return NextResponse.json({ studyId, created: true });
        } catch (error) {
          if (isUniqueViolation(error)) continue; // 剛好被別的請求先建立，改走「已存在」那條
          throw error;
        }
      }

      // 是不是同一人：先比第一次表單上填的姓名電話（助理後來在後台改過電話也認得出來），再比目前名單上的
      const firstForm = isFormValues(existing.formData) ? existing.formData : null;
      const submittedBefore = firstForm
        ? { fullName: pickAnswer(firstForm, FORM_FIELD_TITLES.fullName), contactPhone: pickAnswer(firstForm, FORM_FIELD_TITLES.contactPhone) }
        : null;
      if ((submittedBefore && isSameParticipant(submittedBefore, incoming)) || isSameParticipant(existing, incoming)) {
        // 同一人重送（例如試算表 sendAll 補匯）：已有的值一律不覆寫（助理在後台改過的電話、第一次的表單答案都留著），
        // 只補還是空的欄位。不碰 userId／boundAt，重送不會解除綁定。答案和第一次不同時回 answersDiffer，Apps Script 的紀錄看得到
        const fill: Prisma.ParticipantUpdateManyMutationInput = {};
        const stillEmpty: Prisma.ParticipantWhereInput = { studyId };
        if (existing.fullName === null && data.fullName !== null) {
          fill.fullName = data.fullName;
          stillEmpty.fullName = null;
        }
        if (existing.contactPhone === null && data.contactPhone !== null) {
          fill.contactPhone = data.contactPhone;
          stillEmpty.contactPhone = null;
        }
        if (existing.formData === null) {
          fill.formData = values;
          stillEmpty.formData = { equals: Prisma.DbNull };
        }
        if (existing.formSubmittedAt === null && formSubmittedAt) {
          fill.formSubmittedAt = formSubmittedAt;
          stillEmpty.formSubmittedAt = null;
        }
        if (Object.keys(fill).length > 0) {
          // 條件是「這些欄位還是空的」：同時有人補上時 count 為 0，重讀後再判斷，不會蓋掉
          const { count } = await db.participant.updateMany({ where: stillEmpty, data: fill });
          if (count === 0) continue;
        }
        const answersDiffer = firstForm !== null && !sameAnswers(firstForm, values);
        return NextResponse.json({ studyId, created: false, ...(answersDiffer ? { answersDiffer: true } : {}) });
      }

      // 像是另一個人誤填同一編號：不更新任何欄位，只在既有那筆的系統標記加一行（和助理備註分開存）
      const nextNote = addConflictNote(existing.systemNote, incoming, new Date());
      if (nextNote !== null) {
        // 比對舊標記再寫入：兩個請求同時加行時，後到的 count 為 0，重讀後再加，不會互相蓋掉
        const { count } = await db.participant.updateMany({
          where: { studyId, systemNote: existing.systemNote },
          data: { systemNote: nextNote },
        });
        if (count === 0) continue;
      }
      console.warn("form-import study id conflict", { studyId });
      return NextResponse.json({ error: "study_id_conflict", studyId }, { status: 409 });
    }
    console.error("form-import gave up after concurrent changes", { studyId });
    return NextResponse.json({ error: "import_failed" }, { status: 500 });
  } catch (error) {
    console.error("form-import failed", { studyId, error });
    return NextResponse.json({ error: "import_failed" }, { status: 500 });
  }
}
