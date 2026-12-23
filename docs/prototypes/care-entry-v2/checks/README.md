# 照顧資源入口 v2 原型的檢查

規格正本：`docs/breadboard_照顧資源入口_v2_2026-11-09.md`（含 2026-11-09 審查後的修改）。內容與判斷邏輯複製自 `docs/prototypes/care-list/index.html`。

在這個資料夾執行，全部要 ALL PASS：

```
for f in syntax.mjs smoke.mjs check_*.mjs; do echo "$f: $(node $f | tail -1)"; done
```

- jsdom 從 `isupport-v3/node_modules` 載入。沒有開瀏覽器，也沒有截圖。
- `HTML_FILE=<檔案>` 可以換成別的 index.html 副本（`mutate.mjs` 用它）。
- `mutate.mjs <資料夾>` 不是檢查：做 16 種故意弄壞的副本，確認對應的檢查會失敗，約 2～4 分鐘。

## 檢查對照

| 檔案 | 要證明的事 |
| --- | --- |
| `check_primary.mjs` | 每個畫面（從首頁沿導覽按鈕走遍，沒選縣市、臺北、新北各一輪，加上展開、選縣市等狀態）恰好一個 `.primary` |
| `check_reach.mjs` | breadboard 第一、二節的每個地點、每個項目都從首頁點得到；breadboard 多了對照表沒有的地點會失敗 |
| `check_flow.mjs` | R1～R12 各走一次，主標題、說明句、按鈕、怎麼做、下一步、附近單位與 care-list 相同；全部答案組合的判定與題目出現條件和 care-list 逐組相同 |
| `check_empty.mjs` | 雙北以外的縣市、新北沒有共照中心的行政區 |
| `check_loading.mjs` | G3 查詢中、查完、查詢中改選行政區 |
| `check_error.mjs` | 系統分享不支援／失敗／被使用者關掉、複製成功／失敗（文字框）、列印失敗 |
| `check_back.mjs` | 每題「上一題」、第一題回到進來的地方、目標頁與結果頁回首頁 |
| `check_update.mjs` | 補答、補答後多出新題、修改回答、中途離開：結果重算並顯示「結果已依新答案更新」 |
| `check_review_fixes.mjs` | 研究者審 breadboard 後的修正：G5 直接是預防資源、G1 主要動作、G3 兩者都列、返回兩種文字、目前地區＋更改、分享預設不含回答、試算「還沒評估」、外部連結標示 |
| `check_gray.mjs` | 只用黑白灰、沒有動畫漸層陰影圖示、字級行高、44px、對比、窄版規則（靜態檢查樣式表） |
| `check_copied.mjs` | `COPY_BEGIN`／`COPY_END` 區塊與 care-list 對應行段逐字相同。care-list 改動後這支會失敗，要重新同步 |
| `syntax.mjs`、`smoke.mjs` | 內嵌程式語法、載入沒有錯誤 |

## 沒有涵蓋

- 360px 實機版面：只檢查樣式規則（可換行、無固定寬度、窄版單欄），沒有量實際有沒有橫向捲動。
- 試算沒有 care-list 的完整互動（只有等級、經濟身分、外籍看護三個輸入）；care-list 的第二層、走失選答、日照名冊不在 v2。
