"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import "@/app/admin/admin.css";

export type AdminTab = {
  href: string;
  label: string;
  /** 網址以這些前綴開頭就算在這一頁；沒寫就只有 href 本身（含底下的子頁）。 */
  exact?: boolean;
};

/**
 * 兩個後台共用的外框：白色頂欄、品牌字加角色小標、分頁標籤（目前頁畫底線）。
 * 權限檢查在各自的 layout（伺服器端），這裡只負責呈現。
 * 右側的連結與登出表單由 layout 傳進來，登出的做法兩個後台各自沿用原本的。
 */
export function AdminChrome({
  role,
  navLabel,
  tabs,
  actions,
  children,
}: {
  role: string;
  navLabel: string;
  tabs: AdminTab[];
  actions: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "";
  const isCurrent = (tab: AdminTab) =>
    tab.exact ? pathname === tab.href : pathname === tab.href || pathname.startsWith(tab.href + "/");

  return (
    <div className="adm-root">
      <nav aria-label={navLabel} className="adm-nav">
        <div className="adm-nav-inner">
          <div className="adm-brand">
            <span className="adm-brand-name">TW iSupport</span>
            <span className="adm-brand-tag">{role}</span>
          </div>
          <div className="adm-tabs">
            {tabs.map((tab) => (
              <Link key={tab.href} href={tab.href} aria-current={isCurrent(tab) ? "page" : undefined} className="adm-tab">
                {tab.label}
              </Link>
            ))}
          </div>
          <div className="adm-nav-actions">{actions}</div>
        </div>
      </nav>
      <main className="adm-page">{children}</main>
    </div>
  );
}
