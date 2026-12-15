import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { langOf, pageMeta, type LangParams } from "@/lib/i18n/page";
import { journalArticles } from "@/lib/journal";
import { seoCategoryIds } from "@/lib/seo-categories";
import { SITE_URL } from "@/lib/site";
import { PriceDirectory, type PriceGroup } from "@/components/PriceDirectory";

export const revalidate = 3600;

const TITLE = "Цены на услуги в Батуми и Тбилиси (2026) — справочник NomerOk";
const DESC = "Сколько стоят ремонт, уборка, сантехник, логопед, репетитор, нотариус, переводчик и другие услуги в Батуми и Тбилиси: цены из открытых прайсов с датой проверки.";

export async function generateMetadata({ params }: LangParams): Promise<Metadata> {
  const lang = await langOf(params);
  if (lang !== "ru") return { robots: { index: false } };
  return { ...pageMeta("ru", "/ceny", TITLE, DESC), alternates: { canonical: "/ru/ceny" } };
}

// [текст](/ru/…) в ячейках → просто текст
const plain = (s: string) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").trim();
const MAX_ROWS = 12;

export default async function PricesPage({ params }: LangParams) {
  const lang = await langOf(params);
  if (lang !== "ru") notFound();
  const pages = new Set(seoCategoryIds());
  const groups: PriceGroup[] = [];
  for (const a of await journalArticles()) {
    if (a.city !== "batumi" && a.city !== "tbilisi") continue;
    // первая таблица статьи — основная таблица цен
    const t = a.body.find((b) => "table" in b);
    if (!t || !("table" in t) || t.table.rows.length < 2) continue;
    const cat = a.body.map((b) => ("cta" in b ? b.cat : null)).find(Boolean) ?? a.cats?.[0] ?? null;
    const checked = t.table.caption?.match(/[Пп]роверено\s+(\d{1,2}\s+[а-яё]+\s+\d{4})/)?.[1] ?? null;
    groups.push({
      slug: a.slug,
      topic: a.h1.split(/[:—]/)[0].trim(),
      city: a.city,
      checked,
      head: t.table.head.map(plain),
      rows: t.table.rows.slice(0, MAX_ROWS).map((r) => r.map(plain)),
      more: Math.max(0, t.table.rows.length - MAX_ROWS),
      catHref: cat ? (a.city === "batumi" && pages.has(cat) ? `/ru/services/${cat}` : `/ru?city=${a.city}&cat=${cat}#masters`) : null,
    });
  }
  groups.sort((x, y) => x.topic.localeCompare(y.topic, "ru"));
  const ld = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Цены на услуги в Батуми и Тбилиси",
    itemListElement: groups.map((g, i) => ({ "@type": "ListItem", position: i + 1, name: `${g.topic}: цены`, url: `${SITE_URL}/ru/guide/${g.slug}` })),
  };
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <h1 className="text-[28px] font-bold leading-tight sm:text-[36px]">Сколько стоят услуги в Батуми и Тбилиси</h1>
      <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-muted">
        Цены из открытых прайсов мастеров, клиник, школ и бюро — с датой проверки. Это цены конкретных исполнителей, а не средние по городу: точную сумму всегда уточняйте до начала работы. В каждой теме — ссылка на статью с расчётами и советами.
      </p>
      <PriceDirectory groups={groups} />
      <section className="mt-10 rounded-2xl bg-brand-soft p-5">
        <p className="text-[18px] font-bold">Не нашли свою услугу?</p>
        <p className="mt-1 text-[14px] text-[#3d5a4c]">Опишите задачу — специалисты сами напишут вам и назовут цену.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/ru/request" className="btn-primary h-11 px-5 text-[14px]">
            Оставить заявку
          </Link>
          <Link href="/ru/join" className="btn-ghost h-11 bg-white px-5 text-[14px]">
            Я специалист — разместить анкету
          </Link>
        </div>
      </section>
    </div>
  );
}
