import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "常見問題 FAQ",
  description: "TW iSupport 平台使用說明與常見問題解答",
};

const FAQ_SECTIONS = [
  {
    topic: "平台入門",
    items: [
      {
        q: "TW iSupport 是什麼？",
        a: "TW iSupport 是一個專為家庭照顧者設計的線上學習平台，提供失智症照顧指南的有聲書與文章內容，讓您在照顧之餘隨時查閱。",
      },
      {
        q: "我需要先登入才能使用嗎？",
        a: "訪客可免登入觀看首頁的平台介紹影片與照顧指南列表。第一篇免登入即可閱讀，其他篇章需免費註冊並登入。",
      },
      {
        q: "如何完成免費註冊？",
        a: "點擊右上角「免費註冊」，輸入電子信箱與密碼即可建立帳號。請至信箱點選驗證連結，完成驗證後即可登入。",
      },
    ],
  },
  {
    topic: "照顧指南與音訊播放",
    items: [
      {
        q: "手機鎖定螢幕後可以繼續播放嗎？",
        a: "可以！本平台使用 HTML5 音訊技術，支援在鎖定螢幕後繼續播放。您也可以在手機鎖定畫面的媒體控制列中暫停或繼續播放。",
      },
      {
        q: "如果我中途關掉視窗，進度會保存嗎？",
        a: "會。平台每 10 秒自動儲存您目前的播放進度。下次回到同一篇時，系統將提示您從上次停止的地方繼續播放。",
      },
    ],
  },
  {
    topic: "個人資料與設定",
    items: [
      {
        q: "如何更新我的個人資料？",
        a: "目前可透過 Navbar 右上角進入會員資料頁面更新（功能持續開發中）。",
      },
      {
        q: "為什麼平台要我選擇「醫護人員」或「一般民眾」？",
        a: "這是為了讓我們推薦最適合您的照顧指南內容。醫護人員將優先看到臨床照護相關篇章，家庭照顧者則會看到適合新手照顧者的基礎內容。您可以隨時更新身份設定。",
      },
    ],
  },
  {
    topic: "隱私與安全",
    items: [
      {
        q: "平台會保存我的個人敏感資訊嗎？",
        a: "本平台僅收集必要的學習相關資料（電子信箱、身份類型、學習進度），不收集醫療數據。所有資料傳輸均受 HTTPS 加密保護，瀏覽器分頁標題也不包含任何敏感字眼。",
      },
    ],
  },
];

export default function HelpPage() {
  return (
    <div
      className="container"
      style={{ maxWidth: "720px", marginTop: "2rem", marginBottom: "4rem" }}
    >
      <h1 className="page-heading" style={{ marginBottom: "0.5rem" }}>常見問題 FAQ</h1>
      <p className="page-subtitle" style={{ color: "var(--color-text-muted)", marginBottom: "2.5rem" }}>
        找不到答案嗎？以下是使用者最常問的問題，點擊問題即可展開說明。
      </p>

      {FAQ_SECTIONS.map((section) => (
        <div key={section.topic} style={{ marginBottom: "2rem" }}>
          <h2
            style={{
              fontSize: "1.05rem",
              fontWeight: 700,
              color: "var(--color-primary)",
              marginBottom: "1rem",
              paddingBottom: "0.5rem",
              borderBottom: "2px solid var(--color-primary)",
            }}
          >
            {section.topic}
          </h2>

          {section.items.map((item) => (
            <details
              key={item.q}
              style={{
                border: "1px solid var(--color-border)",
                borderRadius: "12px",
                marginBottom: "0.5rem",
                overflow: "hidden",
              }}
            >
              <summary
                style={{
                  padding: "1rem 1.25rem",
                  cursor: "pointer",
                  fontWeight: 500,
                  listStyle: "none",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                {item.q}
                <span
                  style={{
                    color: "var(--color-text-muted)",
                    fontSize: "1.2rem",
                    flexShrink: 0,
                    marginLeft: "1rem",
                  }}
                >
                  +
                </span>
              </summary>
              <div
                style={{
                  padding: "0.75rem 1.25rem 1.25rem",
                  background: "var(--color-background)",
                  color: "var(--color-text-muted)",
                  lineHeight: 1.7,
                  borderTop: "1px solid var(--color-border)",
                }}
              >
                {item.a}
              </div>
            </details>
          ))}
        </div>
      ))}

      <div
        style={{
          marginTop: "2rem",
          textAlign: "center",
          color: "var(--color-text-muted)",
          fontSize: "0.9rem",
        }}
      >
        還有問題？請聯絡研究團隊，我們會盡快回覆。
      </div>
    </div>
  );
}
