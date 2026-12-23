import Link from "next/link";
import type { ReactNode } from "react";
import { TwIcon, type TwIconName } from "@/components/ui/TwIcon";
import CityBar from "./CityBar";

// 8 個目標頁共用的頁首與區塊外框（原型外籍看護頁的版型）。頁面只餵資料：標題、說明句、圖示、各區內容。
// 每頁最外層要加 className="tw-page tw-goal"。頁首之後依序是本頁目錄、各區塊（GoalSec）、頁底入口、申請長照色帶。

/** 返回連結＋頁首色帶：圖示、一個 h1、一句說明、縣市按鈕。 */
export function GoalHead({
  back,
  icon,
  title,
  lead,
  cityNote = true,
  cityTel = false,
}: {
  back: { href: string; label: string };
  icon: TwIconName;
  title: string;
  lead: string;
  /** 選其他縣市時，在縣市按鈕下寫明只收錄雙北 */
  cityNote?: boolean;
  /** 選其他縣市時，再附撥打 1966 */
  cityTel?: boolean;
}) {
  return (
    <>
      <div className="tw-wrap">
        <Link href={back.href} className="tw-back">
          ‹ {back.label}
        </Link>
      </div>
      <header className="tw-ghero">
        <span className="tw-ico l" aria-hidden="true">
          <TwIcon name={icon} />
        </span>
        <h1>{title}</h1>
        <p>{lead}</p>
        <CityBar note={cityNote} tel={cityTel} />
      </header>
    </>
  );
}

/**
 * 一個區塊：圖示、h2、內容。奇數區白底、偶數區淺藍底（樣式用 :nth-of-type，所以各頁的區塊要是同一層的兄弟）。
 * id 是本頁目錄與進度條跳轉的位置；hid 是 h2 的 id；dataSection 給測試與說明卡頁找區塊用。
 */
export function GoalSec({
  id,
  hid,
  title,
  icon,
  dataSection,
  children,
}: {
  id?: string;
  hid: string;
  title: string;
  icon?: TwIconName;
  dataSection?: string;
  children: ReactNode;
}) {
  return (
    <section className="tw-sec" id={id} aria-labelledby={hid} data-section={dataSection}>
      <div className="tw-wrap">
        <div className="tw-sec-h">
          {icon && (
            <span className="tw-ico" aria-hidden="true">
              <TwIcon name={icon} />
            </span>
          )}
          <h2 id={hid}>{title}</h2>
        </div>
        {children}
      </div>
    </section>
  );
}
