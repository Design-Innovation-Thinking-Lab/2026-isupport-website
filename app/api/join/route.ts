import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { RATE_LIMITS } from "@/lib/rate-limit-policies";
import { isValidStudyId, normalizeStudyId as normalizeId, phoneDigits } from "@/lib/research/form-mapping";

// 受測者用「研究編號＋電話末 3 碼」把自己的登入帳號綁到收案名單上的一筆資料（規格 study-enrollment）。
// 研究編號整理規則與表單匯入共用同一支（去掉所有空白、轉大寫），兩邊才對得上。
function normalizeStudyId(raw: unknown): string {
  return typeof raw === "string" ? normalizeId(raw) : "";
}

// 研究編號格式（isValidStudyId，和表單匯入共用）在扣限流次數之前檢查：
// 任意長字串不會變成新的限流鍵，超長值也不會讓資料庫索引報錯（Codex 2026-12-22 P2）。

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const userId = parseInt(session.user.id);
  if (!Number.isInteger(userId)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as { studyId?: unknown; phoneLast3?: unknown } | null;
  const studyId = normalizeStudyId(body?.studyId);
  const phoneLast3 = typeof body?.phoneLast3 === "string" ? body.phoneLast3.trim() : "";
  if (!isValidStudyId(studyId) || !/^\d{3}$/.test(phoneLast3)) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }

  try {
    // 線上研究同意要先完成（ResearchGate），以資料庫為準；不同意的人不能綁進研究。
    const profile = await db.profile.findUnique({ where: { userId }, select: { researchConsentGranted: true } });
    if (profile?.researchConsentGranted !== true) {
      return NextResponse.json({ error: "consent_required" }, { status: 403 });
    }

    // 這個帳號已經綁過：同一個編號再送一次視為成功（重複送出、網路重試），別的編號則拒絕。
    // 這一步不計入失敗次數。
    const mine = await db.participant.findUnique({ where: { userId }, select: { studyId: true } });
    if (mine) {
      if (mine.studyId === studyId) return NextResponse.json({ ok: true });
      return NextResponse.json({ error: "already_bound" }, { status: 409 });
    }

    // 先扣次數再比對：被鎖住時完全不碰名單，同時送出的多個請求也不能各自多猜一次。
    // checkRateLimit 的計數是一次寫入完成的，所以成功的那一次也算在內；
    // 成功後帳號就已綁定，下次進來會在上一步被擋下，不受影響。
    const { limit, windowSeconds } = RATE_LIMITS.joinBindPerUser;
    const attempt = await checkRateLimit(`join:user:${userId}`, limit, windowSeconds);
    if (!attempt.ok) {
      return NextResponse.json(
        { error: "rate_limited", retryAfterSeconds: attempt.retryAfterSeconds },
        { status: 429 }
      );
    }
    // 每個研究編號另有上限：換很多個帳號輪流猜同一個編號的末 3 碼，也一樣會被擋。
    // 不管編號存不存在都計數，回應也一樣，頁面看不出哪些編號存在。
    const perStudy = RATE_LIMITS.joinBindPerStudyId;
    const studyAttempt = await checkRateLimit(`join:study:${studyId}`, perStudy.limit, perStudy.windowSeconds);
    if (!studyAttempt.ok) {
      return NextResponse.json(
        { error: "rate_limited", retryAfterSeconds: studyAttempt.retryAfterSeconds },
        { status: 429 }
      );
    }

    const participant = await db.participant.findUnique({
      where: { studyId },
      select: { id: true, userId: true, status: true, contactPhone: true },
    });

    // 編號不存在與末 3 碼不符回同一個結果，頁面看不出哪些編號存在。
    const digits = phoneDigits(participant?.contactPhone);
    if (!participant || digits.length < 3 || !digits.endsWith(phoneLast3)) {
      return NextResponse.json({ error: "mismatch" }, { status: 409 });
    }

    // 同一個帳號重複送出（第一次已綁好）：視為成功。
    if (participant.userId === userId) return NextResponse.json({ ok: true });

    // 末 3 碼對了才會知道這個編號已被綁走或已退出，所以不能用來探測編號是否存在。
    if (participant.userId !== null || participant.status === "withdrawn") {
      return NextResponse.json({ error: "contact_team" }, { status: 409 });
    }

    // 同一個帳號以前綁過這個編號（助理解除綁定後重綁）：綁定時間沿用第一次的，
    // 研究匯出與名單「綁定之後才算」的舊活動才不會消失。換成別的帳號則從這次綁定起算。
    const earlier = await db.participantBinding.findFirst({
      where: { participantId: participant.id, userId },
      orderBy: { boundAt: "asc" },
      select: { boundAt: true },
    });
    const now = new Date();

    // 條件式更新：兩個帳號同時綁同一個編號時，只有第一個寫得進去。綁定紀錄和綁定一起寫入。
    const bound = await db.$transaction(async (tx) => {
      const result = await tx.participant.updateMany({
        where: { id: participant.id, userId: null },
        data: { userId, boundAt: earlier?.boundAt ?? now },
      });
      if (result.count === 1) {
        await tx.participantBinding.create({ data: { participantId: participant.id, userId, boundAt: now } });
      }
      return result;
    });
    if (bound.count !== 1) {
      // 輸的一方：若是同一個帳號重複送出（兩個請求同時到），結果其實已成功。
      const now = await db.participant.findUnique({ where: { id: participant.id }, select: { userId: true } });
      if (now?.userId === userId) return NextResponse.json({ ok: true });
      return NextResponse.json({ error: "contact_team" }, { status: 409 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    // 同一個帳號同時綁兩個不同編號：userId 的唯一限制會擋下第二個。
    if ((error as { code?: string } | null)?.code === "P2002") {
      return NextResponse.json({ error: "already_bound" }, { status: 409 });
    }
    console.error("Failed to bind participant", { userId, error });
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
