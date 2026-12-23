import type { Metadata } from "next";
import { Suspense } from "react";
import CheckFlow from "@/components/care/CheckFlow";
import { TwIcon } from "@/components/ui/TwIcon";

export const metadata: Metadata = {
  title: "回答幾題，找出下一步",
  description: "回答幾個問題，看家人現在可以做的下一步，以及能不能申請長照。",
};

export default function CheckPage() {
  return (
    <div className="tw-page tw-goal tw-check">
      <header className="tw-qhead">
        <span className="tw-ico" aria-hidden="true">
          <TwIcon name="check" />
        </span>
        <h1>回答幾題，找出下一步</h1>
      </header>
      <div className="tw-wrap tw-cwrap">
        <Suspense fallback={<p className="care-muted" role="status">正在載入題目…</p>}>
          <CheckFlow />
        </Suspense>
      </div>
    </div>
  );
}
