import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import AudioPlayer from "@/components/layout/AudioPlayer";
import ScrollToTop from "@/components/layout/ScrollToTop";
import ResearchGate from "@/components/demographics/ResearchGate";
import EmailVerificationBanner from "@/components/layout/EmailVerificationBanner";
import PageViewTracker from "@/components/study/PageViewTracker";
import GaSessionEvents, { type GaSessionProps } from "@/components/analytics/GaSessionEvents";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { buildCareMenu } from "@/components/layout/care-menu-data";
import { RESEARCH_FLOW_ENABLED } from "@/lib/research";

// 展開選單的資料每次部署都一樣，算一次就好
const careMenu = buildCareMenu();

export default async function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  const userId = session?.user?.id ? parseInt(session.user.id) : null;

  const userLookup = userId
    ? await db.user.findUnique({ where: { id: userId } })
        .then((user: Awaited<ReturnType<typeof db.user.findUnique>>) => user
          ? { status: "found" as const, user }
          : { status: "absent" as const })
        .catch((error: unknown) => {
          console.error("Failed to load user for main layout", { userId, error });
          return { status: "failed" as const };
        })
    : { status: "signed-out" as const };

  const dbUser = userLookup.status === "found" ? userLookup.user : null;

  const navUser = userLookup.status === "failed"
    ? { emailAddress: null, phoneNumber: null, isAdmin: false }
    : dbUser
      ? { emailAddress: dbUser.emailAddress, phoneNumber: dbUser.phoneNumber, isAdmin: dbUser.isAdmin ?? false }
      : null;

  const showVerificationBanner = Boolean(dbUser?.emailAddress && !dbUser.emailVerifiedAt);

  const isSignedIn = userLookup.status === "found" || userLookup.status === "failed";

  // GA4：登入者的受測者屬性與 login／sign_up 事件（不帶任何個資）；查不到就不送
  let gaSession: GaSessionProps | null = null;
  if (dbUser && process.env.NEXT_PUBLIC_GA_ID) {
    try {
      const [participant, latestLogin] = await Promise.all([
        db.participant.findUnique({ where: { userId: dbUser.id }, select: { id: true } }),
        db.loginEvent.findFirst({ where: { userId: dbUser.id }, orderBy: { createdAt: "desc" }, select: { id: true, method: true, createdAt: true } }),
      ]);
      gaSession = {
        isParticipant: participant !== null,
        latestLogin: latestLogin ? { id: latestLogin.id, method: latestLogin.method, at: latestLogin.createdAt.toISOString() } : null,
        accountCreatedAt: dbUser.createdAt.toISOString(),
      };
    } catch (error) {
      console.error("Failed to load GA session data", { userId: dbUser.id, error });
    }
  }

  return (
    <>
      <ScrollToTop />
      {/* 已登入才回報頁面瀏覽（研究紀錄）；未登入的訪客不掛 */}
      {isSignedIn && <PageViewTracker />}
      {gaSession && <GaSessionEvents {...gaSession} />}
      <Navbar user={navUser} careMenu={careMenu} />
      {showVerificationBanner && <EmailVerificationBanner />}
      <main
        style={{
          flex: 1,
          padding: "2rem 0",
          paddingBottom: "80px",
        }}
      >
        {children}
      </main>
      <Footer isSignedIn={isSignedIn} />
      <AudioPlayer isSignedIn={isSignedIn} />
      {RESEARCH_FLOW_ENABLED && <ResearchGate />}
    </>
  );
}
