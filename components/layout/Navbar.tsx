"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useState, useEffect, useRef } from "react";
import LogoutFeedbackModal from "@/components/feedback/LogoutFeedbackModal";
import { TwIcon, TwWordmark } from "@/components/ui/TwIcon";
import { useRegion } from "@/components/care/useRegion";
import { RESEARCH_CONSENT_DOC_URL } from "@/lib/research";
import { shouldWaitForResearch } from "@/lib/research-pending";
import type { CityChoice } from "@/lib/care/region";
import CareMenu from "./CareMenu";
import type { CareMenu as CareMenuData } from "./care-menu-data";

const TourOverlay = dynamic(() => import("@/components/onboarding/TourOverlay"), { ssr: false });

// Tour for non-home pages only; homepage tour is handled by TourModal in page.tsx

/**
 * 使用者正在填表的頁面不跳首次導覽（研究者 2026-11-19 定）：登入、註冊、忘記密碼、重設密碼、驗證信，
 * 以及加入研究 /join（受測者掃紙本 QR 後第一次登入就到這頁，導覽會蓋住綁定表單；2026-11-28 照同一前例加入）。
 */
const FORM_PATHS = ["/login", "/register", "/forgot-password", "/reset-password", "/set-password", "/verify-email", "/join"];

/** 這一頁不顯示首次導覽：首頁（由 TourModal 負責）、研究同意書、填表頁。 */
export function isTourFreePath(pathname: string | null): boolean {
  if (!pathname || pathname === "/" || pathname === RESEARCH_CONSENT_DOC_URL) return true;
  return FORM_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

/** 導覽列四個項目，都是連結；「照顧資源」旁另有一顆小箭頭按鈕，負責展開選單。 */
export const NAV_LINKS = [
  { href: "/", label: "首頁" },
  { href: "/modules", label: "照顧指南" },
  { href: "/resources", label: "照顧資源" },
  { href: "/help", label: "常見問題" },
];

/** 目前頁面算不算這個選單項目：自己、或底下的子頁（例如 /resources/check 算「照顧資源」）。首頁只有 "/" 本身算。 */
export function isNavActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

type OpenBy = "mouse" | "keyboard" | "touch";

interface NavbarProps {
  user?: {
    emailAddress?: string | null;
    phoneNumber?: string | null;
    isAdmin?: boolean | null;
    isResearchStaff?: boolean | null;
  } | null;
  /** 「照顧資源」展開選單的資料（伺服器端整理好傳進來）；沒傳就沒有展開選單，「照顧資源」是一般連結。 */
  careMenu?: CareMenuData;
}

export default function Navbar({ user, careMenu }: NavbarProps) {
  const pathname = usePathname();
  // 選單與抽屜記的是「在哪一頁打開的」：換頁就自動收起，不用另外在換頁時關閉
  const [drawerAt, setDrawerAt] = useState<string | null>(null);
  const [menuAt, setMenuAt] = useState<string | null>(null);
  const drawerOpen = drawerAt === pathname;
  const menuOpen = menuAt === pathname;
  // 展開選單是怎麼打開的，決定怎麼收起：
  //   mouse    滑鼠滑過或點箭頭：滑鼠離開選單項目與選單區域就收起
  //   keyboard Tab 到連結、或用鍵盤按箭頭：滑鼠事件不收，要 Tab 移出、按 Esc、或再按箭頭
  //   touch    沒有 hover 的觸控裝置：點箭頭展開，點外面、再點箭頭、點選單裡的連結才收
  const openBy = useRef<OpenBy>("mouse");
  const clickedOpen = useRef(false); // mouse：已經用滑鼠點過箭頭（再點一次才算收合）
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const itemRef = useRef<HTMLLIElement>(null);
  const trigRef = useRef<HTMLButtonElement>(null);
  const splitRef = useRef<HTMLSpanElement>(null);
  const [tipX, setTipX] = useState(100);
  const { region } = useRegion();
  const city: CityChoice = region.city ?? "taipei";

  const [showTour, setShowTour] = useState(false);
  const [tourType, setTourType] = useState<"visitor" | "member">("visitor");
  const tourChecked = useRef(false);
  const [showLogoutFeedback, setShowLogoutFeedback] = useState(false);

  useEffect(() => {
    if (isTourFreePath(pathname)) return; // not marked as checked: the tour can still start on the next page
    if (tourChecked.current) return;
    tourChecked.current = true;
    if (!user) {
      if (!localStorage.getItem("iSupport_visited")) {
        // Tour state is intentionally derived from browser storage after hydration.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setTourType("visitor");
        setShowTour(true);
      }
    } else {
      fetch("/api/profile")
        .then((r) => r.json())
        .then((profile) => {
          if (profile.tourDone) return;
          const showMemberTour = () => {
            setTourType("member");
            setShowTour(true);
          };
          // The research flow always comes first, so the two overlays never stack.
          if (shouldWaitForResearch(profile)) {
            window.addEventListener("research:done", showMemberTour, { once: true });
          } else {
            showMemberTour();
          }
        })
        .catch(() => {});
    }
  }, [user, pathname]);

  // Esc 收起展開選單，焦點回到觸發按鈕；點選單以外的地方（手指或滑鼠）也收起
  useEffect(() => {
    if (!menuOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      clearTimeout(closeTimer.current);
      clickedOpen.current = false;
      setMenuAt(null);
      trigRef.current?.focus();
    }
    function onPointerDown(e: Event) {
      if (itemRef.current?.contains(e.target as Node | null)) return;
      clearTimeout(closeTimer.current);
      clickedOpen.current = false;
      setMenuAt(null);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [menuOpen]);

  function handleTourClose() {
    setShowTour(false);
    if (tourType === "member") {
      fetch("/api/profile/tour-done", { method: "PATCH" }).catch(() => {});
    }
  }

  function closeDrawer() {
    setDrawerAt(null);
  }

  function openMenu(by: OpenBy) {
    clearTimeout(closeTimer.current);
    if (!menuOpen) {
      openBy.current = by;
      clickedOpen.current = false;
    } else if (by === "keyboard") {
      openBy.current = "keyboard"; // 滑鼠打開後又用鍵盤操作：改照鍵盤的規則收
    }
    const split = splitRef.current;
    const mega = itemRef.current?.querySelector(".tw-mega");
    if (split && mega) {
      const r = split.getBoundingClientRect();
      setTipX(r.left + r.width / 2 - mega.getBoundingClientRect().left);
    }
    setMenuAt(pathname);
  }

  function closeMenu() {
    clearTimeout(closeTimer.current);
    clickedOpen.current = false;
    setMenuAt(null);
  }

  /**
   * 滑鼠移開選單項目與選單區域後稍等一下才收起（中間有空隙）。
   * 只有滑鼠打開的會收；鍵盤打開的不被滑鼠事件收掉，觸控裝置的假滑鼠事件也不算。
   */
  function leaveMenu() {
    if (!menuOpen || openBy.current !== "mouse") return;
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setMenuAt(null), 120);
  }

  function hoverOpens() {
    return typeof window.matchMedia === "function" && window.matchMedia("(hover: hover)").matches;
  }

  /** 用鍵盤（Tab）移到連結上才算；滑鼠或手指點連結是要進頁面，不展開。 */
  function keyboardFocused(el: HTMLElement): boolean {
    try {
      return el.matches(":focus-visible");
    } catch {
      return false;
    }
  }

  /**
   * 小箭頭的點擊：
   * - 鍵盤或報讀軟體啟動（沒有滑鼠點擊，detail 為 0）：看到展開就收起，否則以鍵盤規則展開。
   * - 沒有 hover 的觸控裝置：展開、再點收起。
   * - 滑鼠：點開後滑鼠離開就收。滑鼠滑過已經展開時，第一下點箭頭不收（否則剛滑過就按等於關掉），再點一下才收。
   */
  function toggleMenu(fromKeyboard: boolean) {
    if (fromKeyboard) return menuOpen ? closeMenu() : openMenu("keyboard");
    if (!hoverOpens()) return menuOpen ? closeMenu() : openMenu("touch");
    if (menuOpen && (clickedOpen.current || openBy.current === "keyboard")) return closeMenu();
    openMenu("mouse");
    clickedOpen.current = true;
  }

  function resolveLogoutFeedback() {
    setShowLogoutFeedback(false);
    // A bare POST to /api/auth/signout carries no CSRF token and Auth.js rejects it,
    // bouncing the visitor to /login?error=MissingCSRF while still signed in.
    signOut({ redirectTo: "/" });
  }

  const resourcesActive = isNavActive(pathname, "/resources");
  // 研究助理後台入口：管理員與研究助理都看得到（與 lib/require-research-staff 的 isResearchStaffUser 同一條規則；
  // 那支檔案含伺服器程式，不能進這個客戶端元件）。user 由 NavbarServer 從資料庫查來，不是 session 欄位。
  const canSeeResearch = !!user && (user.isAdmin === true || user.isResearchStaff === true);

  return (
    <>
      {showTour && !isTourFreePath(pathname) && <TourOverlay type={tourType} pathname={pathname} onClose={handleTourClose} />}
      <LogoutFeedbackModal open={showLogoutFeedback} onResolve={resolveLogoutFeedback} />
      <div className={`tw-mover${menuOpen ? " is-open" : ""}`} aria-hidden="true" onClick={closeMenu} />
      <header className="tw-site">
        <div className="tw-top">
          <Link href="/" className="tw-logo">
            <TwWordmark />
            <small>失智照顧幫幫我</small>
          </Link>

          <nav className="tw-gnav" aria-label="主選單">
            <ul>
              {NAV_LINKS.map((link) => {
                const active = isNavActive(pathname, link.href);
                if (link.href === "/resources" && careMenu) {
                  return (
                    <li
                      key={link.href}
                      ref={itemRef}
                      className={`tw-mitem${menuOpen ? " is-open" : ""}${resourcesActive ? " is-current" : ""}`}
                      onMouseEnter={() => hoverOpens() && openMenu("mouse")}
                      onMouseLeave={leaveMenu}
                      onBlur={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) closeMenu();
                      }}
                    >
                      {/* 「照顧資源」是連結，直接進頁面；旁邊的小箭頭是另一顆按鈕，負責展開與收合選單 */}
                      <span ref={splitRef} className="tw-msplit" data-tour="nav-resources">
                        <Link
                          href={link.href}
                          className="tw-mlink"
                          aria-current={resourcesActive ? "true" : undefined}
                          onFocus={(e) => keyboardFocused(e.currentTarget) && openMenu("keyboard")}
                          onClick={closeMenu}
                        >
                          {link.label}
                        </Link>
                        <button
                          ref={trigRef}
                          type="button"
                          className="tw-mtrig"
                          aria-expanded={menuOpen}
                          aria-controls="tw-care-menu"
                          aria-label={menuOpen ? "收合照顧資源選單" : "展開照顧資源選單"}
                          onClick={(e) => toggleMenu(e.detail === 0)}
                        >
                          <span className="tw-dn" aria-hidden="true" />
                        </button>
                      </span>
                      <div
                        id="tw-care-menu"
                        className="tw-mwrap"
                        role="region"
                        aria-label="照顧資源選單"
                        inert={!menuOpen}
                        style={{ ["--tx" as string]: `${tipX}px` }}
                        onFocus={(e) => keyboardFocused(e.target as HTMLElement) && openMenu("keyboard")}
                      >
                        <CareMenu menu={careMenu} city={city} onNavigate={closeMenu} />
                      </div>
                    </li>
                  );
                }
                return (
                  <li key={link.href}>
                    <Link href={link.href} aria-current={active ? "page" : undefined} data-tour={link.href === "/resources" ? "nav-resources" : undefined}>
                      {link.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* 順序（由左到右）：登入或後台連結、會員資料或免費註冊標籤。登入與免費註冊相鄰，後台連結與會員資料相鄰。LINE 小幫手是會員專屬，入口在會員資料頁，導覽列不放。 */}
          <div className="tw-util">
            {user ? (
              <>
                {user.isAdmin && (
                  <Link href="/admin" className="tw-u">
                    管理後台
                  </Link>
                )}
                {canSeeResearch && (
                  <Link href="/research" className="tw-u">
                    研究助理後台
                  </Link>
                )}
              </>
            ) : (
              <Link href="/login" className="tw-u">
                登入
              </Link>
            )}
          </div>

          <div className="tw-tabwrap">
            <button
              type="button"
              className="tw-burger"
              onClick={() => setDrawerAt(drawerOpen ? null : pathname)}
              aria-label={drawerOpen ? "關閉選單" : "開啟選單"}
              aria-expanded={drawerOpen}
              aria-controls="tw-drawer"
            >
              <i />
            </button>
            {user ? (
              <Link href="/member" className="tw-tab" aria-current={pathname === "/member" ? "page" : undefined}>
                <span className="tw-tc" aria-hidden="true">
                  <TwIcon name="users" />
                </span>
                <span className="tw-t">會員資料</span>
              </Link>
            ) : (
              <Link href="/register" className="tw-tab">
                <span className="tw-tc" aria-hidden="true">
                  <TwIcon name="file" />
                </span>
                <span className="tw-t">免費註冊</span>
              </Link>
            )}
          </div>
        </div>

        <div id="tw-drawer" className="tw-drawer" hidden={!drawerOpen}>
          {NAV_LINKS.map((link) => (
            <Link key={link.href} href={link.href} onClick={closeDrawer} aria-current={isNavActive(pathname, link.href) ? "page" : undefined}>
              {link.label}
            </Link>
          ))}
          {/* 頁面連結在前，帳號項目（登入，或會員與後台連結）在後 */}
          {user ? (
            <>
              <Link href="/member" onClick={closeDrawer}>
                會員資料
              </Link>
              {user.isAdmin && (
                <Link href="/admin" onClick={closeDrawer}>
                  管理後台
                </Link>
              )}
              {canSeeResearch && (
                <Link href="/research" onClick={closeDrawer}>
                  研究助理後台
                </Link>
              )}
              <button type="button" onClick={() => setShowLogoutFeedback(true)}>
                登出
              </button>
            </>
          ) : (
            <Link href="/login" onClick={closeDrawer}>
              登入
            </Link>
          )}
        </div>
      </header>
    </>
  );
}
