import type { Metadata } from "next";
import AllResourcesLink from "@/components/care/AllResourcesLink";
import ApplyBand from "@/components/care/ApplyBand";
import { GoalHead } from "@/components/care/GoalShell";
import WanderingGoal from "@/components/care/WanderingGoal";

export const metadata: Metadata = {
  title: "防走失",
  description: "家人走失時怎麼報案，以及預防走失手鍊、指紋捺印、衛星定位：怎麼申請、要準備什麼、打給誰。目前收錄臺北市與新北市。",
};

export default function WanderingPage() {
  return (
    <div className="tw-page tw-goal">
      <GoalHead
        back={{ href: "/resources#confirmed", label: "照顧資源" }}
        icon="pin"
        title="防走失"
        lead="預防走失手鍊、指紋捺印、衛星定位、走失時報案，選家人住的縣市就會列出怎麼申請。"
      />
      <WanderingGoal />
      <AllResourcesLink />
      <ApplyBand />
    </div>
  );
}
