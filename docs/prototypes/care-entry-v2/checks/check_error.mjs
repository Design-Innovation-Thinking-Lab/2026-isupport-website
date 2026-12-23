// 檢查 4-3：error 狀態。系統分享不支援或失敗 → 改成複製文字；複製也失敗 → 顯示可以手動選取的文字框。
import { boot, walk, ok, finish, onePrimary, sleep } from "./lib.mjs";

const ANS = { stage: "none", dx: "confirmed", life: "most", inpatient: "no", city: "taipei" };
async function open(pre, from = "result") {
  const b = boot({ pre });
  if (from === "result") walk(b, ANS); else b.go(from);
  b.act("share-open");
  return b;
}
const status = (b) => ({ hint: !!b.$("share-hint"), fb: !!b.$("share-fallback"), manual: b.$("share-manual"), ok: !!b.$("share-ok") });

/* (1) 不支援系統分享、可以複製 */
{
  let copied = null;
  const b = await open((w) => { w.document.execCommand = () => { copied = w.document.activeElement && w.document.activeElement.value; return true; }; });
  const prim = b.primaries()[0];
  ok("不支援系統分享：按鈕直接寫「複製文字給家人」", prim.textContent.trim() === "複製文字給家人");
  b.act("share-do"); await sleep(10);
  ok("複製成功：顯示「已複製。打開 LINE，長按輸入框後貼上」", status(b).hint && b.$("share-hint").textContent.includes("已複製") && b.$("share-hint").textContent.includes("打開 LINE，長按輸入框後貼上"));
  ok("複製成功：沒有手動選取的文字框", !status(b).manual);
  onePrimary(b, "分享：複製成功");
}
/* (2) 複製失敗 → 文字框 */
{
  const b = await open((w) => { w.document.execCommand = () => false; });
  b.act("share-do"); await sleep(10);
  const m = status(b).manual;
  ok("複製失敗：出現可以手動選取的文字框，內容是要分享的全文", !!m && m.tagName === "TEXTAREA" && m.value === b.state().share.text && m.value.length > 50);
  ok("文字框是唯讀，可選取，並說明「複製失敗，請選取下方文字後手動複製」", m.readOnly && b.$("share-manual-box").textContent.includes("複製失敗，請選取下方文字後手動複製"));
  onePrimary(b, "分享：複製失敗（文字框）");
}
/* (3) 系統分享丟出錯誤 → 改複製 */
{
  const b = await open((w) => { w.navigator.share = () => Promise.reject(Object.assign(new Error("x"), { name: "NotAllowedError" })); });
  ok("支援系統分享：按鈕寫「傳給家人」", b.primaries()[0].textContent.trim() === "傳給家人");
  b.act("share-do"); await sleep(30);
  ok("系統分享失敗（NotAllowedError）：改成複製文字，並說明", status(b).fb && status(b).hint, JSON.stringify(status(b)));
}
/* (4) 系統分享同步丟錯 */
{
  const b = await open((w) => { w.navigator.share = () => { throw new Error("boom"); }; });
  b.act("share-do"); await sleep(30);
  ok("系統分享同步丟錯：改成複製文字", status(b).fb && status(b).hint);
}
/* (5) 使用者自己關掉分享面板（AbortError）不算失敗 */
{
  const b = await open((w) => { w.navigator.share = () => Promise.reject(Object.assign(new Error("x"), { name: "AbortError" })); });
  b.act("share-do"); await sleep(30);
  ok("使用者關掉分享面板：不顯示錯誤、也不自動複製", !status(b).fb && !status(b).hint && !status(b).manual);
}
/* (6) 分享成功 */
{
  let got = null;
  const b = await open((w) => { w.navigator.share = (d) => { got = d; return Promise.resolve(); }; });
  b.act("share-do"); await sleep(30);
  ok("系統分享成功：傳出預覽上的文字，沒有錯誤提示", got && got.text === b.state().share.text && status(b).ok && !status(b).fb);
}
/* (7) 剪貼簿 API 被拒絕 → 退到 execCommand；兩個都失敗 → 文字框 */
{
  const b = await open((w) => { Object.defineProperty(w.navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("denied")) }, configurable: true }); });
  b.act("share-do"); await sleep(30);
  ok("剪貼簿 API 被拒絕：退回另一種複製方式並成功", status(b).hint);
  const c = await open((w) => { Object.defineProperty(w.navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("denied")) }, configurable: true }); w.document.execCommand = () => false; });
  c.act("share-do"); await sleep(30);
  ok("兩種複製都失敗：顯示文字框", !!status(c).manual);
}
/* (8) 目標頁的分享也一樣 */
{
  const b = await open((w) => { w.document.execCommand = () => false; }, "G2");
  b.act("share-do"); await sleep(10);
  ok("目標頁（G2）的分享：複製失敗同樣出現文字框", !!status(b).manual && status(b).manual.value.includes("目標：長輩住院中，出院後怎麼辦"));
}
/* (9) 列印失敗 */
{
  const b = await open((w) => { w.print = () => { throw new Error("no print"); }; });
  b.act("print");
  ok("列印不支援：顯示說明，改用複製", !!b.$("print-fail"));
  onePrimary(b, "分享：列印失敗");
}
finish();
