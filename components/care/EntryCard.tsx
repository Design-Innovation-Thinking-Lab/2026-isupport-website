import Link from "next/link";
import CareIcon, { type CareIconName, type CareIconTone } from "./CareIcon";

interface EntryCardProps {
  href: string;
  icon: CareIconName;
  tone?: CareIconTone;
  title: string;
  desc: string;
  /** col：首頁的直式入口卡（電腦直式、手機橫式）；goal：已經確診六件事的卡片；row：橫式一列 */
  variant?: "col" | "goal" | "row";
  /** col 卡電腦版右下角的動詞（手機版改成右邊的箭頭） */
  moreLabel?: string;
}

/** 入口卡、目標卡：整張卡是一個連結，圖示和文字一起，點哪裡都去同一個地方。 */
export default function EntryCard({ href, icon, tone, title, desc, variant = "row", moreLabel }: EntryCardProps) {
  const cls = variant === "col" ? "care-card care-card--col" : variant === "goal" ? "care-card care-card--goal" : "care-card";
  return (
    <Link href={href} className={cls}>
      <CareIcon name={icon} tone={tone} />
      <div>
        <strong>{title}</strong>
        <span className="care-d">{desc}</span>
      </div>
      <b className="care-go" aria-hidden="true">→</b>
      {moreLabel && <span className="care-more" aria-hidden="true">{moreLabel}</span>}
    </Link>
  );
}
