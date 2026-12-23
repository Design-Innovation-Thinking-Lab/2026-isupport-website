import type { Metadata } from "next";
import AllResourcesLink from "@/components/care/AllResourcesLink";
import ApplyBand from "@/components/care/ApplyBand";
import CareServices from "@/components/care/CareServices";
import { GoalHead } from "@/components/care/GoalShell";

export const metadata: Metadata = {
  title: "找人照顧家人",
  description: "依家人在哪裡被照顧，分成請人到家裡照顧、白天送到照顧單位、住進照顧機構三類，列出各項服務與怎麼申請。",
};

export default function CareGoalPage() {
  return (
    <div className="tw-page tw-goal">
      <GoalHead
        back={{ href: "/resources#confirmed", label: "照顧資源" }}
        icon="users"
        title="找人照顧家人"
        lead="到家裡照顧、白天送去、住機構、外籍看護。"
        cityTel
      />
      <CareServices />
      <AllResourcesLink />
      <ApplyBand />
    </div>
  );
}
