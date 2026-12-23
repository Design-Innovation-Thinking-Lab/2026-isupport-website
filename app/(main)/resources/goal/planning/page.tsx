import type { Metadata } from "next";
import AllResourcesLink from "@/components/care/AllResourcesLink";
import { GoalHead } from "@/components/care/GoalShell";
import GuideSections from "@/components/care/GuideSections";
import { PLANNING_SECTIONS } from "@/lib/care/guide-planning";

export const metadata: Metadata = {
  title: "預先安排",
  description: "監護與輔助宣告、預立醫療照護諮商、安寧緩和醫療意願書、居家安寧、意定監護、安養信託、以房養老。",
};

export default function PlanningGoalPage() {
  return (
    <div className="tw-page tw-goal">
      {/* 追溯表第 31 項：監護宣告移到第一區，頁首照新順序 */}
      <GoalHead back={{ href: "/resources#confirmed", label: "照顧資源" }} icon="file" title="預先安排" lead="監護與財產、醫療決定、安寧意願。" />
      <GuideSections sections={PLANNING_SECTIONS} idPrefix="planning" />
      <AllResourcesLink />
    </div>
  );
}
