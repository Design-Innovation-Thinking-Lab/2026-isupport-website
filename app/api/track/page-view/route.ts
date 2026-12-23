import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { normalizeTrackedPath } from "@/lib/research/tracked-paths";

// 同一使用者同一路徑在這段時間內已有紀錄就不再記（規格：10 秒）。
const DEDUPE_WINDOW_MS = 10_000;

// 頁面瀏覽紀錄是研究用的旁路資料：任何錯誤都不能影響頁面，所以一律回 204。
function noContent() {
  return new Response(null, { status: 204 });
}

export async function POST(req: Request) {
  try {
    const session = await auth();
    const userId = session?.user?.id ? parseInt(session.user.id) : NaN;
    if (!Number.isInteger(userId)) return noContent();

    // sendBeacon 送出的 Content-Type 依瀏覽器而異，所以先讀文字再自己解析。
    const raw = await req.text().catch(() => "");
    let body: unknown = null;
    try {
      body = raw ? JSON.parse(raw) : null;
    } catch {
      return noContent();
    }
    const path = normalizeTrackedPath((body as { path?: unknown } | null)?.path);
    if (!path) return noContent();

    const recent = await db.pageView.findFirst({
      where: { userId, path, createdAt: { gte: new Date(Date.now() - DEDUPE_WINDOW_MS) } },
      select: { id: true },
    });
    if (recent) return noContent();

    await db.pageView.create({ data: { userId, path } });
  } catch (error) {
    console.error("Failed to record page view", error);
  }
  return noContent();
}
