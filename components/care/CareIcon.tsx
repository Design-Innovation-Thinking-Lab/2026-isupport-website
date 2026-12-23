import type { ReactNode } from "react";

// 圖示方塊：圖示路徑照 docs/prototypes/care-portal/layouts.html 的 ICONS；圖示一定搭配文字，所以對報讀軟體隱藏。
const ICONS: Record<string, ReactNode> = {
  search: (<><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>),
  home: (<><path d="M3 10.5 12 3l9 7.5V21H3z" /><path d="M9.5 21v-6h5v6" /></>),
  compass: (<><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></>),
  users: (<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5" /><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.8c2 .7 3.5 2.4 3.5 5.2" /></>),
  plus: (<><rect x="3.5" y="3.5" width="17" height="17" rx="3" /><path d="M12 8v8M8 12h8" /></>),
  coin: (<><circle cx="12" cy="12" r="9" /><path d="M12 6.5v11M15 9.5c-.6-1-1.7-1.6-3-1.6-1.7 0-3 .9-3 2.2 0 2.9 6 1.3 6 4.2 0 1.3-1.3 2.2-3 2.2-1.4 0-2.6-.6-3.2-1.6" /></>),
  pin: (<><path d="M20 10c0 6-8 11.5-8 11.5S4 16 4 10a8 8 0 0 1 16 0z" /><circle cx="12" cy="10" r="2.8" /></>),
  heart: (<path d="M12 20.5s-8-4.7-8-10.700A4.600 4.600 0 0 1 12 6.700a4.600 4.600 0 0 1 8 3.100c0 6-8 10.700-8 10.700z" />),
  file: (<><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></>),
};

export type CareIconName = "search" | "home" | "compass" | "users" | "plus" | "coin" | "pin" | "heart" | "file";
export type CareIconTone = "blue" | "green" | "amber";

export default function CareIcon({ name, tone = "blue" }: { name: CareIconName; tone?: CareIconTone }) {
  return (
    <span className={`care-ico${tone === "blue" ? "" : " " + tone}`} aria-hidden="true">
      <svg viewBox="0 0 24 24">{ICONS[name]}</svg>
    </span>
  );
}
