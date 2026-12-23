"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { stockImage } from "@/lib/stock-image";

// 首頁頁首的照片（ぱくたそ 25739、25744、25755，免費可商用；圖檔取自頁面下載鈕；原檔不可散布，見 lib/stock-image.ts）。每 5 秒淡入淡出，不放暫停鈕和點點（研究者 11/15）。
const SLIDES = [
  { src: stockImage("/images/photo/25739.jpg"), alt: "示意照片：照顧者陪家人在公園散步" },
  { src: stockImage("/images/photo/25744.jpg"), alt: "示意照片：照顧者在公園聽家人說往事" },
  { src: stockImage("/images/photo/25755.jpg"), alt: "示意照片：照顧者在旁教家人和孫子視訊" },
];

export default function HeroSlides() {
  const [i, setI] = useState(0);

  useEffect(() => {
    // 使用者開了「減少動態」就停在第一張，不輪播
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % SLIDES.length), 5000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="tw-slides" role="group" aria-roledescription="輪播" aria-label="示意照片">
      {SLIDES.map((s, n) => (
        <Image
          key={s.src}
          className={`tw-photo${n === i ? " is-on" : ""}`}
          src={s.src}
          alt={s.alt}
          fill
          sizes="(min-width: 640px) 64vw, 100vw"
          priority={n === 0}
          aria-hidden={n === i ? undefined : true}
        />
      ))}
    </div>
  );
}
