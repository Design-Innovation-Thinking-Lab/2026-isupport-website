import Link from "next/link";
import type { CityChoice } from "@/lib/care/region";
import { TwDisc } from "@/components/ui/TwIcon";
import type { CareMenu as CareMenuData } from "./care-menu-data";

function Arrow() {
  return (
    <svg className="tw-ca" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <circle cx="10" cy="10" r="10" fill="currentColor" />
      <path d="M5.5 10h8M10.2 6.4 13.8 10l-3.6 3.6" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** 展開選單的面板：左欄「從遇到的事找」、右欄「從服務類別找」、下方兩個外部入口。版型照原型 megamenu.html 的 A 版。 */
export default function CareMenu({ menu, city, onNavigate }: { menu: CareMenuData; city: CityChoice; onNavigate: () => void }) {
  return (
    <div className="tw-mega">
      <div className="tw-mhead">
        <Link href="/resources" className="tw-ttl" onClick={onNavigate}>
          照顧資源
          <Arrow />
        </Link>
      </div>
      <div className="tw-mbody">
        <div className="tw-mg-goal">
          <Link href="/resources" className="tw-mh" onClick={onNavigate}>
            從遇到的事找
            <Arrow />
          </Link>
          <ul className="tw-glist">
            {menu.goals.map((g) => (
              <li key={g.href}>
                <Link href={g.href} onClick={onNavigate}>
                  <TwDisc name={g.icon} />
                  {g.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="tw-mg-cat">
          <Link href="/resources/all" className="tw-mh" onClick={onNavigate}>
            從服務類別找
            <Arrow />
          </Link>
          <div className="tw-cats">
            {menu.topics
              .filter((t) => t.services[city].length > 0)
              .map((t) => (
                <div className="tw-cat" key={t.label}>
                  <Link href="/resources/all" onClick={onNavigate}>
                    <span className="tw-chd">
                      <TwDisc name={t.icon} />
                    </span>
                    <p className="tw-cname">{t.label}</p>
                  </Link>
                  <ul className="tw-kids">
                    {t.services[city].map((s) => (
                      <li key={s.href}>
                        <Link href={s.href} onClick={onNavigate}>
                          {s.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
          </div>
        </div>
        <div className="tw-mg-links">
          <Link href="/resources/all" className="tw-mh" onClick={onNavigate}>
            研究團隊整理的外部資源
            <Arrow />
          </Link>
          <Link href="/resources/centers" className="tw-mh" onClick={onNavigate}>
            失智共照中心名單
            <Arrow />
          </Link>
        </div>
      </div>
    </div>
  );
}
