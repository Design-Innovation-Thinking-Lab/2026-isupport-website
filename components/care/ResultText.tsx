import { Fragment } from "react";
import { glossOnce } from "@/lib/care/glossary";
import { linkHref } from "@/lib/care/results";
import type { CityCode, Text } from "@/lib/care/types";

/** 整頁共用的括號白話處理：每個專有名詞只在第一次出現的地方加括號。呼叫順序就是閱讀順序。 */
export function makeGlosser(): (s: string) => string {
  const done = new Set<string>();
  // 同一句話再處理一次時沿用第一次的結果：開發模式 React 會把子元件畫兩次，
  // 不沿用的話第二次會因為「已經加過」而少掉括號，伺服器與瀏覽器畫出來的字就對不上（hydration 錯誤）。
  const seen = new Map<string, string>();
  return (s) => {
    const hit = seen.get(s);
    if (hit !== undefined) return hit;
    const out = glossOnce(s, done);
    seen.set(s, out);
    return out;
  };
}

/**
 * 一句話：純文字、粗體小標、連結。連結目標用該縣市的網址（開新分頁，帶 ↗）。
 * city 是 null（其他縣市）時不會有連結：getResultOther 已經把夾著連結的句子拿掉。
 */
export default function ResultText({ text, city, gloss }: { text: Text; city: CityCode | null; gloss: (s: string) => string }) {
  if (typeof text === "string") return <>{gloss(text)}</>;
  return (
    <>
      {text.map((p, i) => {
        if (typeof p === "string") return <Fragment key={i}>{gloss(p)}</Fragment>;
        if ("b" in p) return <strong key={i}>{p.b}</strong>;
        if (!city) return <Fragment key={i}>{p.label}</Fragment>;
        return (
          <a key={i} href={linkHref(city, p.link)} target="_blank" rel="noopener noreferrer">
            {p.label} ↗
          </a>
        );
      })}
    </>
  );
}
