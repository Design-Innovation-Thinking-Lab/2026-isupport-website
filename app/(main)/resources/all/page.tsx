import type { Metadata } from "next";
import Link from "next/link";
import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import CityBar from "@/components/care/CityBar";
import ServiceDirectory from "@/components/care/ServiceDirectory";
import { TwIcon } from "@/components/ui/TwIcon";

const getCachedResources = unstable_cache(
  () => db.externalResource.findMany({ orderBy: { reviewedAt: "desc" } }),
  ["external-resources"],
  { revalidate: 3600, tags: ["external-resources"] }
);

export const metadata: Metadata = {
  title: "全部照顧資源",
  description:
    "TW iSupport 精選失智症照護相關外部資源，涵蓋政府資訊、衛教文章、支持團體與輔具申請，由專業團隊定期審查更新。",
};

export default async function AllResourcesPage() {
  // 資料庫連不上時不讓整頁錯誤：地圖照常顯示，清單位置寫明暫時載入不了（null 代表載入失敗，[] 代表真的沒有資料）
  const loaded = await getCachedResources().catch((err: unknown) => {
    console.error("[resources/all] 外部資源清單載入失敗", err);
    return null;
  });
  const resources = loaded ?? [];

  const categories = Array.from(
    new Set(resources.map((r) => r.category).filter(Boolean))
  ) as string[];

  return (
    <div className="tw-page tw-goal tw-allpage">
      <div className="tw-wrap">
        <Link href="/resources" className="tw-back">
          ← 照顧資源
        </Link>
      </div>
      <header className="tw-ghero">
        <span className="tw-ico l" aria-hidden="true">
          <TwIcon name="compass" />
        </span>
        <h1>全部照顧資源</h1>
        <p>長照、補助、輔具等照顧服務怎麼申請（每一欄附官方出處），以及研究團隊整理的外部資源。</p>
        {/* 縣市在頁首切換；其他縣市的說明在下方服務清單裡寫一次 */}
        <CityBar note={false} />
      </header>

      <div className="tw-wrap tw-rbody">
        {/* 16 項照顧服務：分類、申請方式篩選，點進去是單項資源頁（研究者 2026-11-15） */}
        <ServiceDirectory />

        {/* 共照中心地圖 */}
        <section className="tw-card tw-mapcard" aria-labelledby="all-map-h">
          <div className="tw-maphead">
            <span className="tw-gl" aria-hidden="true">
              <TwIcon name="pin" />
            </span>
            <div className="tw-maptx">
              <h2 id="all-map-h">全台失智共照中心地圖</h2>
              <p>點擊地圖可查看各縣市共照中心詳細位置</p>
            </div>
            <a
              className="tw-maplink"
              href="https://www.google.com/maps/d/viewer?mid=1hogVqkwufFOrfBJv3KnoAqoS90csUaE&hl=zh-TW"
              target="_blank"
              rel="noopener noreferrer"
            >
              在 Google 地圖開啟 ↗
            </a>
          </div>
          <iframe
            className="tw-mapframe"
            src="https://www.google.com/maps/d/embed?mid=1hogVqkwufFOrfBJv3KnoAqoS90csUaE&hl=zh-TW"
            width="100%"
            height="390"
            allowFullScreen
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            title="全台失智共照中心地圖"
          />
        </section>

        {/* 分類區塊 */}
        {loaded === null ? (
          <div role="status" className="tw-card tw-empty">
            <p>資源清單暫時載入不了，請稍後重新整理。</p>
            <p>
              想先找人問：<a href="tel:1966">撥打 1966 長照專線 ☎</a>
            </p>
          </div>
        ) : resources.length === 0 ? (
          <div className="tw-card tw-empty">
            <span className="tw-gl" aria-hidden="true">
              <TwIcon name="search" />
            </span>
            <p>目前尚無照顧資源。</p>
            <p>研究團隊將陸續新增，敬請期待。</p>
          </div>
        ) : (
          <div className="tw-xlist">
            {categories.map((cat) => {
              const items = resources.filter((r) => r.category === cat);
              return (
                <section key={cat} className="tw-xcat" aria-labelledby={`all-cat-${cat}`}>
                  <h2 id={`all-cat-${cat}`}>
                    {cat}
                    <span className="tw-xn">{items.length} 個資源</span>
                  </h2>
                  <div className="tw-xgrid">
                    {items.map((resource) => (
                      <article key={resource.id} className="tw-xcard">
                        <h3>{resource.title ?? "（無標題）"}</h3>
                        {resource.summary && <p className="tw-xsum">{resource.summary}</p>}
                        {resource.url && (
                          <Link
                            className="tw-xgo"
                            href={resource.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            前往資源 →
                          </Link>
                        )}
                      </article>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
