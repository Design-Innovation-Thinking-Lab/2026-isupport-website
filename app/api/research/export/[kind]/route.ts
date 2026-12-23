import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/require-admin";
import { db } from "@/lib/db";
import { toCsv, type CsvCell } from "@/lib/research/csv";
import {
  LEARNING_EVENT_LABEL,
  LOGIN_METHOD_LABEL,
  outcomeLabel,
  staffLabel,
  statusLabel,
} from "@/lib/research/labels";
import { countWindow, windowWhere } from "@/lib/research/count-window";
import { getParticipantRows } from "@/lib/research/participants";
import { studyGroupLabel } from "@/lib/research/study-group";
import { taipeiDateKey } from "@/lib/research/time";

type Ctx = { params: Promise<{ kind: string }> };

type Built = { header: string[]; rows: CsvCell[][] };

const EXPORT_KINDS = ["participants", "contacts", "learning-events", "quiz-responses", "page-views", "logins"] as const;
type ExportKind = (typeof EXPORT_KINDS)[number];

const yesNo = (v: boolean) => (v ? "是" : "否");
const dateOnly = (d: Date | null) => (d ? taipeiDateKey(d) : "");

/**
 * 撤回研究同意的受測者：目前綁定的帳號、或曾經綁過這個編號的任一帳號（participant_bindings），
 * 現在的 researchConsentGranted 為 false（本人在網站上改、或管理員在後台改）。
 * 看綁定紀錄是因為撤回後助理可能按「解除綁定」，userId 清空後仍要排除（Codex 2026-12-22 P1）。
 * 研究匯出的每一種檔案都排除這些人（研究者 2026-12-22 定）；那些帳號同意改回來後下次匯出就會再出現。
 * 狀態「已退出」不算撤回同意：保留退出前的紀錄（見 lib/research/count-window.ts）。
 */
const CONSENT_WITHDRAWN = { profile: { is: { researchConsentGranted: false } } } as const;

async function consentWithdrawnStudyIds(): Promise<Set<string>> {
  const rows = await db.participant.findMany({
    where: {
      OR: [{ user: { is: CONSENT_WITHDRAWN } }, { bindings: { some: { user: { is: CONSENT_WITHDRAWN } } } }],
    },
    select: { studyId: true },
  });
  return new Set(rows.map((r) => r.studyId));
}

/**
 * 已綁定、沒有撤回同意的受測者：內部使用者 ID → 研究編號，以及活動查詢條件。
 * 只取區間內的活動（綁定之後、已退出的人退出之前，規則和名單摘要共用 count-window.ts）：
 * 助理解除綁定後同一帳號改綁別的編號，舊編號期間的紀錄不會被算到新編號。
 */
type BoundIds = {
  ids: Map<number, string>;
  where: { OR: ReturnType<typeof windowWhere>[] };
};

async function boundStudyIds(): Promise<BoundIds> {
  const [bound, excluded] = await Promise.all([
    db.participant.findMany({
      where: { userId: { not: null } },
      select: { studyId: true, userId: true, boundAt: true, status: true, withdrawnAt: true },
      orderBy: { studyId: "asc" },
    }),
    consentWithdrawnStudyIds(),
  ]);
  const ids = new Map<number, string>();
  const OR: BoundIds["where"]["OR"] = [];
  for (const p of bound) {
    const w = countWindow(p);
    if (!w || excluded.has(p.studyId)) continue;
    ids.set(w.userId, p.studyId);
    OR.push(windowWhere(w));
  }
  // 沒有任何已綁定者時用永遠不成立的條件（OR: [] 在 Prisma 代表查不到）
  return { ids, where: { OR } };
}

async function buildParticipants(): Promise<Built> {
  const [rows, excluded] = await Promise.all([getParticipantRows(), consentWithdrawnStudyIds()]);
  return {
    header: [
      "研究編號", "姓名", "聯絡電話", "狀態", "組別", "使用開始日", "是否已綁定", "綁定時間", "已讀篇數", "照顧資源瀏覽數",
      "最後上線時間", "最近電話時間", "下次聯絡日", "後測開啟時間", "後測完成時間", "備註",
      "表單送出時間", "匯入時間", "系統標記", "退出時間",
    ],
    rows: rows
      .filter((r) => !excluded.has(r.studyId))
      .map((r) => [
        r.studyId, r.fullName, r.contactPhone, statusLabel(r.status), studyGroupLabel(r.studyGroup), r.usageStartKey ?? "",
        yesNo(r.bound), r.boundAt,
        r.completedLessons, r.resourcePagesViewed, r.lastActivityAt, r.lastContactAt, dateOnly(r.nextContactAt),
        r.posttestOpenedAt, r.posttestDoneAt, r.note, r.formSubmittedAt, r.importedAt, r.systemNote, r.withdrawnAt,
      ]),
  };
}

