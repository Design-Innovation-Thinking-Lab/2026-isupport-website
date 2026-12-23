// 哪些頁面的瀏覽要逐筆記錄（規格 participant-activity-log）。
// 用戶端元件與伺服器路由共用這一份判斷：用戶端少送無用的請求，伺服器再驗一次。
const TRACKED_ROOTS = ["/resources", "/modules", "/lessons"] as const;

const MAX_PATH_LENGTH = 200;

/**
 * 把收到的路徑整理成要記錄的樣子：去掉查詢字串與錨點、去掉結尾斜線。
 * 不是白名單內的路徑、不是以 / 開頭的字串、含空白或控制字元、含 .. 段落都回 null。
 */
export function normalizeTrackedPath(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  if (raw.length === 0 || raw.length > MAX_PATH_LENGTH) return null;
  if (!raw.startsWith("/")) return null;

  let path = raw.split(/[?#]/, 1)[0];
  if (path.length > 1 && path.endsWith("/")) path = path.replace(/\/+$/, "");
  if (/[\s\u0000-\u001f\u007f]/.test(path)) return null;
  if (path.split("/").includes("..")) return null;

  const inScope = TRACKED_ROOTS.some((root) => path === root || path.startsWith(`${root}/`));
  return inScope ? path : null;
}

/** 這個路徑要不要記錄（已去掉查詢字串後的結果與 normalizeTrackedPath 一致）。 */
export function isTrackedPath(raw: unknown): boolean {
  return normalizeTrackedPath(raw) !== null;
}
