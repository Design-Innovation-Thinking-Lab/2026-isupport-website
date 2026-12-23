import type { ReactNode } from "react";

/** 展開區：用原生的 details／summary，鍵盤與報讀軟體都能直接用；樣式在 globals.css 的 Care resources 段。 */
export default function Expand({
  title,
  sub,
  open,
  id,
  children,
}: {
  title: ReactNode;
  /** 標題下一行小字 */
  sub?: string;
  open?: boolean;
  id?: string;
  children: ReactNode;
}) {
  return (
    <details open={open} id={id}>
      <summary>
        {sub ? (
          <span>
            {title}
            <small>{sub}</small>
          </span>
        ) : (
          title
        )}
      </summary>
      <div className="care-d-body">{children}</div>
    </details>
  );
}
