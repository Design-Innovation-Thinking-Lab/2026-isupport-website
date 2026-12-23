import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { buildCareMenu } from "@/components/layout/care-menu-data";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

// 展開選單的資料每次部署都一樣，算一次就好（和 (main)/layout.tsx 同一份）
const careMenu = buildCareMenu();

/**
 * 登入、註冊、忘記密碼、重設密碼、驗證信各頁：用全站導覽列與頁尾（研究者 2026-11-18 定案）。
 * 已登入的人點進這幾頁時，導覽列照樣顯示登入狀態；查不到使用者（資料庫連不上）就當作沒登入，頁面本身照常可用。
 */
export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  const userId = session?.user?.id ? parseInt(session.user.id) : null;
  const dbUser = userId
    ? await db.user.findUnique({ where: { id: userId } }).catch(() => null)
    : null;
  const navUser = dbUser
    ? { emailAddress: dbUser.emailAddress, phoneNumber: dbUser.phoneNumber, isAdmin: dbUser.isAdmin ?? false }
    : null;

  return (
    <>
      <Navbar user={navUser} careMenu={careMenu} />
      <main className="tw-authmain">{children}</main>
      <Footer isSignedIn={navUser !== null} />
    </>
  );
}
