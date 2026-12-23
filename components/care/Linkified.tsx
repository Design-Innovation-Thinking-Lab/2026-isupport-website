import { Fragment } from "react";

const URL_RE = /(https?:\/\/[^\s<>"）」，；、]+)/g;

/** 把文字裡的網址變成連結（開新分頁，帶 ↗），其餘照原樣輸出。 */
export default function Linkified({ text }: { text: string }) {
  return (
    <>
      {text.split(URL_RE).map((part, i) =>
        i % 2 === 1 ? (
          <a key={i} href={part} target="_blank" rel="noopener noreferrer">
            {part} ↗
          </a>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}
