// 所有用說明卡（GuideSection）寫的內容，集中登記在這裡，guides.test.ts 逐句核對出處。
// 新增一頁或一個區塊：在 lib/care/guide-<名稱>.ts 匯出 GuideSection[]，再加進 GUIDE_PAGES。
import { DIAGNOSIS_GUIDE } from "./guide-diagnosis";
import { FOREIGN_GUIDE } from "./guide-foreign";
import { MONEY_GUIDE } from "./guide-money";
import { PLANNING_SECTIONS } from "./guide-planning";
import { SUPPORT_SECTIONS } from "./guide-support";
import { RESIDENTIAL_GUIDE } from "./guide-residential";
import { WANDERING_GUIDE } from "./guide-wandering";
import type { GuideSection } from "./guides";

export const GUIDE_PAGES: Record<string, readonly GuideSection[]> = {
  foreign: FOREIGN_GUIDE,
  diagnosis: DIAGNOSIS_GUIDE,
  residential: RESIDENTIAL_GUIDE,
  support: SUPPORT_SECTIONS,
  planning: PLANNING_SECTIONS,
  money: MONEY_GUIDE,
  wandering: WANDERING_GUIDE,
};
