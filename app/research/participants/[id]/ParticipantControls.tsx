"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { STUDY_GROUP_LABEL, type StudyGroupValue } from "@/lib/research/study-group";

type Props = {
  participantId: number;
  studyId: string;
  contactPhone: string | null;
  note: string | null;
  /** 系統寫的標記（例如「編號重複」），助理只能看或清除 */
  systemNote: string | null;
  status: string;
  /** 目前的組別，null 代表還沒設定 */
  studyGroup: StudyGroupValue | null;
  /** 等待組目前設定的使用開始日（YYYY-MM-DD），沒有為 null */
  usageStartOn: string | null;
  /** 選等待組時自動填入的開始日：收案日加一個曆月（YYYY-MM-DD） */
  defaultWaitlistStart: string;
  bound: boolean;
  posttestOpened: boolean;
  posttestDone: boolean;
  /** 新增電話紀錄時，「聯絡時間」預設填入的台北時間，格式 YYYY-MM-DDTHH:mm */
  defaultContactedAt: string;
};

const FIELD_LABEL: Record<string, string> = {
  contactPhone: "聯絡電話",
  note: "備註",
  status: "狀態",
  studyGroup: "組別",
  usageStartOn: "使用開始日",
  contactedAt: "聯絡時間",
  outcome: "結果",
  content: "通話內容",
  nextContactAt: "下次聯絡日",
};

