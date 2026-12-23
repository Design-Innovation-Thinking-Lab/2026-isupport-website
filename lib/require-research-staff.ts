import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

type StaffUser = NonNullable<Awaited<ReturnType<typeof db.user.findUnique>>>;

export type ResearchStaffGuard =
  | { ok: true; user: StaffUser }
  | { ok: false; response: NextResponse };

/** 這個使用者能不能進研究助理後台：管理員或研究助理。 */
export function isResearchStaffUser(
  user: { isAdmin?: boolean | null; isResearchStaff?: boolean | null } | null | undefined,
): boolean {
  return !!user && (user.isAdmin === true || user.isResearchStaff === true);
}

/**
 * 研究助理後台 API 的權限檢查，`app/api/research/**` 除了 `form-import`（改驗共用密鑰）都要用這一支。
 * 每次回資料庫查 isAdmin／isResearchStaff，不信任 session 裡的欄位。
 *
 * 用法：
 *   const guard = await requireResearchStaff();
 *   if (!guard.ok) return guard.response;
 *
 * 未登入回 401；已登入但既不是管理員也不是研究助理回 403。
 */
export async function requireResearchStaff(): Promise<ResearchStaffGuard> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  const user = await db.user.findUnique({ where: { id: parseInt(session.user.id) } });
  if (!user || !isResearchStaffUser(user)) {
    return { ok: false, response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { ok: true, user };
}
