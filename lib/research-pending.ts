import { DEMOGRAPHICS_PROMPT_ENABLED, RESEARCH_FLOW_ENABLED } from "@/lib/research";

interface ResearchProfile {
  researchConsentGranted?: boolean | null;
  ageBracket?: string | null;
  gender?: string | null;
  educationLevel?: string | null;
  city?: string | null;
  occupation?: string | null;
}

// 研究流程（同意 → 人口學）一律先於導覽 tour：回傳 true 時，導覽要等 research:done 才顯示。
// 研究流程關閉時不會出現，也就不會設定 __researchDone，導覽直接顯示。
export function shouldWaitForResearch(profile: ResearchProfile): boolean {
  if (!RESEARCH_FLOW_ENABLED) return false;
  if ((window as unknown as { __researchDone?: boolean }).__researchDone) return false;
  return (
    profile.researchConsentGranted == null ||
    (DEMOGRAPHICS_PROMPT_ENABLED &&
      profile.researchConsentGranted === true &&
      (!profile.ageBracket ||
        !profile.gender ||
        !profile.educationLevel ||
        !profile.city ||
        !profile.occupation))
  );
}