export function ParticipantControls(props: Props) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [group, setGroup] = useState<StudyGroupValue | "">(props.studyGroup ?? "");
  const [startOn, setStartOn] = useState(props.usageStartOn ?? "");

  async function send(method: "PATCH" | "POST", url: string, body: unknown, okText: string): Promise<boolean> {
    setPending(true);
    setMessage(null);
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        const fieldName = data?.field ? (FIELD_LABEL[data.field] ?? data.field) : null;
        const reason =
          res.status === 403 || res.status === 401
            ? "沒有權限，請重新登入後再試"
            : res.status === 409 && data?.error === "changed"
              ? "別人剛改過這筆資料，請重新整理頁面後再改"
              : fieldName
              ? `「${fieldName}」的內容不正確`
              : "請稍後再試";
        throw new Error(reason);
      }
      setMessage({ kind: "ok", text: okText });
      router.refresh();
      return true;
    } catch (cause) {
      setMessage({ kind: "error", text: `儲存失敗：${cause instanceof Error ? cause.message : "請稍後再試"}` });
      return false;
    } finally {
      setPending(false);
    }
  }

  const patchUrl = `/api/research/participants/${props.participantId}`;

  function saveBasics(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    void send(
      "PATCH",
      patchUrl,
      {
        contactPhone: String(form.get("contactPhone") ?? ""),
        note: String(form.get("note") ?? ""),
        // 打開頁面時看到的備註：存檔時別人已經改過就不覆寫（伺服器回 409）
        noteBase: props.note,
        status: String(form.get("status")),
      },
      "已儲存",
    );
  }

  /** 改成等待組時自動填入「收案日加一個曆月」；助理可以再手動改。 */
  function changeGroup(next: StudyGroupValue | "") {
    setGroup(next);
    if (next === "waitlist") setStartOn(props.usageStartOn ?? props.defaultWaitlistStart);
  }

  function saveGroup(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // 非等待組不送開始日，伺服器會清掉；等待組沒填開始日時伺服器也會補預設值
    void send(
      "PATCH",
      patchUrl,
      group === "waitlist" ? { studyGroup: group, usageStartOn: startOn } : { studyGroup: group },
      "已儲存",
    );
  }

  async function addContact(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const ok = await send(
      "POST",
      `${patchUrl}/contacts`,
      {
        contactedAt: String(form.get("contactedAt") ?? ""),
        outcome: String(form.get("outcome")),
        content: String(form.get("content") ?? ""),
        nextContactAt: String(form.get("nextContactAt") ?? "") || undefined,
      },
      "已新增",
    );
    if (ok) formEl.reset();
  }

  function clearSystemNote() {
    void send("PATCH", patchUrl, { clearSystemNote: true, systemNoteBase: props.systemNote }, "已清除標記");
  }

  function unbind() {
    if (!confirm(`確定要解除 ${props.studyId} 綁定的帳號嗎？解除後這個研究編號可以再被綁定。`)) return;
    void send("PATCH", patchUrl, { unbind: true }, "已解除綁定");
  }

  return (
    <>
      <div aria-live="polite">
        {message?.kind === "ok" && (
          <p role="status" className="adm-notice adm-notice--ok">
            {message.text}
          </p>
        )}
        {message?.kind === "error" && (
          <p role="alert" className="adm-notice adm-notice--error">
            {message.text}
          </p>
        )}
      </div>

      {props.systemNote && (
        <section className="adm-panel" aria-labelledby="flags-title">
          <h2 id="flags-title" className="adm-h2">
            系統標記
          </h2>
          <p className="adm-pre">{props.systemNote}</p>
          <div>
            <button type="button" onClick={clearSystemNote} disabled={pending} className="adm-btn" aria-describedby="flags-title">
              清除標記
            </button>
          </div>
        </section>
      )}

      <section className="adm-panel" aria-labelledby="basics-title">
        <h2 id="basics-title" className="adm-h2">
          聯絡電話、備註與狀態
        </h2>
        <form onSubmit={saveBasics} className="adm-form adm-form--narrow">
          <label className="adm-field">
            聯絡電話
            <input name="contactPhone" type="tel" defaultValue={props.contactPhone ?? ""} className="adm-input" />
          </label>
          <label className="adm-field">
            狀態
            <select name="status" defaultValue={props.status} className="adm-input">
              <option value="enrolled">收案中</option>
              <option value="completed">已完成</option>
              <option value="withdrawn">已退出</option>
            </select>
          </label>
          <label className="adm-field">
            備註
            <textarea name="note" rows={4} defaultValue={props.note ?? ""} className="adm-input" />
          </label>
          <div>
            <button type="submit" disabled={pending} className="adm-btn" aria-describedby="basics-title">
              儲存
            </button>
          </div>
        </form>
      </section>

      <section className="adm-panel" aria-labelledby="group-title">
        <h2 id="group-title" className="adm-h2">
          組別與使用開始日
        </h2>
        <form onSubmit={saveGroup} className="adm-form adm-form--narrow">
          <label className="adm-field">
            組別
            <select name="studyGroup" value={group} onChange={(e) => changeGroup(e.target.value as StudyGroupValue | "")} className="adm-input">
              <option value="">未設定</option>
              <option value="intervention">{STUDY_GROUP_LABEL.intervention}</option>
              <option value="waitlist">{STUDY_GROUP_LABEL.waitlist}</option>
            </select>
          </label>
          {group === "waitlist" && (
            <label className="adm-field">
              使用開始日
              <input name="usageStartOn" type="date" required value={startOn} onChange={(e) => setStartOn(e.target.value)} className="adm-input" />
            </label>
          )}
          <div>
            <button type="submit" disabled={pending} className="adm-btn" aria-describedby="group-title">
              儲存
            </button>
          </div>
        </form>
      </section>

      <section className="adm-panel" aria-labelledby="posttest-title">
        <h2 id="posttest-title" className="adm-h2">
          後測與帳號
        </h2>
        <div className="adm-row">
          {!props.posttestOpened && (
            <button type="button" disabled={pending} className="adm-btn" onClick={() => void send("PATCH", patchUrl, { posttestOpened: true }, "已開啟後測")}>
              開啟後測
            </button>
          )}
          {props.posttestOpened && !props.posttestDone && (
            <button type="button" disabled={pending} className="adm-btn" onClick={() => void send("PATCH", patchUrl, { posttestDone: true }, "已標記完成")}>
              標記完成
            </button>
          )}
          {props.posttestDone && (
            <button type="button" disabled={pending} className="adm-btn adm-btn--ghost" onClick={() => void send("PATCH", patchUrl, { posttestDone: false }, "已取消完成")}>
              取消完成
            </button>
          )}
          {props.bound && (
            <button type="button" disabled={pending} className="adm-btn adm-btn--danger" onClick={unbind}>
              解除綁定帳號
            </button>
          )}
        </div>
      </section>

      <section className="adm-panel" aria-labelledby="contact-title">
        <h2 id="contact-title" className="adm-h2">
          新增電話紀錄
        </h2>
        <form onSubmit={addContact} className="adm-form adm-form--narrow">
          <label className="adm-field">
            聯絡時間
            <input name="contactedAt" type="datetime-local" required defaultValue={props.defaultContactedAt} className="adm-input" />
          </label>
          <label className="adm-field">
            結果
            <select name="outcome" defaultValue="answered" className="adm-input">
              <option value="answered">接通</option>
              <option value="no_answer">未接</option>
              <option value="rescheduled">改約</option>
              <option value="other">其他</option>
            </select>
          </label>
          <label className="adm-field">
            通話內容
            <textarea name="content" rows={4} className="adm-input" />
          </label>
          <label className="adm-field">
            下次聯絡日
            <input name="nextContactAt" type="date" className="adm-input" />
          </label>
          <div>
            <button type="submit" disabled={pending} className="adm-btn" aria-describedby="contact-title">
              新增
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
