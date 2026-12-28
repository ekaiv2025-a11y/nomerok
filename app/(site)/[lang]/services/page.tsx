import type { Metadata } from "next";
import Link from "next/link";
import { BonusStrip } from "@/components/BonusStrip";
import { Catalog } from "@/components/Catalog";
import { Crumbs } from "@/components/Crumbs";
import { SiteSearch } from "@/components/SiteSearch";
import { CategoryIcon } from "@/lib/category-icons";
import { slimMaster } from "@/lib/catalog-slim";
import { CATEGORIES, CATEGORY_GROUPS, GROUP_LABELS, categoryPlural } from "@/lib/categories";
import { cityIn, inScope, pageScopeOf } from "@/lib/cities";
import { langOf, pageMeta, type LangParams } from "@/lib/i18n/page";
import { publicCatalog } from "@/lib/public-catalog";
import { SERVICES_T, serviceHref } from "@/lib/site-cats";

export const dynamic = "force-dynamic";
type SP = { searchParams: Promise<{ city?: string }> };

const T = {
  ru: {
    title: (c: string) => `Услуги ${c}: мастера, репетиторы, врачи, уборка`,
    desc: (c: string) => `Частные специалисты ${c} по направлениям: ремонт, уборка, красота, репетиторы, врачи, юристы. Цены, фото работ и отзывы. Пишите напрямую, без комиссии.`,
    lead: "Выберите направление, посмотрите цены, фото работ и отзывы и напишите специалисту напрямую. Бесплатно и без комиссии.",
    list: (c: string) => `Все специалисты ${c}`,
  },
  en: {
    title: (c: string) => `Services ${c}: repairs, tutors, doctors, cleaning`,
    desc: (c: string) => `Independent specialists ${c}: repairs, cleaning, beauty, tutors, doctors, lawyers. Prices, photos and reviews. Contact them directly.`,
    lead: "Choose a category, compare prices, photos and reviews, and message the specialist directly. Free, with no commission.",
    list: (c: string) => `All specialists ${c}`,
  },
  ka: {
    title: (c: string) => `მომსახურება ${c}: ხელოსნები, რეპეტიტორები, ექიმები`,
    desc: (c: string) => `კერძო სპეციალისტები ${c}: რემონტი, დალაგება, სილამაზე, რეპეტიტორები, ექიმები. ფასები, ფოტოები და შეფასებები.`,
    lead: "აირჩიეთ მიმართულება, ნახეთ ფასები, ფოტოები და შეფასებები და მიწერეთ სპეციალისტს პირდაპირ. უფასოდ, საკომისიოს გარეშე.",
    list: (c: string) => `ყველა სპეციალისტი ${c}`,
  },
} as const;

export async function generateMetadata({ params, searchParams }: LangParams & SP): Promise<Metadata> {
  const lang = await langOf(params);
  const city = pageScopeOf((await searchParams).city);
  const c = cityIn(city, lang);
  return pageMeta(lang, `/services${city === "batumi" ? "" : `?city=${city}`}`, T[lang].title(c), T[lang].desc(c));
}

/** «Услуги» — категория каталога: сначала направления, ниже все специалисты с фильтрами. */
export default async function ServicesPage({ params, searchParams }: LangParams & SP) {
  const lang = await langOf(params);
  const t = T[lang];
  const city = pageScopeOf((await searchParams).city);
  const all = await publicCatalog(lang).catch(() => []);
  const masters = all.filter((m) => inScope(m.city, city));
  const n = new Map<string, number>();
  for (const m of masters) if (!m.demo) for (const c of new Set([m.category, ...m.extra_categories])) n.set(c, (n.get(c) ?? 0) + 1);
  const total = masters.filter((m) => !m.demo).length;
  // направления без анкет не показываем: клиент не должен попадать на пустую страницу
  const groups = CATEGORY_GROUPS.map((g) => ({ g, cats: CATEGORIES.filter((c) => c.group === g && c.id !== "other" && n.get(c.id)).sort((a, b) => n.get(b.id)! - n.get(a.id)!) })).filter((x) => x.cats.length);
  return (
    <>
      <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 sm:pt-6">
        <SiteSearch lang={lang} city={city} scope={{ label: SERVICES_T[lang], live: true }} />
        <Crumbs lang={lang} />
        <h1 className="mt-2 text-[28px] font-bold leading-tight sm:text-[38px]">
          {SERVICES_T[lang]} {cityIn(city, lang)} {total > 0 && <span className="font-normal text-muted">{total}</span>}
        </h1>
        <p className="mt-2 max-w-2xl text-[15.5px] leading-relaxed text-[#3a3935]">{t.lead}</p>
        <div className="mt-6 gap-x-8 sm:columns-2 lg:columns-3">
          {groups.map(({ g, cats }) => (
            <section key={g} className="mb-7 break-inside-avoid">
              <h2 className="text-[17px] font-bold">{GROUP_LABELS[g][lang]}</h2>
              <ul className="mt-1.5">
                {cats.map((c) => (
                  <li key={c.id}>
                    <Link href={serviceHref(lang, c.id, city)} className="group -mx-2 flex min-h-11 items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-cream">
                      <CategoryIcon id={c.id} className="h-5 w-5 shrink-0 text-brand" />
                      <span className="min-w-0 flex-1 text-[15.5px] group-hover:text-brand">{categoryPlural(c.id, lang)}</span>
                      <span className="text-[14px] text-muted">{n.get(c.id)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
      <h2 className="mx-auto mb-4 mt-4 max-w-6xl px-4 text-[22px] font-bold sm:px-6 sm:text-[26px]">{t.list(cityIn(city, lang))}</h2>
      <BonusStrip lang={lang} masters={masters} city={city} />
      <Catalog key={city} masters={masters.map(slimMaster)} lang={lang} city={city} />
    </>
  );
}
