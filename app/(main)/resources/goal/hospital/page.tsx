import type { Metadata } from "next";
import AllResourcesLink from "@/components/care/AllResourcesLink";
import ApplyBand from "@/components/care/ApplyBand";
import { GoalHead } from "@/components/care/GoalShell";
import HospitalGoal from "@/components/care/HospitalGoal";

export const metadata: Metadata = {
  title: "家人正在住院",
  description: "出院前請醫院協助申請長照：向誰詢問、怎麼開口、接下來會發生什麼。",
};

export default function HospitalGoalPage() {
  return (
    <div className="tw-page tw-goal">
      <GoalHead back={{ href: "/resources#confirmed", label: "照顧資源" }} icon="bed" title="家人正在住院" lead="出院前請醫院協助申請長照。" />
      <HospitalGoal />
      <AllResourcesLink />
      <ApplyBand />
    </div>
  );
}
