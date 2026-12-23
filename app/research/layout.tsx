import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { auth, signOut } from "@/lib/auth";
import { db } from "@/lib/db";
import { isResearchStaffUser } from "@/lib/require-research-staff";
import { AdminChrome, type AdminTab } from "@/components/admin/AdminChrome";

export const metadata: Metadata = { title: "研究助理後台" };

const TABS: AdminTab[] = [{ href: "/research", label: "受測者追蹤" }];

/**
 * 研究助理後台的頁面守門：未登入導去登入頁；已登入但既不是管理員也不是研究助理導回首頁。
 * 每次都回資料庫查權限，不信任登入憑證裡的欄位。
 */
export default async function ResearchLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const user = await db.user.findUnique({ where: { id: parseInt(session.user.id) } });
  if (!isResearchStaffUser(user)) redirect("/");

  return (
    <AdminChrome
      role="研究助理"
      navLabel="研究助理"
      tabs={TABS}
      actions={
        <>
          <Link href="/" className="adm-nav-link">
            回到網站
          </Link>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/" });
            }}
          >
            <button type="submit" className="adm-btn adm-btn--quiet">
              登出
            </button>
          </form>
        </>
      }
    >
      {children}
    </AdminChrome>
  );
}
