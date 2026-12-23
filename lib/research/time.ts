/**
 * 研究後台的時間工具。「今天」「幾點」一律以 Asia/Taipei（UTC+8，無日光節約）計算與顯示。
 * 不依賴伺服器或瀏覽器所在時區。
 */

const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** 把時間往後挪 8 小時，之後用 getUTC* 讀到的就是台北的年月日時分。 */
function shifted(d: Date): Date {
  return new Date(d.getTime() + TAIPEI_OFFSET_MS);
}

/** 台北日期，格式 YYYY-MM-DD；字串可以直接比大小。 */
export function taipeiDateKey(d: Date): string {
  const s = shifted(d);
  return `${s.getUTCFullYear()}-${pad(s.getUTCMonth() + 1)}-${pad(s.getUTCDate())}`;
}

/** 台北日期與時間，格式 YYYY-MM-DD HH:mm。 */
export function formatTaipeiDateTime(d: Date): string {
  const s = shifted(d);
  return `${taipeiDateKey(d)} ${pad(s.getUTCHours())}:${pad(s.getUTCMinutes())}`;
}

/** 台北某天的 00:00 對應的時間點。 */
export function taipeiMidnight(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day) - TAIPEI_OFFSET_MS);
}

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const LOCAL_DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

/**
 * 解析表單或 API 送來的日期時間：
 * - `2026-12-12`：台北當天 00:00
 * - `2026-12-12T09:30`（沒有時區，datetime-local 的格式）：台北時間
 * - 帶 Z 或 +08:00 的完整時間：照原樣
 * 無法解析（含不存在的日期）回 null。
 */
export function parseTaipeiDateTime(input: unknown): Date | null {
  if (typeof input !== "string") return null;
  const text = input.trim();
  if (!text) return null;

  const dateOnly = DATE_ONLY.exec(text);
  const local = LOCAL_DATE_TIME.exec(text);
  const parts = dateOnly ?? local;
  if (parts) {
    const [year, month, day] = [Number(parts[1]), Number(parts[2]), Number(parts[3])];
    const hour = local ? Number(local[4]) : 0;
    const minute = local ? Number(local[5]) : 0;
    const second = local && local[6] ? Number(local[6]) : 0;
    const utc = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
    // 擋掉 2026-02-31 這類會被自動進位的日期
    if (
      utc.getUTCFullYear() !== year ||
      utc.getUTCMonth() !== month - 1 ||
      utc.getUTCDate() !== day ||
      utc.getUTCHours() !== hour ||
      utc.getUTCMinutes() !== minute
    ) {
      return null;
    }
    return new Date(utc.getTime() - TAIPEI_OFFSET_MS);
  }

  if (!/(Z|[+-]\d{2}:?\d{2})$/i.test(text)) return null;
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** 台北日期（YYYY-MM-DD）b 比 a 晚幾天；b 比 a 早回負數。 */
export function daysBetweenKeys(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / DAY_MS);
}

/** 日期字串（YYYY-MM-DD）加幾天。 */
export function addDaysToKey(key: string, days: number): string {
  return new Date(Date.parse(key) + days * DAY_MS).toISOString().slice(0, 10);
}

/**
 * 日期字串加幾個曆月；目標月份沒有那一天就取該月最後一天（1/31 加一個月 = 2/28，閏年 2/29）。
 */
export function addCalendarMonths(key: string, months: number): string {
  const [year, month, day] = key.split("-").map(Number);
  const index = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(index / 12);
  const targetMonth = index - targetYear * 12; // 0–11
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const d = Math.min(day, lastDay);
  return `${String(targetYear).padStart(4, "0")}-${pad(targetMonth + 1)}-${pad(d)}`;
}

/** 「YYYY-MM-DD」且是真實存在的日期（擋掉 2026-02-31）才回 true。 */
export function isDateKey(input: unknown): input is string {
  if (typeof input !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(input)) return false;
  const date = new Date(`${input}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === input;
}

/** 資料庫 DATE 欄位（Prisma 讀出為 UTC 午夜）轉成日期字串；寫入用 new Date(`${key}T00:00:00Z`)。 */
export function dateColumnToKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** 台北日期字串（YYYY-MM-DD）當天 00:00 對應的時間點。 */
export function taipeiMidnightOfKey(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);
  return taipeiMidnight(year, month, day);
}
