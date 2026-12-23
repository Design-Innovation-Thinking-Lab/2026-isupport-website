import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { canListenToLesson, getFirstFreeLessonId } from "@/lib/lesson-access";
import { unstable_cache } from "next/cache";
import { organizationJsonLd } from "@/lib/structured-data";
import VideoCarousel from "@/components/home/VideoCarousel";
import PosterCarousel from "@/components/home/PosterCarousel";
import TourModalDynamic from "@/components/onboarding/TourModalDynamic";
import HeroSlides from "@/components/home/HeroSlides";
import Image from "next/image";
import { stockImage } from "@/lib/stock-image";
import { Universities } from "@/components/layout/Footer";
import { LINE_URL } from "@/components/layout/line";
import { TwDisc, TwIcon, TwWordmark } from "@/components/ui/TwIcon";

export const metadata: Metadata = {
  title: { absolute: "TW iSupport — 失智照顧幫幫我" },
  description:
    "TW iSupport 為失智症家庭照顧者提供實證支持，透過系統化的照顧指南，協助您緩解壓力，提升照護品質與心理韌性。",
};

/** 三張入口卡（插圖 ソコスト：商用可、不須標示；原檔不可散布，見 lib/stock-image.ts）。按鈕字樣與副標照探索期原型；去處照既有首頁。 */
const ENTRY_CARDS = [
  {
    href: "/resources/goal/diagnosis",
    img: stockImage("/images/soco/soco_16169.png"),
    title: (<>覺得家人怪怪的<br />懷疑失智</>),
    desc: (<>認識徵兆、做篩檢<br />到哪裡看診</>),
    more: "看怎麼確認",
  },
  {
    href: "/resources#confirmed",
    img: stockImage("/images/soco/soco_26633.png"),
    title: "家人已確診失智",
    desc: (<>找人照顧、住院<br />補助、預防走失</>),
    more: "看能用的資源",
  },
  {
    href: "/resources/check",
    img: stockImage("/images/soco/soco_11764.png"),
    title: (<>不知道<br />從哪裡開始</>),
    desc: (<>回答幾個問題<br />找出下一步</>),
    more: "開始回答",
  },
];

const getFeaturedLessons = unstable_cache(
  () =>
    db.lesson.findMany({
      where: { module: { published: true } },
      orderBy: [{ module: { position: "asc" } }, { position: "asc" }],
      take: 3,
      include: { module: { select: { title: true } } },
    }),
  ["featured-lessons"],
  { revalidate: 3600, tags: ["learning-modules"] }
);

const LINE_CARD_TEXT =
  "免費註冊並登入後，可以加入「LINE 失智症小幫手」好友。小幫手由 AI 自動回覆，隨時可以詢問照顧上的問題，內容僅供參考，身體狀況與用藥請洽醫師或護理師。";

