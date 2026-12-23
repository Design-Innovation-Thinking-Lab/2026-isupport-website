"use client";

import { useRef, useState } from "react";
import LogoutFeedbackModal from "@/components/feedback/LogoutFeedbackModal";

type LogoutButtonProps = {
  action: () => Promise<void>;
  className?: string;
  style?: React.CSSProperties;
};

export default function LogoutButton({ action, className, style }: LogoutButtonProps) {
  const [showLogoutFeedback, setShowLogoutFeedback] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  function resolveLogoutFeedback() {
    setShowLogoutFeedback(false);
    formRef.current?.requestSubmit();
  }

  return (
    <>
      <LogoutFeedbackModal open={showLogoutFeedback} onResolve={resolveLogoutFeedback} />
      <form ref={formRef} action={action}>
        <button type="button" className={className} style={style} onClick={() => setShowLogoutFeedback(true)}>
          登出
        </button>
      </form>
    </>
  );
}
