import Link from "next/link";
import { TwWordmark } from "@/components/ui/TwIcon";
import { LINE_URL } from "./line";

/** 三校：首頁首圖下方與頁尾共用同一行字（研究者 11/15：不用學校標誌圖）。 */
export function Universities({ className }: { className: string }) {
  return (
    <p className={className}>
      <span className="tw-lb">三校聯合</span>
      <span className="tw-nm">
        <span>臺北醫學大學</span>
        <i aria-hidden="true">×</i>
        <span>國立臺灣科技大學</span>
        <i aria-hidden="true">×</i>
        <span>元智大學</span>
      </span>
    </p>
  );
}

/** isSignedIn 由版面（layout）傳入；LINE 小幫手是會員專屬，只有登入者看得到頁尾的 LINE 連結。 */
export default function Footer({ isSignedIn }: { isSignedIn: boolean }) {
  return (
    <footer className="tw-foot">
      <div className="tw-ftop">
        <div className="tw-fbrand">
          <TwWordmark />
          <small>失智照顧幫幫我</small>
        </div>
        <nav className="tw-fnav" aria-label="頁尾選單">
          <Link href="/modules">照顧指南</Link>
          <Link href="/help">常見問題</Link>
          <Link href="/resources">照顧資源</Link>
          {isSignedIn && (
            <a href={LINE_URL} target="_blank" rel="noopener noreferrer">
              LINE 失智症小幫手
            </a>
          )}
        </nav>
      </div>

      <p className="tw-fsrc">資料來源：世界衛生組織（WHO）iSupport ｜ 研究資源由科技部支持</p>

      <div className="tw-fteam">
        <div>
          <h3>澳大利亞地區</h3>
          <p>
            <strong>專案負責人：</strong>肖東霞教授（Professor Lily Xiao）
          </p>
          <p>
            College of Nursing and Health Sciences, Flinders University
            <br />
            GPO Box 2100, Adelaide, SA 5001
          </p>
          <p>電話 +61-8-82013419</p>
          <p>
            Email <a href="mailto:lily.xiao@flinders.edu.au">lily.xiao@flinders.edu.au</a>
          </p>
        </div>
        <div>
          <h3>台灣地區</h3>
          <p>
            <strong>專案負責人：</strong>張佳琪教授、鄭姸君護理師、蔡沛桓護理師
          </p>
          <p>
            臺北醫學大學 護理學院
            <br />
            臺北市信義區吳興街 250 號
          </p>
          <p>電話 +886-2-27361661 | +886-955-987-535</p>
          <p>
            Email <a href="mailto:cchang@tmu.edu.tw">cchang@tmu.edu.tw</a>、<a href="mailto:m452112016@tmu.edu.tw">m452112016@tmu.edu.tw</a>
          </p>
        </div>
      </div>

      <Universities className="tw-funis" />
    </footer>
  );
}
