"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** 管理員把使用者設為研究助理（可進 /research 看受測者名單與電話紀錄）或取消。 */
export function ResearchStaffToggle({
  userId,
  isResearchStaff,
}: {
  userId: number;
  isResearchStaff: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleToggle() {
    const next = !isResearchStaff;
    const message = next
      ? "確定要把這個帳號設為研究助理嗎？研究助理看得到受測者的姓名與電話。"
      : "確定要取消這個帳號的研究助理身分嗎？";
    if (!confirm(message)) return;

    setPending(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/users/${userId}/research-staff`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isResearchStaff: next }),
      });
      if (!response.ok) throw new Error("更新研究助理身分失敗");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "更新研究助理身分失敗");
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleToggle}
        disabled={pending}
        className={isResearchStaff ? "adm-btn adm-btn--quiet" : "adm-btn adm-btn--ghost"}
      >
        {pending ? "處理中…" : isResearchStaff ? "取消研究助理" : "設為研究助理"}
      </button>
      {error && (
        <p role="alert" className="adm-notice adm-notice--error adm-notice--small">
          {error}
        </p>
      )}
    </div>
  );
}
