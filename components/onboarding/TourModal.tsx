"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { TwDisc, type TwIconName } from "@/components/ui/TwIcon";
import { shouldWaitForResearch } from "@/lib/research-pending";

// 最後一步的聚光燈打在首頁三張入口卡上（2026-11-14 首頁改版，原本的「開始學習」按鈕已拿掉）
const SPOTLIGHT_TARGET = ".care-entry-list";

/** 使用者開了「減少動態」：不跑位移、淡入與脈動，內容直接出現。 */
function reducedMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// 圖示用新版的線稿圖示（TwIcon），不再用表情符號；文字不變。
const SLIDES: { title: string; description: string; icon: TwIconName }[] = [
  {
    title: "歡迎來到 TW iSupport",
    description:
      "由臺北醫學大學、台科大與元智大學三校聯合打造，獲 WHO 認可，專為失智症家庭照顧者設計：找照顧資源，也學怎麼照顧。",
    icon: "heart",
  },
  {
    title: "照顧資源",
    description:
      "從家人現在的狀況出發，找到申請長照、找人照顧、補助和諮詢窗口。目前收錄臺北市與新北市。",
    icon: "compass",
  },
  {
    title: "照顧指南",
    description:
      "收錄有聲書與文章內容，可依需要選讀；第一篇免登入即可閱讀，其他篇章請免費註冊後登入閱讀。",
    icon: "play",
  },
  {
    title: "常見問題",
    description:
      "關於平台使用、照顧指南內容與照護知識的常見問題解答；註冊會員也可以在會員資料頁加入 LINE 小幫手，由 AI 回覆照顧問題。",
    icon: "ask",
  },
  {
    title: "準備好了嗎？",
    description: "首頁上方有三個入口，選一個最接近家人狀況的，看現在可以做的下一步。",
    icon: "steps",
  },
];

