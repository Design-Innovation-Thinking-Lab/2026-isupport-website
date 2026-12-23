import { notFound } from "next/navigation";
import Link from "next/link";
import { outcomeLabel, staffLabel, statusLabel } from "@/lib/research/labels";
import { getParticipantDetail } from "@/lib/research/participants";
import { defaultWaitlistStart, studyGroupLabel } from "@/lib/research/study-group";
import { formatTaipeiDateTime, taipeiDateKey } from "@/lib/research/time";
import { ParticipantControls } from "./ParticipantControls";

const timeOrDash = (d: Date | null) => (d ? formatTaipeiDateTime(d) : "—");
const dateOrDash = (d: Date | null) => (d ? taipeiDateKey(d) : "—");

export default async function ParticipantPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: rawId } = await params;
  if (!/^\d+$/.test(rawId)) notFound();

  const detail = await getParticipantDetail(Number(rawId));
  if (!detail) notFound();
  // 前測表單答案（detail.formData）資料照存、CSV 匯出不變，詳細頁不列出
  const { row, contactLogs } = detail;

  const summary: [string, string][] = [
    ["研究編號", row.studyId],
    ["姓名", row.fullName ?? "—"],
    ["狀態", statusLabel(row.status)],
    ["組別", studyGroupLabel(row.studyGroup)],
    ["使用開始日", row.usageStartKey ?? "—（未綁定）"],
    ["綁定", row.bound ? `已綁定（${timeOrDash(row.boundAt)}）` : "未綁定"],
    ["已讀篇數", String(row.completedLessons)],
    ["資源瀏覽", String(row.resourcePagesViewed)],
    [
      "近 7 天使用天數",
      row.usageWaiting && row.usageStartKey
        ? `等待中，${row.usageStartKey} 開始`
        : row.activeDaysLast7 === null
          ? "—"
          : `${row.activeDaysLast7} 天`,
    ],
    ...(row.earlyUseDays > 0 ? ([["等待期提前使用", `${row.earlyUseDays} 天`]] as [string, string][]) : []),
    ["最後上線", timeOrDash(row.lastActivityAt)],
    ["上次電話", timeOrDash(row.lastContactAt)],
    ["下次聯絡日", dateOrDash(row.nextContactAt)],
    ["後測開啟時間", timeOrDash(row.posttestOpenedAt)],
    ["後測完成時間", timeOrDash(row.posttestDoneAt)],
    ["前測表單送出時間", timeOrDash(row.formSubmittedAt)],
  ];

  return (
    <>
      <Link href="/research" className="adm-back">
        ← 回到受測者名單
      </Link>
      <h1 className="adm-title">
        {row.studyId}
        {row.fullName ? `　${row.fullName}` : ""}
      </h1>

      <section className="adm-panel" aria-labelledby="summary-title">
        <h2 id="summary-title" className="adm-h2">
          目前狀況
        </h2>
        <dl className="adm-dl">
          {summary.map(([label, value]) => (
            <div key={label} style={{ display: "contents" }}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <ParticipantControls
        participantId={row.id}
        studyId={row.studyId}
        contactPhone={row.contactPhone}
        note={row.note}
        systemNote={row.systemNote}
        status={row.status}
        studyGroup={row.studyGroup}
        usageStartOn={row.usageStartOn}
        defaultWaitlistStart={defaultWaitlistStart(row)}
        bound={row.bound}
        posttestOpened={row.posttestOpenedAt !== null}
        posttestDone={row.posttestDoneAt !== null}
        defaultContactedAt={formatTaipeiDateTime(new Date()).replace(" ", "T")}
      />

      <section className="adm-panel" aria-labelledby="history-title">
        <h2 id="history-title" className="adm-h2">
          電話紀錄（新到舊）
        </h2>
        {contactLogs.length === 0 ? (
          <p>還沒有電話紀錄。</p>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table adm-table--mid">
              <thead>
                <tr>
                  {["聯絡時間", "結果", "通話內容", "下次聯絡日", "記錄人"].map((h) => (
                    <th key={h} scope="col">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {contactLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="adm-num">{formatTaipeiDateTime(log.contactedAt)}</td>
                    <td>{outcomeLabel(log.outcome)}</td>
                    <td className="adm-pre">{log.content ?? "—"}</td>
                    <td className="adm-num">{dateOrDash(log.nextContactAt)}</td>
                    <td>{staffLabel(log.staff)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
