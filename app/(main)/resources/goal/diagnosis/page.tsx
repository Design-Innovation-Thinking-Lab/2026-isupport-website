import type { Metadata } from "next";
import AllResourcesLink from "@/components/care/AllResourcesLink";
import DiagnosisGoal from "@/components/care/DiagnosisGoal";
import { GoalHead } from "@/components/care/GoalShell";

export const metadata: Metadata = {
  title: "確認是不是失智",
  description: "還沒確診也可以找失智共照中心。選縣市與行政區，列出附近的失智共照中心。",
};

export default function DiagnosisPage() {
  return (
    <div className="tw-page tw-goal">
      <GoalHead back={{ href: "/resources", label: "照顧資源" }} icon="search" title="確認是不是失智" lead="還沒確診也可以找失智共照中心。" cityNote={false} />
      <DiagnosisGoal />
      {/* 這一頁沒有「看全部照顧資源」，只放第二行 */}
      <AllResourcesLink all={false} />
    </div>
  );
}
