/**
 * 授權圖庫素材（ソコスト插圖 `public/images/soco/`、ぱくたそ照片 `public/images/photo/`）的網址。
 *
 * 兩家圖庫的授權都禁止散布原檔，所以這些檔案不放進公開 repo：
 * - 正式站：檔案放在研究室的 Supabase Storage（公開 bucket，資料夾結構和 public/ 相同），
 *   設定 NEXT_PUBLIC_STOCK_IMAGE_BASE_URL（例如 https://<專案>.supabase.co/storage/v1/object/public/stock），
 *   網址就是「base + 路徑」。
 * - 本機開發：不設這個變數，讀 public/ 底下同路徑的檔案（檔案向負責人取得，已列入 .gitignore）。
 */
export function stockImage(path: string): string {
  const base = (process.env.NEXT_PUBLIC_STOCK_IMAGE_BASE_URL ?? "").trim().replace(/\/+$/, "");
  return base ? `${base}${path}` : path;
}
