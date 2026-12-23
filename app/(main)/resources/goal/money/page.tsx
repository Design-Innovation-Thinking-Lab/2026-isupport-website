import type { Metadata } from "next";
import AllResourcesLink from "@/components/care/AllResourcesLink";
import ApplyBand from "@/components/care/ApplyBand";
import { GoalHead } from "@/components/care/GoalShell";
import MoneyGoal from "@/components/care/MoneyGoal";

export const metadata: Metadata = {
  title: "錢與補助",
  description: "長照補助試算、特別照顧津貼、身心障礙證明、輔具補助。目前收錄臺北市與新北市。",
};

export default function MoneyGoalPage() {
  return (
    <div className="tw-page tw-goal">
      <GoalHead back={{ href: "/resources#confirmed", label: "照顧資源" }} icon="coin" title="錢與補助" lead="補助試算、津貼、輔具。" cityTel />
      <MoneyGoal />
      <AllResourcesLink />
      <ApplyBand />
    </div>
  );
}
