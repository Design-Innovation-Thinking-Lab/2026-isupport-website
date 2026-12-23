import type { Metadata } from "next";
import AllResourcesLink from "@/components/care/AllResourcesLink";
import ApplyBand from "@/components/care/ApplyBand";
import { GoalHead } from "@/components/care/GoalShell";
import GuideSections from "@/components/care/GuideSections";
import { FOREIGN_GUIDE } from "@/lib/care/guide-foreign";

export const metadata: Metadata = {
  title: "聘僱外籍看護",
  description: "聘僱外籍看護的資格、怎麼申請、要等多久、要付哪些費用，以及等待期間或看護休假時可以用的長照服務。目前收錄臺北市與新北市。",
};

export default function ForeignGoalPage() {
  return (
    <div className="tw-page tw-goal">
      <GoalHead
        back={{ href: "/resources/goal/care", label: "找人照顧家人" }}
        icon="globe"
        title="聘僱外籍看護"
        lead="資格、申請步驟、等待天數、費用，以及等待期間可以用的服務。"
      />
      <GuideSections sections={FOREIGN_GUIDE} idPrefix="foreign" />
      <AllResourcesLink />
      <ApplyBand />
    </div>
  );
}
