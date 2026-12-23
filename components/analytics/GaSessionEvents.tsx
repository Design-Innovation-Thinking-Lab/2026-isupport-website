"use client";

import { useEffect } from "react";
import { setParticipantProperty, trackEvent } from "@/lib/analytics/events";

const REPORTED_KEY = "ga_last_login_event";
const SIGN_UP_WINDOW_MS = 10 * 60 * 1000;

export type GaSessionProps = {
  isParticipant: boolean;
  /** 最新一筆登入紀錄；沒有就 null */
  latestLogin: { id: number; method: string; at: string } | null;
  /** 帳號建立時間（ISO） */
  accountCreatedAt: string;
};

// localStorage 被瀏覽器擋掉時改用 cookie 記錄，避免每次重新整理都重送 login
function readCookie(): string | null {
  const m = document.cookie.match(new RegExp(`(?:^|; )${REPORTED_KEY}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

function readReported(): string | null {
  try {
    const v = window.localStorage.getItem(REPORTED_KEY);
    if (v) return v;
  } catch {
    // 改讀 cookie
  }
  return readCookie();
}

function writeReported(id: string) {
  try {
    window.localStorage.setItem(REPORTED_KEY, id);
  } catch {
    // 改寫 cookie
  }
  try {
    document.cookie = `${REPORTED_KEY}=${encodeURIComponent(id)}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {
    // 兩者都存不了：最多重送，不影響頁面
  }
}

/**
 * 登入者每次載入頁面：設使用者屬性 participant；最新一筆登入紀錄還沒送過就送 login，
 * 帳號是在那次登入前 10 分鐘內建立的再送 sign_up。每筆登入只送一次（記在 localStorage）。
 */
export default function GaSessionEvents({ isParticipant, latestLogin, accountCreatedAt }: GaSessionProps) {
  useEffect(() => {
    setParticipantProperty(isParticipant);
    if (!latestLogin) return;
    const id = String(latestLogin.id);
    if (readReported() === id) return;
    writeReported(id);
    trackEvent("login", { method: latestLogin.method });
    const created = new Date(accountCreatedAt).getTime();
    const loginAt = new Date(latestLogin.at).getTime();
    if (loginAt - created >= 0 && loginAt - created <= SIGN_UP_WINDOW_MS) {
      trackEvent("sign_up", { method: latestLogin.method });
    }
  }, [isParticipant, latestLogin, accountCreatedAt]);
  return null;
}
