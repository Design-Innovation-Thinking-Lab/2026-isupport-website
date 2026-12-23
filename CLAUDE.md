# CLAUDE.md — TW iSupport 專案規則

這是 DITL 研究室的專案，之後會交接給研究室繼續運作。研究室範本是純 HTML＋Vercel 函式＋Supabase；這個專案經研究者決定保留 Next.js，架構差異見 README「和研究室範本不同的地方」。下面的規則照研究室範本改寫成這個專案的版本，再加上專案自己的規則。

## 架構

- Next.js 16（App Router）＋ TypeScript ＋ Prisma 7（PostgreSQL）＋ NextAuth v5。
- `app/`：頁面與 API（`app/api/**/route.ts`）。`components/`：畫面元件。`lib/`：共用邏輯。
- `prisma/migrations/`：資料庫定義的唯一來源。`prisma/schema.prisma` 改了就要新增 migration。
- 這版 Next.js 和訓練資料裡的版本有差異，寫程式前先讀 `node_modules/next/dist/docs/` 裡對應的說明，注意 deprecation 提示（見 `AGENTS.md`）。

## 必須遵守

1. **不要讀、印出或 commit 任何密鑰。** `.env*`（`.env.example` 除外）都不要打開。確認變數有沒有設，只輸出有無；需要設定時，告訴使用者請老師到 Vercel 的 Environment Variables 設定。
2. **資料庫連線只透過 `lib/db.ts`。** 不要在其他地方另開連線，也不要拿掉每個實例 3 條的連線上限（Supabase Session pooler 全部只有 15 條）。
3. **每支 API 都要自己檢查權限。** 伺服器端用 Prisma 直連資料庫，不受 Supabase RLS 限制：先用 `auth()` 確認是誰，研究後台用 `requireResearchStaff`，再限制只能讀寫他可以碰的資料。不需要登入就能寫入的 API，要先請使用者和老師確認。
4. **資料庫的任何變更都寫成新的 Prisma migration**（`npx prisma migrate dev --name <名稱>`，在本機資料庫產生）。不要修改已經套用過的 migration。部署不會自動套 migration，正式庫要先 `npx prisma migrate deploy` 再部署。
5. **每張新資料表都要開 RLS**（在 migration 裡 `ALTER TABLE … ENABLE ROW LEVEL SECURITY;`），擋住 Supabase 的公開資料 API。
6. **API 要檢查輸入**（型別、長度、格式），錯誤用中文訊息回傳。
7. **新增環境變數時，同步更新 `.env.example` 和 README 的環境變數表**（只寫名稱和說明，不寫值）。
8. **README 的「專案資訊」表保持最新**，特別是「用到的 Supabase 功能」。
9. 修改後執行 `npm test -- --maxWorkers=4`、`npx tsc --noEmit`、`npm run lint`。

## 官方資料的數字

- 網站上牽涉金額、日期、百分比、天數、電話的文字，逐字取自官方原文，用程式比對把關，不交給模型改寫。要縮短只能刪句，不能換掉或省略數字。
- 照顧資源的引用原文與官方頁快照的比對在 `lib/care/guides.test.ts`、`lib/care/verbatim.test.ts`；官方頁改版時，先更新快照（`docs/prototypes/care-list/checks/fixtures/sources/`）再改網站文字。

## 資料庫 Seed

- `prisma/seed.ts` 與 `prisma/seed.mjs` 必須同步：改一個，另一個也要改。
- `npm run db:seed` 只能在空資料庫跑，執行前先 `npx prisma generate`。照顧指南原文不在 repo 裡，向負責人取得（見 README）。
- 建立管理員用 `npm run db:create-admin`（讀 `SEED_ADMIN_EMAIL`、`SEED_ADMIN_PASSWORD`）。

## 不要做

- 不要把個資、研究資料、訪談內容放進 repo（包括 seed 與測試資料）。測試只用假資料。
- 不要把照顧指南原文、教材錄音、授權圖庫原檔（`public/images/soco/`、`public/images/photo/`）放進 repo：這個 repo 是公開的，授權禁止散布。
- 不要在連到正式庫的環境跑 seed 或 e2e；本機開發用 Docker 的 PostgreSQL。

@AGENTS.md
