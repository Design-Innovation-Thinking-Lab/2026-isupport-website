"use client";

import Link from "next/link";
import DiagnosisGuide from "./DiagnosisGuide";
import DiagnosisUnits from "./DiagnosisUnits";
import GoalToc from "./GoalToc";
import { useRegion } from "./useRegion";
import { DIAGNOSIS_GUIDE } from "@/lib/care/guide-diagnosis";
import { itemsFor } from "@/lib/care/guides";
import type { CityChoice } from "@/lib/care/region";

/**
 * 確認失智頁本體：本頁目錄（這個縣市看得到的說明區塊加「附近的失智共照中心」）、說明卡、共照中心、頁底兩個去處。
 * 縣市在頁首切換；說明區塊依縣市有沒有卡決定出不出現，和 DiagnosisGuide 同一套規則。
 */
export default function DiagnosisGoal() {
  const { region, ready } = useRegion();
  const city: CityChoice | null = ready ? (region.city ?? "taipei") : null;
  const toc = [
    ...DIAGNOSIS_GUIDE.filter((s) => itemsFor(s, city).length > 0).map((s) => ({ id: `dx-${s.id}`, title: s.title })),
    { id: "g-units", title: "附近的失智共照中心" },
  ];
  return (
    <>
      <div className="tw-wrap">
        <GoalToc items={toc} />
      </div>
      <DiagnosisGuide />
      <DiagnosisUnits />
      <div className="tw-wrap tw-pair">
        <section className="tw-card" aria-labelledby="g-learn-h">
          <h2 id="g-learn-h">想多了解失智症</h2>
          <p>看照顧指南的影片、有聲書與文章。</p>
          <Link href="/modules" className="care-btn ghost">
            查看照顧指南 →
          </Link>
        </section>
        <section className="tw-card" aria-labelledby="g-done-h">
          <h2 id="g-done-h">已經確診了</h2>
          <p>看找人照顧、補助、防走失等資源。</p>
          <Link href="/resources#confirmed" className="care-btn ghost">
            看需要哪些幫助 →
          </Link>
        </section>
      </div>
    </>
  );
}
