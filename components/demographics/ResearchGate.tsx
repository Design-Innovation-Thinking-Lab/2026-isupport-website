import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { DEMOGRAPHICS_PROMPT_ENABLED } from "@/lib/research";
import ResearchOnboarding from "./ResearchOnboarding";

// Server 元件：判定是否需要顯示研究流程（同意 → 人口學三題）。
// 婉拒者永遠靜音；同意後直接接著問三題，無需完成課程。
// 研究流程一律先於既有導覽 tour（由 client 端 research:done 事件協調）。
export default async function ResearchGate() {
  const session = await auth();
  if (!session?.user?.id) return null;

  const userId = parseInt(session.user.id);
  const profile = await db.profile
    .findUnique({
      where: { userId },
      select: {
        researchConsentGranted: true,
        ageBracket: true,
        gender: true,
        educationLevel: true,
        city: true,
        occupation: true,
      },
    })
    .catch(() => null);

  // 婉拒者 → 永不顯示。
  if (profile?.researchConsentGranted === false) return null;

  const demographicsIncomplete =
    !profile?.ageBracket ||
    !profile?.gender ||
    !profile?.educationLevel ||
    !profile?.city ||
    !profile?.occupation;

  // 需顯示：尚未回應同意，或已同意但人口學未填齊（人口學問題開啟時才算）。
  const pending =
    profile?.researchConsentGranted == null ||
    (DEMOGRAPHICS_PROMPT_ENABLED && demographicsIncomplete);
  if (!pending) return null;

  return (
    <ResearchOnboarding
      consentGranted={profile?.researchConsentGranted ?? null}
      initial={{
        ageBracket: profile?.ageBracket ?? null,
        gender: profile?.gender ?? null,
        educationLevel: profile?.educationLevel ?? null,
        city: profile?.city ?? null,
        occupation: profile?.occupation ?? null,
      }}
    />
  );
}
