import Link from "next/link";
import { isCurrentUserAdmin } from "@/lib/require-admin";
import { countPublishedLessons } from "@/lib/research/lessons";
import { statusLabel } from "@/lib/research/labels";
import { buildFollowUps, getParticipantRows, isIdle, isLowUsage, type ParticipantRow } from "@/lib/research/participants";
import { STUDY_GROUP_LABEL, STUDY_GROUP_VALUES, studyGroupLabel, type StudyGroupValue } from "@/lib/research/study-group";
import { hasStudyIdConflict } from "@/lib/research/study-id-conflict";
import { DAY_MS, formatTaipeiDateTime, taipeiDateKey } from "@/lib/research/time";

const EXPORTS = [
  { kind: "participants", label: "受測者名單" },
  { kind: "contacts", label: "電話紀錄" },
  { kind: "learning-events", label: "收聽紀錄" },
  { kind: "quiz-responses", label: "測驗作答" },
  { kind: "page-views", label: "頁面瀏覽" },
  { kind: "logins", label: "登入紀錄" },
] as const;

/** 名單上方的篩選：網址參數 ?filter=，伺服器端過濾。三組待辦的判定用 lib/research/participants 的 buildFollowUps。 */
const FILTERS = [
  { id: "all", label: "全部" },
  { id: "call", label: "今天要打電話" },
  { id: "unbound", label: "還沒綁定帳號" },
  { id: "inactive", label: "超過 7 天沒上線" },
  { id: "lowuse", label: "近 7 天用不到 2 天" },
] as const;
type FilterId = (typeof FILTERS)[number]["id"];

function parseFilter(value: string | string[] | undefined): FilterId {
  const first = Array.isArray(value) ? value[0] : value;
  return FILTERS.find((f) => f.id === first)?.id ?? "all";
}

/** 名單上方第二排的組別篩選：網址參數 ?group=，可和 ?filter= 一起用。 */
const GROUP_FILTERS = [
  { id: "all", label: "全部" },
  ...STUDY_GROUP_VALUES.map((id) => ({ id, label: STUDY_GROUP_LABEL[id] })),
] as const;
type GroupId = (typeof GROUP_FILTERS)[number]["id"];

function parseGroup(value: string | string[] | undefined): GroupId {
  const first = Array.isArray(value) ? value[0] : value;
  return GROUP_FILTERS.find((g) => g.id === first)?.id ?? "all";
}

const listHref = (filter: FilterId, group: GroupId) => {
  const params = new URLSearchParams();
  if (filter !== "all") params.set("filter", filter);
  if (group !== "all") params.set("group", group);
  const query = params.toString();
  return query ? `/research?${query}` : "/research";
};

const GROUP_PILL: Record<StudyGroupValue, string> = {
  intervention: "adm-pill--ok",
  waitlist: "adm-pill--info",
};

/** 「M/D」，給「等待中，M/D 開始」用。 */
const monthDay = (key: string) => `${Number(key.slice(5, 7))}/${Number(key.slice(8, 10))}`;

const STATUS_PILL: Record<string, string> = {
  enrolled: "adm-pill--ok",
  completed: "adm-pill--info",
  withdrawn: "adm-pill--off",
};

const timeOrDash = (d: Date | null) => (d ? formatTaipeiDateTime(d) : "—");
const dateOrDash = (d: Date | null) => (d ? taipeiDateKey(d) : "—");

/** 台北日期相差幾天：今天、昨天、N 天前。 */
function relativeDay(d: Date, now: Date): string {
  const n = Math.round((Date.parse(taipeiDateKey(now)) - Date.parse(taipeiDateKey(d))) / DAY_MS);
  if (n <= 0) return "今天";
  if (n === 1) return "昨天";
  return `${n} 天前`;
}

/** 已讀篇數的分母：已發布單元的課堂總數（定義和會員頁共用 lib/research/lessons.ts）。查不到就回 null，名單只顯示數字。 */
async function publishedLessonTotal(): Promise<number | null> {
  try {
    const total = await countPublishedLessons();
    return total > 0 ? total : null;
  } catch {
    return null;
  }
}

