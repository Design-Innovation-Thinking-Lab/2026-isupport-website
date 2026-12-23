"use client";

import { useEffect } from "react";

type TourType = "visitor" | "member";

interface TourOverlayProps {
  type: TourType;
  pathname: string;
  onClose: () => void;
}

type Step = {
  element?: string;
  popover: { title: string; description: string; side?: "top" | "bottom" | "left" | "right" };
};

const TOURS: Record<string, { visitor: Step[]; member: Step[] }> = {
  "/": {
    visitor: [
      {
        element: 'a[href="/"]',
        popover: {
          title: "TW iSupport 是什麼？",
          description: "由台北醫學大學、台科大與元智大學三校聯合打造，專為失智症家庭照顧者設計：找照顧資源，也學怎麼照顧。獲 WHO 認可。",
          side: "bottom",
        },
      },
      {
        element: 'a[href="/modules"]',
        popover: {
          title: "您能學到什麼？",
          description: "首頁提供介紹影片；有聲書與文章內容都在「照顧指南」。",
          side: "bottom",
        },
      },
      {
        element: 'a[href="/register"]',
        popover: {
          title: "註冊後閱讀全部篇章",
          description: "第一篇免登入即可閱讀，其他篇章請免費註冊後登入閱讀。",
          side: "bottom",
        },
      },
    ],
    member: [
      {
        element: 'a[href="/"]',
        popover: {
          title: "歡迎加入 TW iSupport！",
          description: "很高興您成為我們的學習夥伴。點擊 TW iSupport 標誌隨時回到首頁。",
          side: "bottom",
        },
      },
      {
        element: 'a[href="/modules"]',
        popover: {
          title: "照顧指南",
          description: "所有篇章都在這裡。點選主題即可展開篇章列表。",
          side: "bottom",
        },
      },
      {
        element: '[data-tour="nav-resources"]',
        popover: {
          title: "照顧資源",
          description: "從家人現在的狀況出發，找到申請長照、找人照顧、補助和諮詢窗口。目前收錄臺北市與新北市。",
          side: "bottom",
        },
      },
      {
        element: 'a[href="/help"]',
        popover: {
          title: "常見問題",
          description: "有任何疑問？查看常見問題；也可以在會員資料頁加入 LINE 小幫手，由 AI 回覆照顧問題。",
          side: "bottom",
        },
      },
    ],
  },
  "/modules": {
    visitor: [
      {
        element: "h1",
        popover: {
          title: "照顧指南",
          description: "涵蓋失智症照護各面向的有聲書與文章內容，可依需要選讀。",
          side: "bottom",
        },
      },
      {
        element: 'a[href="/register"]',
        popover: {
          title: "註冊後閱讀全部篇章",
          description: "第一篇免登入即可閱讀，其他篇章請免費註冊後登入閱讀。",
          side: "bottom",
        },
      },
    ],
    member: [
      {
        element: "h1",
        popover: {
          title: "照顧指南",
          description: "涵蓋失智症照護各面向的有聲書與文章內容，可依需要選讀。",
          side: "bottom",
        },
      },
      {
        element: '[data-tour="nav-resources"]',
        popover: {
          title: "延伸資源",
          description: "可到「照顧資源」依家人現在的狀況，找申請長照、找人照顧、補助和諮詢窗口。",
          side: "bottom",
        },
      },
    ],
  },
  "/resources": {
    visitor: [
      {
        element: "h1",
        popover: {
          title: "照顧資源",
          description: "先選家人現在的狀況：還沒確診、已經確診，或不知道從哪裡開始。每一項都會帶到可以實際去辦的下一步。",
          side: "bottom",
        },
      },
      {
        element: 'a[href="/register"]',
        popover: {
          title: "加入會員享受更多",
          description: "第一篇免登入即可閱讀，其他篇章請免費註冊後登入閱讀。",
          side: "bottom",
        },
      },
    ],
    member: [
      {
        element: "h1",
        popover: {
          title: "照顧資源",
          description: "先選家人現在的狀況：還沒確診、已經確診，或不知道從哪裡開始。每一項都會帶到可以實際去辦的下一步。",
          side: "bottom",
        },
      },
      {
        element: 'a[href="/help"]',
        popover: {
          title: "還有問題？",
          description: "前往「常見問題」，或在會員資料頁加入 LINE 小幫手，由 AI 回覆照顧問題。",
          side: "bottom",
        },
      },
    ],
  },
  "/help": {
    visitor: [
      {
        element: "h1",
        popover: {
          title: "常見問題",
          description: "關於 TW iSupport 平台、照顧指南與照護知識的常見問題解答。",
          side: "bottom",
        },
      },
      {
        element: 'a[href="/register"]',
        popover: {
          title: "還沒加入？",
          description: "第一篇免登入即可閱讀，其他篇章請免費註冊後登入閱讀。",
          side: "bottom",
        },
      },
    ],
    member: [
      {
        element: "h1",
        popover: {
          title: "常見問題",
          description: "關於 TW iSupport 平台、照顧指南與照護知識的常見問題解答。",
          side: "bottom",
        },
      },
      {
        element: 'a[href="/"]',
        popover: {
          title: "隨時回到首頁",
          description: "點擊上方 TW iSupport 標誌即可回到首頁，或使用導覽列切換各頁面。",
          side: "bottom",
        },
      },
    ],
  },
};

/** 手機版（寬度不到 1100px）導覽列的連結收在漢堡選單裡，畫面上看不到；這一步改框住選單按鈕。 */
const MOBILE_NAV_FALLBACK = ".tw-burger";

function isShown(el: Element | null): boolean {
  if (!el) return false;
  const rect = (el as HTMLElement).getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function resolveElement(selector: string): string {
  if (typeof window === "undefined") return selector;
  const el = document.querySelector(selector);
  if (!el) return selector;
  if (isShown(el)) return selector;
  if (selector === 'a[href="/register"]') return 'a[href="/login"]';
  if (selector.startsWith('a[href="/') && selector !== 'a[href="/"]') return isShown(document.querySelector(MOBILE_NAV_FALLBACK)) ? MOBILE_NAV_FALLBACK : selector;
  if (selector.startsWith("[data-tour=")) return isShown(document.querySelector(MOBILE_NAV_FALLBACK)) ? MOBILE_NAV_FALLBACK : selector;
  return selector;
}

function getSteps(type: TourType, pathname: string): Step[] {
  const pageKey = Object.keys(TOURS).find((k) => pathname === k) ?? "/";
  return TOURS[pageKey][type].map((s) =>
    s.element ? { ...s, element: resolveElement(s.element) } : s
  );
}

export default function TourOverlay({ type, pathname, onClose }: TourOverlayProps) {
  useEffect(() => {
    let driverInstance: import("driver.js").Driver | null = null;

    import("driver.js").then(({ driver }) => {
      // 使用者開了「減少動態」就不跑聚光燈移動與平滑捲動
      const still = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      driverInstance = driver({
        animate: !still,
        overlayOpacity: 0.55,
        overlayColor: "#1b2433",
        popoverClass: "tw-tour-pop",
        stagePadding: 6,
        stageRadius: 8,
        smoothScroll: !still,
        allowClose: true,
        showProgress: true,
        progressText: "{{current}} / {{total}}",
        nextBtnText: "下一步 →",
        prevBtnText: "← 上一步",
        doneBtnText: "完成",
        onDestroyStarted: () => {
          driverInstance?.destroy();
          onClose();
        },
        steps: getSteps(type, pathname),
      });

      driverInstance.drive();
    });

    return () => {
      driverInstance?.destroy();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
