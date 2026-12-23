# TW iSupport 失智症照顧者網站

給失智症家庭照顧者的線上學習與照顧資源網站。這份 README 照設計創新思考研究室（DITL）的專案範本格式寫；這個專案用 Next.js，和範本的純 HTML 結構不同，差異寫在「和研究室範本不同的地方」。帳號、權限與教材檔案都向指導老師申請。

## 專案資訊

| 項目 | 內容 |
|---|---|
| 用途 | 失智症家庭照顧者在網站上讀「愛支援照顧指南」、查雙北長照申請等照顧資源。網站也支援研究收案：受測者在紙本同意書上拿到研究編號，登入後在 `/join` 輸入編號與電話末 3 碼，把帳號連到收案名單；研究助理在 `/research` 後台看名單與使用紀錄 |
| 負責人 | DITL Yuli |
| 網站 | https://www.twisupport.com |
| 用到的 Supabase 功能 | 資料表（PostgreSQL，由 Prisma 直接連線）、Storage（授權圖庫素材，公開 bucket）。登入用 NextAuth（LINE、Email＋密碼），沒用 Supabase Auth |
| 狀態 | 開發中 |

## 環境變數

列在 [`.env.example`](.env.example)，新增變數時一定要同步更新那個檔案。正式站的值由老師設定在 Vercel 的 Environment Variables。

| 變數 | 用途 | 沒設會怎樣 |
|---|---|---|
| `DATABASE_URL` | PostgreSQL 連線（見「建資料庫」） | 整站無法運作 |
| `NEXTAUTH_URL` | 網站網址（本機是 `http://localhost:3000`） | 登入後導回錯誤網址 |
| `AUTH_SECRET` | 登入簽章金鑰，每個環境各產生一把 | 無法登入 |
| `NEXTAUTH_SECRET` | `AUTH_SECRET` 的舊名稱，設同一個值 | 啟動時在紀錄裡警告 |
| `LINE_CLIENT_ID`、`LINE_CLIENT_SECRET` | LINE 登入 | 不能用 LINE 登入 |
| `RESEND_API_KEY`、`RESEND_FROM_EMAIL` | 寄 Email 驗證信與重設密碼信 | Email 註冊與重設密碼失敗 |
| `FORM_IMPORT_SECRET` | 前測問卷自動匯入的驗證碼 | 前測回覆進不了收案名單 |
| `NEXT_PUBLIC_GA_ID` | Google Analytics 4 | 沒有流量統計 |
| `NEXT_PUBLIC_POSTTEST_FORM_URL`、`NEXT_PUBLIC_RESEARCH_CONTACT` | 會員頁的後測連結與研究聯絡方式 | 會員頁不顯示這兩項 |
| `NEXT_PUBLIC_STOCK_IMAGE_BASE_URL` | 授權圖庫素材（首頁照片、插圖）所在網址：研究室 Supabase Storage 的公開 bucket | 讀 `public/images/soco/`、`public/images/photo/`；repo 裡沒有這些檔，本機開發向負責人取得 |
| `SEED_CONTENT_DIR` | 照顧指南原文所在資料夾（只有 `db:seed` 用） | 預設讀 `prisma/content/` |
| `SEED_ADMIN_EMAIL`、`SEED_ADMIN_PASSWORD` | 建立管理員帳號（只有 `db:create-admin` 用） | 不能建管理員 |
| `TWILIO_*` 三個 | 簡訊登入（畫面已隱藏） | 不影響 |

前三個一定要設；其他沒設時只有對應功能不能用，本機開發可以先留空。

## 和研究室範本不同的地方

| 範本 | 這個專案 |
|---|---|
| 純 HTML／CSS／JavaScript，沒有建置步驟 | Next.js 16（App Router）、React 19、Tailwind CSS 4。Vercel 的 Framework 選 Next.js，Node 24 |
| `api/*.mjs` 寫 API | `app/api/` 底下的 Route Handlers |
| `api/_lib/config.mjs` 讀 Supabase 設定 | 資料庫連線集中在 `lib/db.ts`（讀 `DATABASE_URL`）。每個 serverless 實例最多開 3 條連線，因為 Supabase Session pooler 全部只給 15 條，請保留這個上限 |
| `supabase/migrations/` 與 `npx supabase db push` | `prisma/migrations/` 與 `npx prisma migrate deploy` |
| Supabase Auth | NextAuth v5：LINE 登入、Email＋密碼（要驗證 Email，信由 Resend 寄出） |

## 建資料庫（空的資料庫只跑一次）

`DATABASE_URL` 用 Supabase 後台 **Connect** 裡的 **Session pooler** 連線字串（埠 5432）。網站執行與套用 migration 都用這一條；Transaction pooler（埠 6543）不能用來套 migration。

```bash
npx prisma migrate deploy      # 建立資料表
npm run db:seed                # 匯入照顧指南課程、測驗題、外部資源
npm run db:create-admin        # 建立後台管理員帳號
```

- `db:seed` 需要照顧指南原文 3 個檔：`愛支援-主題一二.md`、`愛支援-主題三四.md`、`愛支援-主題五六.md`（3 個檔合起來是 29 篇）。原文是授權教材，不在 repo 裡，向老師取得後放到 `prisma/content/`（已列入 `.gitignore`），或用環境變數 `SEED_CONTENT_DIR` 指向所在資料夾。找不到檔時 seed 會停下並說明。
- `db:create-admin` 讀環境變數 `SEED_ADMIN_EMAIL`、`SEED_ADMIN_PASSWORD`。執行時在終端機暫時設定，不要寫進任何會 commit 的檔案。

