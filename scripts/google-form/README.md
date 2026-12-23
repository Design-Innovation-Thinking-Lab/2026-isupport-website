# 前測表單自動匯入網站：安裝步驟

裝好之後，前測 Google Form 每收到一份回覆，網站的研究助理後台（/research）名單就會多一筆「未綁定」的受測者。受測者之後在網站 /join 輸入研究編號與電話末 3 碼，就會綁到自己的 LINE 帳號。

## 先準備

1. 一串密鑰：任意 32 個以上的英數字（可用密碼產生器）。同一串要貼在兩個地方：Vercel 環境變數 `FORM_IMPORT_SECRET`，以及下面第 4 步的 `IMPORT_SECRET`。
2. 前測表單要有「研究編號」「姓名」「聯絡電話」三題。網站用題目標題找這三題，可接受的標題列在 `lib/research/form-mapping.ts`；表單用了別的標題，就把標題加進那個檔案。

## 安裝（約 5 分鐘）

1. 打開前測 Google Form 的**回覆試算表**（表單「回覆」分頁 → 試算表圖示）。
2. 選單「擴充功能 → Apps Script」。
3. 把編輯器裡的內容全部換成 `import.gs` 的內容，按儲存。
4. 左側齒輪「專案設定」→ 最下面「指令碼屬性」→ 新增兩個：
   - `IMPORT_URL`：`https://www.twisupport.com/api/research/form-import`
   - `IMPORT_SECRET`：準備好的那串密鑰
5. 左側時鐘「觸發條件」→ 右下「新增觸發條件」：
   - 要執行的功能：`onFormSubmitToSite`
   - 活動來源：試算表
   - 活動類型：提交表單時
   - 儲存時 Google 會要求授權，用研究用的 Google 帳號同意。
6. 補匯已經有的回覆：回到編輯器，上方函式選 `sendAll`，按「執行」。下方「執行紀錄」會寫成功幾筆、失敗幾筆。

## 確認有沒有成功

- 研究助理後台 /research 的名單出現這些研究編號。
- 失敗時看 Apps Script「執行項目」的紀錄：
  - `HTTP 401`：兩邊密鑰不一樣。
  - `HTTP 400 missing_study_id`：找不到研究編號那題，回應裡的 `receivedTitles` 是表單實際的題目標題，把正確標題加進 `lib/research/form-mapping.ts`。
  - `HTTP 500 not_configured`：Vercel 還沒設 `FORM_IMPORT_SECRET`，或設完沒有重新部署。
  - `HTTP 404`：`IMPORT_URL` 打錯，整格刪掉重貼上面那串網址。
  - `Cannot read properties of null (reading 'getSheets')`：Apps Script 不是從回覆試算表開的（例如從表單編輯畫面或 script.google.com 開）。回到回覆試算表，從「擴充功能 → Apps Script」重裝；舊專案的觸發條件要刪掉。
  - `試算表沒有回覆`：最左邊的工作表沒有資料。把「表單回應 1」拖到最左邊。
- 測試時不必填整份表單：在回覆試算表手打一列（研究編號、姓名、聯絡電話三格，其他留空），再執行 `sendAll`。

## 注意

- 密鑰只放在指令碼屬性與 Vercel，不要寫進程式碼或貼到聊天。外洩時兩邊一起換掉就作廢。
- 表單修改回覆或重送同一個研究編號，網站會更新那一筆，已綁定的帳號不受影響。
