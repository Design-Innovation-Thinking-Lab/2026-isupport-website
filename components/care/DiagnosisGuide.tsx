"use client";

import { GuideList } from "./GuideSections";
import { useRegion } from "./useRegion";
import { DIAGNOSIS_GUIDE } from "@/lib/care/guide-diagnosis";
import type { CityChoice } from "@/lib/care/region";

/**
 * 確認失智頁上方的說明卡（掛哪一科、簡易辨識問卷、家人不肯看醫生、關懷專線）。
 * 城市取自這次瀏覽選的地區，沒選時當臺北市；新北市沒有科別說明，只顯示新北市與全國的卡。
 */
export default function DiagnosisGuide() {
  const { region, ready } = useRegion();
  // 還沒讀到地區前只列全國通用的卡（useRegion 的約定）
  const city: CityChoice | null = ready ? (region.city ?? "taipei") : null;
  return <GuideList sections={DIAGNOSIS_GUIDE} city={city} idPrefix="dx" />;
}
