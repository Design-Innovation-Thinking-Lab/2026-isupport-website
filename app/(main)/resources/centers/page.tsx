import type { Metadata } from "next";
import Link from "next/link";
import CentersList from "@/components/care/CentersList";
import CityBar from "@/components/care/CityBar";
import { TwIcon } from "@/components/ui/TwIcon";

export const metadata: Metadata = {
  title: "失智共照中心名單",
  description: "臺北市、新北市的失智共照中心，依行政區列出電話與路線；附全台共照中心地圖。",
};

export default function CentersPage() {
  return (
    <div className="tw-page tw-goal tw-centers">
      <div className="tw-wrap">
        <Link href="/resources/goal/diagnosis" className="care-back tw-back">
          ← 確認是不是失智
        </Link>
      </div>
      <header className="tw-ghero">
        <span className="tw-ico l" aria-hidden="true">
          <TwIcon name="search" />
        </span>
        <h1>失智共照中心名單</h1>
        <p>還沒確診也可以找失智共照中心。</p>
        {/* 其他縣市的說明與撥打 1966 在名單區寫一次 */}
        <CityBar note={false} />
      </header>
      <div className="tw-wrap tw-rbody">
        <CentersList />
      </div>
    </div>
  );
}