async function buildContacts(): Promise<Built> {
  const [logs, excluded] = await Promise.all([
    db.contactLog.findMany({
      orderBy: [{ contactedAt: "asc" }, { id: "asc" }],
      include: {
        participant: { select: { studyId: true } },
        staffUser: { select: { emailAddress: true, phoneNumber: true } },
      },
    }),
    consentWithdrawnStudyIds(),
  ]);
  return {
    header: ["研究編號", "聯絡時間", "結果", "內容", "下次聯絡日", "記錄人", "建立時間"],
    rows: logs
      .filter((l) => !excluded.has(l.participant.studyId))
      .sort((a, b) => a.participant.studyId.localeCompare(b.participant.studyId, "en", { numeric: true }))
      .map((l) => [
        l.participant.studyId, l.contactedAt, outcomeLabel(l.outcome), l.content, dateOnly(l.nextContactAt),
        staffLabel(l.staffUser), l.createdAt,
      ]),
  };
}

async function buildLearningEvents(): Promise<Built> {
  const { ids, where: boundWhere } = await boundStudyIds();
  const events = await db.learningEvent.findMany({
    where: boundWhere,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    include: { lesson: { select: { title: true, module: { select: { title: true } } } } },
  });
  return {
    header: ["研究編號", "主題", "篇章", "事件", "播放位置（秒）", "時間"],
    rows: events.map((e) => [
      ids.get(e.userId), e.lesson.module.title, e.lesson.title, LEARNING_EVENT_LABEL[e.kind] ?? e.kind,
      e.playbackPosition, e.createdAt,
    ]),
  };
}

async function buildQuizResponses(): Promise<Built> {
  const { ids, where: boundWhere } = await boundStudyIds();
  const responses = await db.quizResponse.findMany({
    where: boundWhere,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    include: {
      quizQuestion: { select: { questionText: true, lesson: { select: { title: true } } } },
    },
  });
  return {
    header: ["研究編號", "篇章", "題目", "所選答案", "是否答對", "第幾次作答", "時間"],
    rows: responses.map((r) => [
      ids.get(r.userId), r.quizQuestion.lesson.title, r.quizQuestion.questionText, r.selectedOptions.join("、"),
      yesNo(r.isCorrect), r.attemptNumber, r.createdAt,
    ]),
  };
}

async function buildPageViews(): Promise<Built> {
  const { ids, where: boundWhere } = await boundStudyIds();
  const views = await db.pageView.findMany({
    where: boundWhere,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { userId: true, path: true, createdAt: true },
  });
  return {
    header: ["研究編號", "頁面路徑", "時間"],
    rows: views.map((v) => [ids.get(v.userId), v.path, v.createdAt]),
  };
}

async function buildLogins(): Promise<Built> {
  const { ids, where: boundWhere } = await boundStudyIds();
  const logins = await db.loginEvent.findMany({
    where: boundWhere,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { userId: true, method: true, createdAt: true },
  });
  return {
    header: ["研究編號", "登入方式", "時間"],
    rows: logins.map((l) => [ids.get(l.userId), LOGIN_METHOD_LABEL[l.method] ?? l.method, l.createdAt]),
  };
}

const BUILDERS: Record<ExportKind, () => Promise<Built>> = {
  participants: buildParticipants,
  contacts: buildContacts,
  "learning-events": buildLearningEvents,
  "quiz-responses": buildQuizResponses,
  "page-views": buildPageViews,
  logins: buildLogins,
};

/**
 * 研究後台 CSV 匯出：每列以研究編號識別，不含內部 ID；活動類只含已綁定者。
 * 撤回研究同意的受測者不出現在任何一種檔案；已退出的人只含退出前的活動。
 * 只有管理員能下載（研究者決定）：研究助理呼叫回 403，且不碰資料庫。
 */
export async function GET(_req: Request, { params }: Ctx) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const { kind } = await params;
  if (!(EXPORT_KINDS as readonly string[]).includes(kind)) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const { header, rows } = await BUILDERS[kind as ExportKind]();
  return new NextResponse(toCsv(header, rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="isupport_research_${kind}_${taipeiDateKey(new Date())}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
