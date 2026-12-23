import { phoneDigits } from "./form-mapping";
import { formatTaipeiDateTime } from "./time";

/**
 * 前測匯入遇到「同一個研究編號、卻像是另一個人」時的判斷與紀錄。
 * 紙本同意書預先印好編號，兩位受測者誤填同一個編號時，不能讓後送的蓋掉先送的。
 * 紀錄寫在既有那筆的系統標記 Participant.systemNote 最前面（2026-12-22 起和助理備註 note 分開存，
 * 助理存備註不會蓋掉標記），後台名單用 hasStudyIdConflict 標出來。
 */

/** systemNote 裡每一行重複紀錄的開頭；名單頁用它判斷要不要顯示「編號重複」標籤。 */
export const CONFLICT_MARKER = "【編號重複】";

export type SubmittedIdentity = {
  fullName: string | null;
  contactPhone: string | null;
};

/**
 * 電話比對用的標準形式：只留數字，+886／886 開頭視為 0 開頭（+886 912 345 678 = 0912345678）。
 * 沒有數字回空字串。
 */
export function phoneKey(raw: string | null | undefined): string {
  const digits = phoneDigits(raw);
  if (/^886\d{9,}$/u.test(digits)) return `0${digits.slice(3)}`;
  return digits;
}

/**
 * 後送的資料和既有那筆是不是同一個人重送。
 * - 兩邊都有電話：數字相同才算同一人。
 * - 兩邊都沒有電話：退而比姓名，兩邊都有姓名且相同才算同一人。
 * - 只有一邊有電話：無法確認是同一人，一律當作不同人，不覆蓋（寧可請研究者確認，也不蓋掉資料）。
 */
export function isSameParticipant(existing: SubmittedIdentity, incoming: SubmittedIdentity): boolean {
  const a = phoneKey(existing.contactPhone);
  const b = phoneKey(incoming.contactPhone);
  if (a && b) return a === b;
  if (!a && !b) {
    const nameA = existing.fullName?.trim();
    const nameB = incoming.fullName?.trim();
    return Boolean(nameA) && nameA === nameB;
  }
  return false;
}

/** 這一筆後送資料的去重特徵：姓名加電話末 3 碼。同一特徵已記過就不再加第二行。 */
function signature(incoming: SubmittedIdentity): string {
  const name = incoming.fullName?.trim() || "（未填姓名）";
  const digits = phoneKey(incoming.contactPhone);
  const last3 = digits ? digits.slice(-3) : "（未填）";
  return `新送來：${name}，電話末 3 碼 ${last3}`;
}

/** 一行重複紀錄，時間為台北時間。 */
export function buildConflictLine(incoming: SubmittedIdentity, at: Date): string {
  return `${CONFLICT_MARKER}${formatTaipeiDateTime(at)}（台北時間）${signature(incoming)}。未匯入，請聯絡研究者。`;
}

/**
 * 把重複紀錄加到系統標記（systemNote）最前面，回傳新的內容。
 * 已經有同樣的「姓名＋電話末 3 碼」重複紀錄時回 null（呼叫端不必寫入），
 * 所以同一筆重複資料送再多次，標記只有一行。
 */
export function addConflictNote(
  note: string | null,
  incoming: SubmittedIdentity,
  at: Date,
): string | null {
  const key = `${signature(incoming)}。`;
  const alreadyRecorded = (note ?? "")
    .split("\n")
    .some((line) => line.startsWith(CONFLICT_MARKER) && line.includes(key));
  if (alreadyRecorded) return null;
  const line = buildConflictLine(incoming, at);
  return note ? `${line}\n${note}` : line;
}

export function hasStudyIdConflict(note: string | null | undefined): boolean {
  return Boolean(note?.includes(CONFLICT_MARKER));
}
