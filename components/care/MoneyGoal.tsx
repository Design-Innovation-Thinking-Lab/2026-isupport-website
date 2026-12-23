"use client";

import AidCalculator from "./AidCalculator";
import { ServiceItem } from "./CareServices";
import { GoalSec } from "./GoalShell";
import GoalToc from "./GoalToc";
import { GuideCard } from "./GuideSections";
import { useRegion } from "./useRegion";
import { MONEY_GUIDE } from "@/lib/care/guide-money";
import { itemsFor } from "@/lib/care/guides";
import type { CityChoice } from "@/lib/care/region";
import { getService } from "@/lib/care/services";

/** 其他補助：特別照顧津貼、身心障礙證明、輔具補助（長照輔具、身障輔具），一項一張。 */
export const AID_IDS = ["special_allowance", "disability_cert", "aids_ltc", "aids_disability"] as const;

/**
 * 其他縣市不放的項目：特別照顧津貼的一句說明寫的是臺北市的做法（居家服務機構每月到家督導），
 * 其他縣市沒有可以替換的全國通用句，整張拿掉，不自己寫新句子。
 */
export const AID_IDS_OTHER: readonly string[] = ["disability_cert", "aids_ltc", "aids_disability"];

/**
 * 錢與補助：縣市在頁首切換，直接顯示長照補助試算與其他補助，不先問任何問題。
 * 「其他補助」先列 services.ts 的四項，再接追溯表 11/18 加的卡（lib/care/guide-money.ts，依縣市篩過）：
 * 臺北市二手輔具免費借用、住宿式機構補助（三個縣市都有）、臺北市住院期間的臨時看護補助。
 */
export default function MoneyGoal() {
  const { region } = useRegion();
  const city: CityChoice = region.city ?? "taipei";
  const ids = city === "other" ? AID_IDS_OTHER : AID_IDS;
  const extra = MONEY_GUIDE.flatMap((s) => itemsFor(s, city));

  return (
    <>
      <div className="tw-wrap">
        <GoalToc
          items={[
            { id: "m-calc", title: "長照補助試算" },
            { id: "m-aid", title: "其他補助" },
          ]}
        />
      </div>

      <AidCalculator />

      <GoalSec id="m-aid" hid="m-aid-h" title="其他補助" icon="file">
        <div className="tw-cards">
          {ids.map((id) => {
            const s = getService(id);
            return s ? (
              <div key={id} className="tw-card" data-aid={id}>
                <ServiceItem service={s} city={city} />
              </div>
            ) : null;
          })}
          {extra.map((i) => (
            <div key={i.id} className="tw-card" data-aid={i.id}>
              <GuideCard item={i} />
            </div>
          ))}
        </div>
      </GoalSec>
    </>
  );
}
