import { formatTaipeiDateTime } from "./time";

/**
 * 研究後台 CSV 匯出的共用工具。
 * - 開頭帶 UTF-8 BOM，Excel 直接開不會亂碼。
 * - 時間（Date）一律寫成 Asia/Taipei 的 YYYY-MM-DD HH:mm。
 * - 儲存格開頭是 = + - @ Tab 或換行字元（\r）時前置單引號，避免試算表當成公式執行。
 */

const BOM = "﻿";
const FORMULA_START = /^[=+\-@\t\r]/;

export type CsvCell = string | number | boolean | Date | null | undefined;

/** 把一格內容轉成安全的文字（未加引號）。 */
export function cellText(value: CsvCell): string {
  if (value === null || value === undefined) return "";
  const text = value instanceof Date ? formatTaipeiDateTime(value) : String(value);
  return FORMULA_START.test(text) ? `'${text}` : text;
}

function quote(text: string): string {
  return `"${text.replace(/"/g, '""')}"`;
}

/** 組成 CSV 字串：BOM＋標題列＋資料列，列與列之間用 CRLF，每格都加雙引號。 */
export function toCsv(header: string[], rows: CsvCell[][]): string {
  const lines = [header.map((h) => quote(cellText(h))), ...rows.map((row) => row.map((c) => quote(cellText(c))))];
  return BOM + lines.map((cells) => cells.join(",")).join("\r\n");
}
