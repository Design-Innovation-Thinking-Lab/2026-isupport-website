import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

type AdminUser = NonNullable<Awaited<ReturnType<typeof db.user.findUnique>>>;

export type AdminGuard =
  | { ok: true; user: AdminUser }
  | { ok: false; response: NextResponse };

/**
 * 後台 API 的權限檢查，所有 `app/api/admin/**` 路由都要用這一支。
 * 先查登入狀態，再回資料庫查 isAdmin（不信任 session 裡的欄位）。
 *
 * 用法：
 *   const guard = await requireAdmin();
 *   if (!guard.ok) return guard.response;
 *
 * 未登入預設回 401 Unauthorized；已登入但不是管理員回 403 Forbidden。
 * 較早的主題、課程、資源路由把未登入也回 403，用 `anonymousStatus: 403` 保持原樣。
 */
export async function requireAdmin(
  options: { anonymousStatus?: 401 | 403 } = {},
): Promise<AdminGuard> {
  const session = await auth();
  if (!session?.user?.id) {
    return options.anonymousStatus === 403
      ? { ok: false, response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) }
      : { ok: false, response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  const user = await db.user.findUnique({ where: { id: parseInt(session.user.id) } });
  if (!user?.isAdmin) {
    return { ok: false, response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { ok: true, user };
}

/**
 * 頁面用：目前登入者是不是管理員。
 * 每次回資料庫查 isAdmin（不信任 session 裡的欄位）；未登入或查不到使用者都回 false。
 * API 路由不要用這支，API 一律用 requireAdmin。
 */
export async function isCurrentUserAdmin(): Promise<boolean> {
  const session = await auth();
  if (!session?.user?.id) return false;
  const user = await db.user.findUnique({ where: { id: parseInt(session.user.id) } });
  return user?.isAdmin === true;
}
