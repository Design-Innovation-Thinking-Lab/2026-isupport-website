/**
 * TW iSupport 前測表單 → 網站受測者名單
 *
 * 裝在「前測 Google Form 的回覆試算表」上（擴充功能 → Apps Script）。
 * 每次有人送出表單，就把那一筆回覆送到網站；sendAll() 可把試算表現有每一列重送一次（補匯或修正後重送）。
 * 同一個研究編號重送不會重複建立，也不會解除受測者已綁定的帳號；網站只補還是空的欄位，
 * 已有的姓名、電話（含助理在後台改過的）與第一次的表單答案都不會被覆寫。
 * 同一人第二次送出的答案和第一次不同時，網站不覆寫，這裡的執行紀錄會印出提醒，請研究者到試算表比對。
 *
 * 需要在「專案設定 → 指令碼屬性」新增兩個屬性（不要寫進程式碼）：
 *   IMPORT_URL    = https://www.twisupport.com/api/research/form-import
 *   IMPORT_SECRET = 與 Vercel 環境變數 FORM_IMPORT_SECRET 相同的一串字
 * 安裝步驟見同資料夾 README.md。
 */

function getConfig_() {
  var props = PropertiesService.getScriptProperties();
  // 去掉貼上時夾帶的前後空白與引號，避免網址變成 404、密鑰變成 401
  var url = (props.getProperty('IMPORT_URL') || '').trim().replace(/^['"`]+|['"`]+$/g, '');
  var secret = (props.getProperty('IMPORT_SECRET') || '').trim().replace(/^['"`]+|['"`]+$/g, '');
  if (!url || !secret) {
    throw new Error('請先在「專案設定 → 指令碼屬性」設定 IMPORT_URL 與 IMPORT_SECRET');
  }
  return { url: url, secret: secret };
}

function post_(config, values, submittedAt) {
  var response = UrlFetchApp.fetch(config.url, {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + config.secret },
    payload: JSON.stringify({ values: values, submittedAt: submittedAt }),
    muteHttpExceptions: true,
  });
  var code = response.getResponseCode();
  var text = response.getContentText();
  if (code !== 200) {
    // 網址錯時網站回整頁 HTML，只留開頭，並印出實際打的網址方便對照
    console.error('匯入失敗 HTTP ' + code + '（網址 ' + config.url + '）：' + text.slice(0, 300));
  } else if (text.indexOf('"answersDiffer":true') >= 0) {
    console.warn('同一位受測者再次送出，答案和第一次不同，網站保留第一次的答案：' + text);
  } else {
    console.log('匯入成功：' + text);
  }
  return code;
}

/** 觸發條件「提交表單時」會呼叫這一支。e.namedValues 是 { 題目標題: [答案] }。 */
function onFormSubmitToSite(e) {
  var config = getConfig_();
  var values = e && e.namedValues ? e.namedValues : {};
  post_(config, values, new Date().toISOString());
}

/** 手動執行：把試算表裡現有的每一列回覆都送一次。 */
function sendAll() {
  var config = getConfig_();
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  var range = sheet.getDataRange();
  var data = range.getDisplayValues();
  var raw = range.getValues();
  if (data.length < 2) {
    console.log('試算表沒有回覆');
    return;
  }
  var headers = data[0];
  // 表單回覆試算表第一欄是送出時間（時間戳記／Timestamp）
  var tsCol = -1;
  for (var h = 0; h < headers.length; h++) {
    if (headers[h] === '時間戳記' || headers[h] === 'Timestamp') { tsCol = h; break; }
  }
  var ok = 0;
  var failed = 0;
  for (var r = 1; r < data.length; r++) {
    var values = {};
    for (var c = 0; c < headers.length; c++) {
      if (headers[c]) values[headers[c]] = [data[r][c]];
    }
    var ts = tsCol >= 0 ? raw[r][tsCol] : null;
    var submittedAt = ts instanceof Date ? ts.toISOString() : null;
    var code = post_(config, values, submittedAt);
    if (code === 200) ok++; else failed++;
  }
  console.log('完成：成功 ' + ok + ' 筆，失敗 ' + failed + ' 筆');
}
