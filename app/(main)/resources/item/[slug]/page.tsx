import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ApplyLongTerm from "@/components/care/ApplyLongTerm";
import CityBar from "@/components/care/CityBar";
import ResourceItem from "@/components/care/ResourceItem";
import { TwIcon } from "@/components/ui/TwIcon";
import { itemSlug, serviceBySlug } from "@/lib/care/directory";
import { SERVICES } from "@/lib/care/services";

/** 16 項服務各一頁，網址是服務代號（底線換連字號）。 */
export function generateStaticParams() {
  return SERVICES.map((s) => ({ slug: itemSlug(s.id) }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const s = serviceBySlug((await params).slug);
  return s ? { title: s.name, description: s.what } : {};
}

export default async function ResourceItemPage({ params }: { params: Promise<{ slug: string }> }) {
  const service = serviceBySlug((await params).slug);
  if (!service) notFound();
  return (
    <div className="tw-page tw-goal tw-item">
      <div className="tw-wrap">
        <Link href="/resources/all#services" className="care-back tw-back">
          ← 全部照顧資源
        </Link>
      </div>
      <header className="tw-ghero">
        <span className="tw-ico l" aria-hidden="true">
          <TwIcon name="file" />
        </span>
        <h1>
          {service.name}
          {service.sub ? `（${service.sub}）` : ""}
        </h1>
        <p>{service.topic}</p>
        {/* 其他縣市的說明在下方「目前地區」旁寫一次 */}
        <CityBar note={false} />
      </header>
      <div className="tw-wrap tw-rbody">
        <ResourceItem service={service} />
        {service.ltc && <ApplyLongTerm />}
      </div>
    </div>
  );
}
