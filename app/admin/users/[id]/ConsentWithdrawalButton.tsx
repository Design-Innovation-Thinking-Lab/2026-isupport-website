"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ConsentWithdrawalButton({
  userId,
  declined,
}: {
  userId: number;
  declined: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleWithdrawal() {
    if (!confirm("確定要將此使用者的研究同意狀態改為婉拒嗎？")) return;

    setPending(true);
    setError(null);

    try {
      const response = await fetch(`/api/admin/users/${userId}/consent`, {
        method: "PATCH",
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error ?? "更新研究同意狀態失敗");
      }

      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "更新研究同意狀態失敗");
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleWithdrawal}
        disabled={declined || pending}
        className="adm-btn adm-btn--danger"
      >
        {declined ? "已婉拒" : pending ? "處理中…" : "標記為婉拒"}
      </button>
      {error && (
        <p role="alert" className="adm-notice adm-notice--error adm-notice--small">
          {error}
        </p>
      )}
    </div>
  );
}
