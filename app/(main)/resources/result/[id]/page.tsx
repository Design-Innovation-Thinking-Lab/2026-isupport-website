import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ResultView from "@/components/care/ResultView";
import { parseResultId } from "@/lib/care/check";

export const metadata: Metadata = {
  title: "建議的下一步",
  description: "依回答列出現在可以做的下一步。",
};

export default async function ResultPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ city?: string | string[] }>;
}) {
  const { id: raw } = await params;
  const id = parseResultId(raw);
  if (!id) notFound();
  const sp = await searchParams;
  const city = Array.isArray(sp.city) ? sp.city[0] : (sp.city ?? null);
  // 版面（頁首色帶、卡片）由 ResultView 自己帶，最外層是 .tw-page.tw-goal
  return <ResultView id={id} cityParam={city} />;
}