## 更新正式站的順序

1. 有新的 migration 時，先用正式庫的 `DATABASE_URL` 在本機跑 `npx prisma migrate deploy`（沒有權限就請老師或助理跑）。
2. 再 push 到 `main` 部署。

順序不能反：`npm run build` 只跑 `prisma generate`，部署時不會套用 migration。程式先上線、資料表還沒更新的話，用到新欄位的頁面會出錯。

## 不在 repo 裡的東西

- **照顧指南原文與錄音**：合作單位提供的授權教材，不公開，存放在研究室的知識庫，向老師取得。
- **授權圖庫原檔**：首頁照片（ぱくたそ）與插圖（ソコスト）的授權禁止散布原檔。正式站從研究室 Supabase Storage 讀（`NEXT_PUBLIC_STOCK_IMAGE_BASE_URL`，見 `lib/stock-image.ts`），本機開發把檔案放回 `public/images/soco/`、`public/images/photo/`（已列入 `.gitignore`）。
- **研究資料與個資**：受測者名單與使用紀錄只存在資料庫，不放進 repo，也不放進 `prisma/seed.ts`。

## 在各服務網頁上手動設定的東西

- **LINE Developers**（頻道由研究室持有，權限向老師申請）：LINE Login 頻道的 Callback URL 是 `<網站網址>/api/auth/callback/line`；Channel ID 與 Secret 設在 Vercel 環境變數 `LINE_CLIENT_ID`、`LINE_CLIENT_SECRET`。
- **Vercel**：Framework 選 Next.js、Node 24；環境變數照 `.env.example`。
- **網域**：`twisupport.com` 的 DNS 指向研究室的 Vercel 專案。換網址時，LINE 的 Callback URL、Google 表單匯入網址、寄件網域都要跟著改。
- **Google 表單＋Apps Script**：受測者填完前測問卷後，回覆會自動送到 `/api/research/form-import`，建立收案名單上的一筆資料。這支 API 用環境變數 `FORM_IMPORT_SECRET` 驗證，程式與設定說明在 `scripts/google-form/`。

## 本機開發

本機用 Docker 跑 PostgreSQL，不要連正式庫：

```bash
docker run -d --name isupport-db -e POSTGRES_USER=isupport -e POSTGRES_PASSWORD=<自訂密碼> -e POSTGRES_DB=isupport_v3 -p 5433:5432 postgres:16
# 對應的連線字串：postgresql://isupport:<自訂密碼>@127.0.0.1:5433/isupport_v3
```

```bash
npm ci
cp .env.example .env           # 填入上面的本機連線字串與其他開發用的值
npx prisma migrate deploy
npm run db:seed
npm run dev                    # http://localhost:3000
```

還沒拿到照顧指南原文時，可以先用假內容建庫：`SEED_CONTENT_DIR=e2e/fixtures/care-guide-sample npm run db:seed`（6 個主題、12 篇，文字都是虛構的；GitHub 上的自動檢查也用這份）。

瀏覽器測試（e2e）偵測到非本機資料庫會中止。

## 測試

```bash
npm test -- --maxWorkers=4     # 單元測試（Vitest）
npx tsc --noEmit               # 型別檢查
npm run lint
npm run test:e2e               # 瀏覽器測試（Playwright，要本機資料庫）
```

## 定期更新套件（每月一次）

網站用的套件會因為安全漏洞出新版，最要緊的是 Next.js（每月發安全更新）與登入套件 `next-auth`。每月做一次；收到 GitHub（Dependabot）或 Vercel 的漏洞通知時，當週就做。可以請 Claude Code「照 README 的定期更新步驟做」。

1. 從 `main` 開新分支，例如 `chore/deps-2027-01`。
2. 看有哪些要更新：`npm outdated`（有新版的套件）、`npm audit`（有已知漏洞的套件）。
3. 升級 Next.js：`next`、`eslint-config-next` 寫死同一個版本，兩個一起升，例如 `npm install --save-exact next@16.x.y eslint-config-next@16.x.y`。`react`、`react-dom` 也是寫死的版本，照 Next.js 的版本說明一起升。
4. 升級登入套件 `next-auth`（目前是 v5 測試版），先讀它的版本說明，看有沒有要改程式的地方。
5. 其他套件的小改版：`npm update`。
6. 檢查：`npx prisma generate`、`npm test -- --maxWorkers=4`、`npx tsc --noEmit`、`npm run lint`、`npm run build`，全部通過才往下。
7. push 分支、開 Pull Request，等 GitHub 上的自動檢查（`.github/workflows/ci.yml`）全部通過，再合進 `main`，網站會自動部署。
8. 部署後打開正式站，點首頁、登入、照顧指南一篇課程、照顧資源一頁，確認都正常。

主版號的升級（例如 Next.js 16 → 17）改動大，不放在每月更新裡做，另外排時間並先和老師討論。

## 交接

畢業或專案結束時，確認這份 README（含上面手動設定的項目）、`.env.example`、`prisma/migrations/` 都是最新的，再通知老師。
