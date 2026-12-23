// 判斷題的答案與地區存在 sessionStorage：重新整理還在，關掉分頁就清掉（breadboard「中斷後重返」，研究者 2026-11-09 決定）。
// 答案含確診、住院等健康資訊，家裡常共用裝置，所以不用 localStorage。
import { parseFrom, type CheckAnswers, type CheckFrom, type Region } from "./check";
import { isCityChoice } from "./region";

export const CHECK_KEY = "care.check.v1";
export const REGION_KEY = "care.region.v1";

export interface CheckState {
  from: CheckFrom;
  answers: CheckAnswers;
}

function read(key: string): unknown {
  try {
    const raw = window.sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 瀏覽器不讓存（例如隱私模式）：這次瀏覽的答案只留在畫面上，不影響回答
  }
}

export function loadCheck(): CheckState | null {
  const v = read(CHECK_KEY) as { from?: string; answers?: CheckAnswers } | null;
  if (!v || typeof v !== "object" || !v.answers || typeof v.answers !== "object") return null;
  return { from: parseFrom(v.from), answers: v.answers };
}
export const saveCheck = (s: CheckState): void => write(CHECK_KEY, s);

export function loadRegion(): Region {
  const v = read(REGION_KEY) as Region | null;
  if (!v || typeof v !== "object" || !isCityChoice(v.city)) return {};
  return { city: v.city, ...(typeof v.district === "string" && v.district && v.city !== "other" ? { district: v.district } : {}) };
}
export const saveRegion = (r: Region): void => write(REGION_KEY, r);