export default async function HomePage() {
  const featuredLessons = await getFeaturedLessons().catch(() => []);
  const [session, firstFreeLessonId] = await Promise.all([
    auth().catch(() => null),
    getFirstFreeLessonId().catch(() => null),
  ]);
  const isLoggedIn = !!session?.user?.id;
  return (
    <div className="tw-page">
      <TourModalDynamic />
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger -- static JSON-LD built in code, no user content
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd()) }}
      />

      {/* ── 首圖：照片輪播＋標題 ── */}
      <section className="tw-hero">
        <div className="tw-vis">
          <HeroSlides />
        </div>
        <div className="tw-htxt">
          <p className="tw-eyebrow">TW iSupport ― 失智照顧幫幫我</p>
          <h1>
            <span className="tw-u">關於家人失智，</span>
            <br />
            <span className="tw-u">現在遇到什麼問題？</span>
          </h1>
          <p className="tw-hdesc">選一個最接近的狀況，看現在可以做的下一步。</p>
        </div>
      </section>

      <Universities className="tw-unis" />

      {/* 三張入口卡。.care-entry-list 是首次導覽最後一步的聚光燈目標，改名要連 TourModal 一起改 */}
      <div className="tw-hent care-entry-list">
        {ENTRY_CARDS.map((c) => (
          <Link key={c.href} href={c.href} className="tw-ecard">
            <Image src={c.img} alt="" width={1080} height={1080} />
            <span className="tw-etx">
              <b>{c.title}</b>
              <span className="tw-ed">{c.desc}</span>
              <span className="tw-lbtn">{c.more}</span>
            </span>
          </Link>
        ))}
      </div>

      {/* ── 關於 ── */}
      <section className="tw-about" aria-labelledby="about-intro-title">
        <div className="tw-hsh">
          <h2 id="about-intro-title">
            關於
            <TwWordmark />
          </h2>
          <p className="tw-en" aria-hidden="true">About</p>
        </div>
        <p className="tw-lead">
          TW iSupport 專為失智症家庭照顧者打造，透過系統化的照顧指南與線上支持，協助您掌握照顧技巧、減輕身心壓力，找回安穩的生活品質。
        </p>
        <div className="tw-acards">
          <article className="tw-acard">
            <span className="tw-gl" aria-hidden="true"><TwIcon name="users" /></span>
            <h3>專業團隊開發</h3>
            <p>WHO 授權，福林德斯大學與研究團隊本土化轉譯，提供失智實證照顧指南。</p>
          </article>
          <Link href="/modules" className="tw-acard">
            <TwDisc name="play" />
            <h3>隨時隨地都能看、都能聽</h3>
            <p>影片、有聲書與文章，手機或電腦都能使用；有空時看一段，就多一些照顧的方法。</p>
            <span className="tw-more">看照顧指南 →</span>
          </Link>
          {/* LINE 小幫手是會員專屬：訪客去註冊，登入者直接到 LINE 加好友頁 */}
          {isLoggedIn ? (
            <a href={LINE_URL} target="_blank" rel="noopener noreferrer" className="tw-acard">
              <TwDisc name="ask" />
              <h3>會員專屬 LINE 失智症小幫手</h3>
              <p>{LINE_CARD_TEXT}</p>
              <span className="tw-more">加入 LINE 小幫手 →</span>
            </a>
          ) : (
            <Link href="/register" className="tw-acard">
              <TwDisc name="ask" />
              <h3>會員專屬 LINE 失智症小幫手</h3>
              <p>{LINE_CARD_TEXT}</p>
              <span className="tw-more">免費註冊後加入 →</span>
            </Link>
          )}
        </div>
      </section>

      {/* ── 照顧指南：影片與有聲書（沿用既有元件，放在新的色帶上） ── */}
      <section id="video-section" className="tw-band" aria-labelledby="guide-band-title">
        <div className="tw-hsh">
          <h2 id="guide-band-title">照顧指南</h2>
          <p className="tw-en" aria-hidden="true">Guide</p>
        </div>
        <div className="container">
          <p className="tw-band-sub">讓溫柔的聲音，陪伴您的每一步。第一篇免登入即可閱讀，其他篇章請免費註冊後登入閱讀。</p>
          <VideoCarousel />
          {featuredLessons.length > 0 && (
            <>
              <div className="home-section-head" style={{ marginTop: "2.5rem" }}>
                <h3 style={{ fontSize: "28px" }}>精選有聲書</h3>
                <Link href="/modules" className="section-link">查看照顧指南 →</Link>
              </div>
              <div className="home-grid-3">
            {featuredLessons.map((lesson) => {
              const isFree = canListenToLesson(lesson.id, firstFreeLessonId, isLoggedIn);
              const isFirstFree = lesson.id === firstFreeLessonId;
              const duration = Math.ceil((lesson.durationSeconds ?? 0) / 60);
              return (
                <div key={lesson.id} className={`video-card${isFree ? "" : " audio-card-locked"}`}>
                  <Link href={isFree ? `/lessons/${lesson.id}` : "/login"} aria-label={isFree ? (lesson.title ?? undefined) : `${lesson.title}：登入後閱讀`}>
                    <div className="audio-thumb">
                      {isFirstFree && !isLoggedIn && <span className="audio-free-tag">不用登入</span>}
                      <div className="audio-wave" aria-hidden="true">
                        <span /><span /><span /><span /><span />
                        <span /><span /><span /><span />
                      </div>
                      <div className="audio-badge">有聲書 · 約 {duration || "–"} 分鐘</div>
                      {!isFree && (
                        <div className="audio-lock-overlay">
                          <span className="audio-lock-text">登入後閱讀</span>
                          <span className="audio-lock-cta">登入或免費註冊 →</span>
                        </div>
                      )}
                    </div>
                  </Link>
                  <p className="video-eyebrow">{lesson.module.title}</p>
                  <h3 className="video-title">
                    <Link href={isFree ? `/lessons/${lesson.id}` : "/login"} style={{ color: "inherit", textDecoration: "none" }}>
                      {lesson.title}
                    </Link>
                  </h3>
                </div>
              );
            })}
          </div>
            </>
          )}
        </div>
      </section>

      {/* ── 推廣海報 ── */}
      <section className="tw-poster" aria-labelledby="poster-title">
        <div className="tw-hsh">
          <h2 id="poster-title">推廣海報</h2>
          <p className="tw-en" aria-hidden="true">Posters</p>
        </div>
        <div className="container" style={{ paddingTop: "1.5rem" }}>
          <PosterCarousel />
        </div>
      </section>
    </div>
  );
}
