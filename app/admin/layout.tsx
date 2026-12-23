import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { AdminChrome, type AdminTab } from "@/components/admin/AdminChrome";

const TABS: AdminTab[] = [
  { href: "/admin", label: "總覽", exact: true },
  { href: "/admin/users", label: "使用者" },
  { href: "/admin/modules", label: "課程管理" },
  { href: "/admin/resources", label: "照顧資源" },
  { href: "/admin/analytics", label: "數據分析" },
  { href: "/research", label: "研究助理後台" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const userId = parseInt(session.user.id);
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user?.isAdmin) redirect("/");

  return (
    <AdminChrome
      role="管理員"
      navLabel="管理員"
      tabs={TABS}
      actions={
        <>
          <Link href="/" className="adm-nav-link">
            回前台
          </Link>
          <form action="/api/auth/signout" method="POST">
            <button type="submit" className="adm-btn adm-btn--quiet">
              退出後台
            </button>
          </form>
        </>
      }
    >
      {children}
    </AdminChrome>
  );
}
