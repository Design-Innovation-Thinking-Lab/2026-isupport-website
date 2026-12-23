import { CARE_GOALS, MENU_GOAL_ORDER } from "@/components/care/care-goals";
import type { TwIconName } from "@/components/ui/TwIcon";
import { directoryServices, itemHref } from "@/lib/care/directory";
import type { CityChoice } from "@/lib/care/region";
import { TOPICS } from "@/lib/care/services";

/**
 * 導覽列「照顧資源」展開選單的資料。服務清單很大（lib/care/services.ts 約 85KB），
 * 所以在伺服器端先整理成名稱與網址再傳給導覽列，不把整份服務資料帶進每一頁的瀏覽器程式。
 * 選單右欄的服務依家人住的縣市不同（有些服務某縣市不放），三種縣市各備一份。
 */
export interface CareMenuTopic {
  label: string;
  icon: TwIconName;
  services: Record<CityChoice, Array<{ name: string; href: string }>>;
}

export interface CareMenu {
  goals: Array<{ title: string; href: string; icon: TwIconName }>;
  topics: CareMenuTopic[];
}

/** 選單裡的類別名稱：資料裡的「經濟補助」在選單與照顧資源頁都叫「錢與補助」（用語統一，研究者 11/16）。 */
const TOPIC_LABEL: Record<(typeof TOPICS)[number], { label: string; icon: TwIconName }> = {
  白天有人照顧: { label: "白天有人照顧", icon: "users" },
  讓自己喘口氣: { label: "讓自己喘口氣", icon: "heart" },
  出門就醫: { label: "出門就醫", icon: "compass" },
  輔具與居家改善: { label: "輔具與居家改善", icon: "home" },
  經濟補助: { label: "錢與補助", icon: "coin" },
  預防走失: { label: "預防走失", icon: "pin" },
  其他: { label: "其他", icon: "file" },
};

const CITIES: readonly CityChoice[] = ["taipei", "newtaipei", "other"];

export function buildCareMenu(): CareMenu {
  return {
    goals: MENU_GOAL_ORDER.map((k) => ({ title: CARE_GOALS[k].title, href: CARE_GOALS[k].href, icon: CARE_GOALS[k].icon })),
    topics: TOPICS.map((t) => ({
      ...TOPIC_LABEL[t],
      services: Object.fromEntries(
        CITIES.map((c) => [c, directoryServices(c).filter((s) => s.topic === t).map((s) => ({ name: s.name, href: itemHref(s.id) }))]),
      ) as CareMenuTopic["services"],
    })),
  };
}
