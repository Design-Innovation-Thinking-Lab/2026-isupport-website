"use client";

import { GoalSec } from "./GoalShell";
import GoalToc from "./GoalToc";
import { GuideCard } from "./GuideSections";
import WanderingHelp from "./WanderingHelp";
import { useRegion } from "./useRegion";
import { WANDERING_GUIDE } from "@/lib/care/guide-wandering";
import { itemsFor } from "@/lib/care/guides";
import type { CityChoice } from "@/lib/care/region";

const LOST = WANDERING_GUIDE.find((s) => s.id === "lost")!;
const HOME = WANDERING_GUIDE.find((s) => s.id === "home")!;

/**
 * 防走失頁：縣市在頁首切換。先列「家人走失了」（追溯表第 20 項：臺北的報案與協尋電話；新北與其他縣市的報案規定），
 * 再列「可以先辦的事」：手鍊、指紋捺印、衛星定位（新北的衛星定位依 NOT_LISTED 不放），臺北另加在家預防走失（第 22 項）。地區和其他頁共用。
 */
export default function WanderingGoal() {
  const { region } = useRegion();
  const city: CityChoice = region.city ?? "taipei";
  const lost = itemsFor(LOST, city);
  const home = itemsFor(HOME, city);
  return (
    <>
      <div className="tw-wrap">
        <GoalToc
          items={[
            ...(lost.length > 0 ? [{ id: "w-lost", title: LOST.title }] : []),
            { id: "w-list", title: "可以先辦的事" },
          ]}
        />
      </div>
      {lost.length > 0 && (
        <GoalSec id="w-lost" hid="w-lost-h" title={LOST.title} icon="search">
          <div className="tw-cards">
            {lost.map((i) => (
              <GuideCard key={i.id} item={i} />
            ))}
          </div>
        </GoalSec>
      )}
      <GoalSec id="w-list" hid="w-list-h" title="可以先辦的事" icon="pin">
        <div className="tw-cards">
          <WanderingHelp city={city} withGps />
          {home.map((i) => (
            <GuideCard key={i.id} item={i} />
          ))}
        </div>
      </GoalSec>
    </>
  );
}