function Kpi({ label, value }: { label: string; value: number }) {
  return (
    <div className="adm-kpi">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export default async function ResearchHomePage({
  searchParams,
}: {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const filter = parseFilter(params?.filter);
  const group = parseGroup(params?.group);
  const now = new Date();
  // 下載資料只給管理員：研究助理看不到這一區，匯出 API 也會擋（回 403）
  const [allRows, totalLessons, isAdmin] = await Promise.all([getParticipantRows(now), publishedLessonTotal(), isCurrentUserAdmin()]);
  // 先依組別縮小名單，狀態篩選的人數與列表都在這份名單上算
  const scoped = group === "all" ? allRows : allRows.filter((r) => r.studyGroup === group);
  const { callsDue, notBound, inactive, lowUsage } = buildFollowUps(scoped, now);

  const groups: Record<FilterId, ParticipantRow[]> = {
    all: scoped,
    call: callsDue,
    unbound: notBound,
    inactive,
    lowuse: lowUsage,
  };
  const rows = groups[filter];
  const dueIds = new Set(callsDue.map((r) => r.id));
  const inactiveIds = new Set(inactive.map((r) => r.id));

  const boundCount = allRows.filter((r) => r.bound).length;
  const posttestDoneCount = allRows.filter((r) => r.posttestDoneAt !== null).length;

  return (
    <>
      <header className="adm-head">
        <div>
          <h1 className="adm-title">受測者追蹤</h1>
          <p className="adm-muted">共 {allRows.length} 位</p>
        </div>
      </header>

      <div className="adm-kpis" role="group" aria-label="目前人數">
        <Kpi label="受測者總數" value={allRows.length} />
        <Kpi label="已綁定帳號" value={boundCount} />
        <Kpi label="後測已完成" value={posttestDoneCount} />
      </div>

      <section aria-labelledby="list-title" className="adm-stack">
        <h2 id="list-title" className="adm-h2">
          受測者名單
        </h2>
        <div className="adm-filters" role="group" aria-label="篩選受測者">
          {FILTERS.map((f) => (
            <Link key={f.id} href={listHref(f.id, group)} aria-current={filter === f.id ? "true" : undefined} className="adm-filter">
              {f.label}
              <span className="adm-filter-count">{groups[f.id].length}</span>
            </Link>
          ))}
        </div>
        <div className="adm-filters" role="group" aria-label="篩選組別">
          {GROUP_FILTERS.map((g) => (
            <Link key={g.id} href={listHref(filter, g.id)} aria-current={group === g.id ? "true" : undefined} className="adm-filter">
              {g.label}
              <span className="adm-filter-count">
                {g.id === "all" ? allRows.length : allRows.filter((r) => r.studyGroup === g.id).length}
              </span>
            </Link>
          ))}
        </div>
        {filter !== "all" && <p className="adm-muted">目前列出 {rows.length} 位</p>}

        <div className="adm-table-wrap">
          <table className="adm-table adm-table--wide">
            <thead>
              <tr>
                {[
                  "研究編號", "姓名", "聯絡電話", "綁定", "已讀篇數", "資源瀏覽",
                  "組別", "最後上線", "近 7 天使用天數", "上次電話", "下次聯絡日", "狀態",
                ].map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const last = r.lastActivityAt;
                const idle = last ? isIdle(r, now) : inactiveIds.has(r.id);
                const done = totalLessons ? Math.min(r.completedLessons, totalLessons) : 0;
                return (
                  <tr key={r.id}>
                    <td>
                      <Link href={`/research/participants/${r.id}`} className="adm-code">
                        {r.studyId}
                      </Link>
                      {hasStudyIdConflict(r.systemNote) && (
                        <span className="adm-pill adm-pill--bad" style={{ marginLeft: "0.5rem" }} title="有人用同一個編號送出不同電話的前測，詳見詳細頁的系統標記">
                          編號重複
                        </span>
                      )}
                    </td>
                    <td>{r.fullName ?? "—"}</td>
                    <td className="adm-num">{r.contactPhone ?? "—"}</td>
                    <td>
                      <span className={`adm-pill ${r.bound ? "adm-pill--ok" : "adm-pill--new"}`}>{r.bound ? "已綁定" : "未綁定"}</span>
                      {!r.bound && <span className="adm-sub">匯入 {taipeiDateKey(r.importedAt).slice(5)}</span>}
                    </td>
                    <td>
                      {totalLessons ? (
                        <span className="adm-progress" title={`已讀 ${r.completedLessons}／${totalLessons} 篇`}>
                          <span className="adm-bar">
                            <span style={{ width: `${(done / totalLessons) * 100}%` }} />
                          </span>
                          <span className="adm-num">
                            {r.completedLessons}/{totalLessons}
                          </span>
                        </span>
                      ) : (
                        <span className="adm-num">{r.completedLessons}</span>
                      )}
                    </td>
                    <td className="adm-num">{r.resourcePagesViewed}</td>
                    <td>
                      {r.studyGroup ? (
                        <span className={`adm-pill ${GROUP_PILL[r.studyGroup]}`}>{studyGroupLabel(r.studyGroup)}</span>
                      ) : (
                        <span className="adm-pill adm-pill--warn" title="請到詳細頁設定組別，使用天數才會正確計算">
                          未設定
                        </span>
                      )}
                    </td>
                    <td className={idle ? "adm-overdue" : undefined}>
                      {last ? relativeDay(last, now) : inactiveIds.has(r.id) ? "還沒上線過" : "—"}
                      {last && <span className="adm-sub">{timeOrDash(last)}</span>}
                    </td>
                    <td className={`adm-num${isLowUsage(r) ? " adm-overdue" : ""}`}>
                      {r.usageWaiting && r.usageStartKey
                        ? `等待中，${monthDay(r.usageStartKey)} 開始`
                        : r.activeDaysLast7 === null
                          ? "—"
                          : `${r.activeDaysLast7} 天`}
                      {r.earlyUseDays > 0 && <span className="adm-sub">等待期提前使用 {r.earlyUseDays} 天</span>}
                    </td>
                    <td className="adm-num">{timeOrDash(r.lastContactAt)}</td>
                    <td className={`adm-num${dueIds.has(r.id) ? " adm-overdue" : ""}`}>{dateOrDash(r.nextContactAt)}</td>
                    <td>
                      <span className={`adm-pill ${STATUS_PILL[r.status] ?? "adm-pill--off"}`}>{statusLabel(r.status)}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {allRows.length === 0 && <p className="adm-empty">還沒有匯入任何受測者。前測表單送出後，名單會自動出現在這裡。</p>}
          {allRows.length > 0 && rows.length === 0 && <p className="adm-empty">目前沒有需要處理的人。</p>}
        </div>
      </section>

      {isAdmin && (
        <section aria-labelledby="export-title" className="adm-panel">
          <h2 id="export-title" className="adm-h2">
            下載資料
          </h2>
          <div className="adm-row">
            {EXPORTS.map((e) => (
              <a key={e.kind} href={`/api/research/export/${e.kind}`} className="adm-btn">
                {e.label}
              </a>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