export default function TourModal() {
  const [visible, setVisible] = useState(false);
  const [current, setCurrent] = useState(0);
  const [spotlightMode, setSpotlightMode] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  // 研究流程（同意 → 人口學）一律先於 tour；true 表示 tour 需等研究流程結束才顯示。
  const [waitForResearch, setWaitForResearch] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const isAnimating = useRef(false);
  const pulseTween = useRef<gsap.core.Tween | null>(null);
  // 開啟前拿著焦點的元素（undefined＝還沒記；null＝當時沒有可還原的元素）
  const opener = useRef<HTMLElement | null | undefined>(undefined);
  // 關閉的那一刻把焦點還給原處時，不能被「拉回視窗」的守門攔回去
  const trapOn = useRef(false);

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => {
        if (r.ok) return r.json();
        return null;
      })
      .then((profile) => {
        if (profile) {
          // 已登入：以 DB tourDone 為準，localStorage 不適用
          setIsLoggedIn(true);
          if (!profile.tourDone) {
            // 研究流程（同意 → 人口學）一律先於導覽 tour：
            // 若研究流程仍待進行，先不顯示，交由輪詢 effect 等它結束後再顯示，避免兩者打架。
            if (shouldWaitForResearch(profile)) {
              setWaitForResearch(true);
            } else {
              setVisible(true);
            }
          }
        } else {
          // 未登入：以 localStorage 為準
          if (!localStorage.getItem("iSupport_visited")) {
            localStorage.setItem("iSupport_visited", "1");
            setVisible(true);
          }
        }
      })
      .catch(() => {
        if (!localStorage.getItem("iSupport_visited")) {
          localStorage.setItem("iSupport_visited", "1");
          setVisible(true);
        }
      });
  }, []);

  // 等研究流程結束後才顯示 tour（輪詢旗標，避免事件時序/閉包不穩）。
  useEffect(() => {
    if (!waitForResearch) return;
    const w = window as unknown as { __researchDone?: boolean };
    const id = setInterval(() => {
      if (w.__researchDone) {
        clearInterval(id);
        setWaitForResearch(false);
        setVisible(true);
      }
    }, 400);
    return () => clearInterval(id);
  }, [waitForResearch]);

  function animateIn(fromRight: boolean) {
    if (!cardRef.current || reducedMotion()) return;
    const targets = cardRef.current.querySelectorAll("[data-anim]");
    gsap.fromTo(
      targets,
      { opacity: 0, x: fromRight ? 40 : -40 },
      { opacity: 1, x: 0, duration: 0.35, stagger: 0.07, ease: "power2.out" }
    );
  }

  useEffect(() => {
    if (visible) animateIn(true);
  }, [visible]);

  // 歡迎視窗是對話框：打開時焦點移進視窗；Tab 只在視窗內循環；背景的東西拿不到焦點；Esc 等於「跳過」。
  // 導覽視窗是非同步出現的，出現時焦點可能還在背景某個元素，所以記下那個元素，關閉後還給它。
  useEffect(() => {
    if (!visible || spotlightMode) return;
    if (opener.current === undefined) opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    trapOn.current = true;
    const card = cardRef.current;
    card?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });

    const focusables = () => [...(cardRef.current?.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]") ?? [])];
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        return close();
      }
      if (e.key !== "Tab") return;
      const list = focusables();
      if (list.length === 0) return;
      const active = document.activeElement;
      const inside = !!cardRef.current && cardRef.current.contains(active);
      if (!inside || (e.shiftKey && active === list[0]) || (!e.shiftKey && active === list[list.length - 1])) {
        e.preventDefault();
        (e.shiftKey ? list[list.length - 1] : list[0]).focus();
      }
    }
    // 滑鼠點到背景、或程式把焦點丟到背景時，拉回視窗裡
    function onFocusIn(e: FocusEvent) {
      if (trapOn.current && cardRef.current && e.target instanceof Node && !cardRef.current.contains(e.target)) {
        (cardRef.current.querySelector<HTMLElement>("h2") ?? focusables()[0])?.focus({ preventScroll: true });
      }
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocusIn);
    };
    // close 每次渲染都是新函式，但它只用到 ref 與固定的 setState，用第一次的即可
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, spotlightMode]);

  /** 關閉後把焦點還給開啟前的元素；那個元素不在了就移到 main。 */
  function restoreFocus() {
    const el = opener.current;
    opener.current = undefined;
    if (el && el !== document.body && el.isConnected) return el.focus({ preventScroll: true });
    const main = document.querySelector<HTMLElement>("main");
    if (!main) return;
    if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
    main.focus({ preventScroll: true });
  }

  function goTo(next: number) {
    if (isAnimating.current || !cardRef.current) return;
    if (reducedMotion()) return setCurrent(next);
    isAnimating.current = true;
    const forward = next > current;
    const targets = cardRef.current.querySelectorAll("[data-anim]");
    gsap.to(targets, {
      opacity: 0,
      x: forward ? -40 : 40,
      duration: 0.2,
      ease: "power2.in",
      onComplete: () => {
        setCurrent(next);
        requestAnimationFrame(() => {
          animateIn(forward);
          isAnimating.current = false;
        });
      },
    });
  }

  function close() {
    pulseTween.current?.kill();
    const target = document.querySelector<HTMLElement>(SPOTLIGHT_TARGET);
    if (target) gsap.set(target, { scale: 1, clearProps: "position,zIndex" });
    trapOn.current = false;
    setVisible(false);
    setSpotlightMode(false);
    setCurrent(0);
    restoreFocus();
    if (isLoggedIn) {
      fetch("/api/profile/tour-done", { method: "PATCH" }).catch(() => {});
    }
  }

  function activateSpotlight() {
    if (!cardRef.current) return;
    const target = document.querySelector(SPOTLIGHT_TARGET);
    // 找不到入口卡（例如之後首頁又改版）就直接結束導覽，不留一層黑幕
    if (!target) return close();
    const still = reducedMotion();
    target.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" });
    if (still) return setSpotlightMode(true);
    gsap.to(cardRef.current, {
      opacity: 0,
      scale: 0.95,
      duration: 0.25,
      ease: "power2.in",
      onComplete: () => setSpotlightMode(true),
    });
  }

  useEffect(() => {
    if (!spotlightMode) return;

    const target = document.querySelector<HTMLElement>(SPOTLIGHT_TARGET);
    if (!target) return;

    // 入口卡浮到黑幕上方，輕微放大提示可以點
    gsap.set(target, { position: "relative", zIndex: 201 });
    if (!reducedMotion()) {
      pulseTween.current = gsap.to(target, {
        scale: 1.02,
        repeat: -1,
        yoyo: true,
        duration: 0.8,
        ease: "sine.inOut",
      });
    }

    function handleTargetClick() { close(); }
    target.addEventListener("click", handleTargetClick);

    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    window.addEventListener("keydown", handleEsc);

    // 等捲到入口卡的動畫結束後才把「使用者捲動」當成關閉
    function handleScroll() { close(); }
    const scrollTimer = setTimeout(() => {
      window.addEventListener("scroll", handleScroll, { passive: true });
    }, 900);

    return () => {
      clearTimeout(scrollTimer);
      target.removeEventListener("click", handleTargetClick);
      window.removeEventListener("keydown", handleEsc);
      window.removeEventListener("scroll", handleScroll);
      pulseTween.current?.kill();
      gsap.set(target, { scale: 1, clearProps: "position,zIndex" });
    };
  }, [spotlightMode]);

  if (!visible) return null;

  // ── Spotlight mode ──
  if (spotlightMode) {
    return (
      // key 不同才會重建元素；否則 React 沿用介紹卡那個被 gsap 設成透明的 div，黑幕就看不到
      <div key="tour-spotlight" className="tw-tour-spot">
        <div className="tw-tour-scrim" />
        <button type="button" className="tw-tour-close" onClick={close}>
          關閉 ×
        </button>
      </div>
    );
  }

  // ── Slide mode ──
  const slide = SLIDES[current];
  const isFirst = current === 0;
  const isLast = current === SLIDES.length - 1;

  return (
    <div key="tour-slides" className="tw-tour-back" onClick={close}>
      <div ref={cardRef} className="tw-tour-card" role="dialog" aria-modal="true" aria-labelledby="tw-tour-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" data-anim className="tw-tour-skip" onClick={close}>
          跳過
        </button>

        <div data-anim className="tw-tour-ico">
          <TwDisc name={slide.icon} />
        </div>

        <div data-anim className="tw-tour-body">
          <h2 id="tw-tour-title" tabIndex={-1}>{slide.title}</h2>
          <p>{slide.description}</p>
        </div>

        {/* 進度點：每一個都是按鈕，可直接跳到那一頁 */}
        <div data-anim className="tw-tour-dots">
          {SLIDES.map((_, i) => (
            <button
              key={i}
              type="button"
              className="tw-tour-dot"
              aria-current={i === current ? "step" : undefined}
              onClick={() => i !== current && goTo(i)}
              aria-label={`第 ${i + 1} 頁`}
            />
          ))}
        </div>

        <div data-anim className="tw-tour-nav">
          <button type="button" className="tw-tour-btn tw-tour-prev" onClick={() => !isFirst && goTo(current - 1)} disabled={isFirst}>
            ← 上一步
          </button>
          {!isLast ? (
            <button type="button" className="tw-tour-btn tw-tour-next" onClick={() => goTo(current + 1)}>
              下一步 →
            </button>
          ) : (
            <button type="button" className="tw-tour-btn tw-tour-next" onClick={activateSpotlight}>
              開始使用 →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
