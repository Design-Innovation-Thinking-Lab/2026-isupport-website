import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import LineLoginForm from "@/components/auth/LineLoginForm";
import JoinForm from "@/components/study/JoinForm";

export const metadata: Metadata = { title: "加入研究" };

/**
 * 收案入口（紙本同意書上的 QR 連到這裡）。
 * 未登入：LINE 登入後回到這頁。已登入：輸入研究編號與電話末 3 碼綁定帳號（線上同意由 (main) 版面的 ResearchGate 先處理）。
 * 已綁定：直接到會員頁。
 */
export default async function JoinPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await auth();
  const { error } = await searchParams;

  if (!session?.user?.id) {
    return (
      <div className="tw-page tw-goal">
        <div className="tw-wrap tw-rbody">
          <section className="tw-card" aria-labelledby="join-h">
            <h1 id="join-h">加入研究</h1>
            <p>請先用 LINE 登入，接著輸入研究團隊給您的研究編號。</p>
            {error === "line_not_configured" && (
              <p role="alert">LINE 登入暫時無法使用，請聯絡研究團隊。</p>
            )}
            <LineLoginForm target="join" label="使用 LINE 登入" className="tw-fbtn tw-lineapp" />
          </section>
        </div>
      </div>
    );
  }

  const userId = parseInt(session.user.id);
  const bound = await db.participant.findUnique({ where: { userId }, select: { id: true } });
  if (bound) redirect("/member");

  // 按過「暫不參與」的人：版面的同意視窗不會再出現，所以在這頁給重新閱讀研究說明的入口。
  // 查不到時當作沒婉拒，送出時伺服器仍會以資料庫為準擋下（consent_required）。
  const profile = await db.profile
    .findUnique({ where: { userId }, select: { researchConsentGranted: true } })
    .catch(() => null);

  return (
    <div className="tw-page tw-goal">
      <div className="tw-wrap tw-rbody">
        <section className="tw-card" aria-labelledby="join-h">
          <h1 id="join-h">加入研究</h1>
          <p>請輸入紙本資料上的研究編號，以及您填寫的聯絡電話最後 3 碼。</p>
          <JoinForm consentDeclined={profile?.researchConsentGranted === false} />
        </section>
      </div>
    </div>
  );
}
