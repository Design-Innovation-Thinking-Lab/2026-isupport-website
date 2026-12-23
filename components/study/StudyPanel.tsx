import Link from "next/link";

export type StudyPanelProps = {
  studyId: string;
  /** 最近一篇沒聽完的有聲書；沒有就 null */
  resume: { lessonId: number; title: string; positionSeconds: number } | null;
  completedLessons: number;
  totalLessons: number;
  resourcePagesViewed: number;
  posttestOpened: boolean;
  /** NEXT_PUBLIC_POSTTEST_FORM_URL，含 {studyId} 預留位置 */
  posttestUrlTemplate: string | undefined;
  /** NEXT_PUBLIC_RESEARCH_CONTACT */
  contactText: string | undefined;
};

export function formatPosition(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

/** 後測網址：只把 {studyId} 換成編號，不帶姓名電話。沒設定或沒有預留位置回 null。 */
export function posttestHref(template: string | undefined, studyId: string): string | null {
  if (!template || !template.includes("{studyId}")) return null;
  return template.split("{studyId}").join(encodeURIComponent(studyId));
}

/** 會員頁最上方、只給已綁定受測者看的區塊。 */
export default function StudyPanel(props: StudyPanelProps) {
  const href = props.posttestOpened ? posttestHref(props.posttestUrlTemplate, props.studyId) : null;
  return (
    <section className="tw-card" aria-labelledby="member-study-h">
      <div className="tw-mhd">
        <h2 id="member-study-h">我的研究參與</h2>
        <span className="tw-mmod">研究編號 {props.studyId}</span>
      </div>

      {props.resume && (
        <p>
          <Link href={`/lessons/${props.resume.lessonId}`} className="tw-btn">
            繼續聽〈{props.resume.title}〉：從 {formatPosition(props.resume.positionSeconds)} 繼續
          </Link>
        </p>
      )}

      <dl className="tw-dl">
        <div className="tw-dlrow">
          <dt>照顧指南</dt>
          <dd>已讀 {props.completedLessons} / {props.totalLessons} 篇</dd>
        </div>
        <div className="tw-dlrow">
          <dt>照顧資源</dt>
          <dd>看過 {props.resourcePagesViewed} 個頁面</dd>
        </div>
      </dl>

      {props.posttestOpened && (
        <div>
          <h3>後測問卷</h3>
          {href ? (
            <a href={href} target="_blank" rel="noopener noreferrer" className="tw-btn">
              填寫後測問卷
            </a>
          ) : (
            <p>後測問卷連結還沒準備好，請聯絡研究團隊。</p>
          )}
        </div>
      )}

      {props.contactText && <p className="care-muted">研究團隊聯絡方式：{props.contactText}</p>}
    </section>
  );
}
