import type { Metadata } from "next";
import Link from "next/link";
import AllResourcesLink from "@/components/care/AllResourcesLink";
import { GoalHead } from "@/components/care/GoalShell";
import GuideSections from "@/components/care/GuideSections";
import { SUPPORT_SECTIONS } from "@/lib/care/guide-support";

export const metadata: Metadata = {
  title: "照顧者的心理支持",
  description: "家庭照顧者關懷專線、安心專線、心理諮商、照顧技巧訓練與支持團體。目前收錄臺北市與新北市。",
};

export default function SupportGoalPage() {
  return (
    <div className="tw-page tw-goal">
      <GoalHead
        back={{ href: "/resources#confirmed", label: "照顧資源" }}
        icon="heart"
        title="照顧者的心理支持"
        lead="專線、心理諮商、照顧技巧訓練與支持團體。"
      />
      <GuideSections
        sections={SUPPORT_SECTIONS}
        idPrefix="support"
        tail={{
          id: "support-respite",
          title: "需要有人暫時接手照顧",
          icon: "clock",
          children: (
            <div className="tw-card tw-respite">
              <p>喘息服務在「找人照顧家人」頁。</p>
              <Link href="/resources/goal/care" className="care-btn">
                看喘息服務
              </Link>
            </div>
          ),
        }}
      />
      {/* 心理支持頁本身不放「照顧累了的時候」那一行 */}
      <AllResourcesLink carer={false} />
    </div>
  );
}
