import type { ReactNode } from "react";

/**
 * 登入、註冊、忘記密碼、重設密碼、驗證信各頁共用的白色表單卡（新版 UI，樣式在 globals.css 的 .tw-auth*）。
 * 卡片最上面的標題是這一頁唯一的 h1；back 放在標題上方（返回上一頁按鈕）。
 */
export default function AuthCard({
  title,
  lead,
  back,
  wide = false,
  center = false,
  children,
}: {
  title: string;
  /** 標題下一行說明 */
  lead?: string;
  back?: ReactNode;
  wide?: boolean;
  /** 整張卡的文字置中（連結失效、驗證結果這類只有一段話的頁） */
  center?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="tw-authwrap">
      <div className={`tw-auth${wide ? " tw-wide" : ""}${center ? " tw-center" : ""}`}>
        {back}
        <h1>{title}</h1>
        {lead && <p className="tw-alead">{lead}</p>}
        {children}
      </div>
    </div>
  );
}
