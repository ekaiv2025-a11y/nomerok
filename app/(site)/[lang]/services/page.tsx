import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Catalog } from "@/components/Catalog";
import { CatTiles } from "@/components/CatTiles";
import { Crumbs } from "@/components/Crumbs";
import { SiteSearch } from "@/components/SiteSearch";
import { slimMaster } from "@/lib/catalog-slim";
import { CATEGORIES, CATEGORY_GROUPS, GROUP_LABELS, categoryPlural, type CategoryGroup } from "@/lib/categories";
import { cityIn, inScope, pageScopeOf } from "@/lib/cities";
import { langOf, pageMeta, type LangParams } from "@/lib/i18n/page";
import { publicCatalog } from "@/lib/public-catalog";
import { SERVICES_T, groupHref, serviceHref } from "@/lib/site-cats";

export const dynamic = "force-dynamic";
type SP = { searchParams: Promise<{ city?: string; group?: string; bonus?: string }> };

const T = {
  ru: {
    title: (c: string) => `Услуги ${c}: мастера, репетиторы, врачи, уборка`,
    desc: (c: string) => `Частные специалисты ${c} по направлениям: ремонт, уборка, красота, репетиторы, врачи, юристы. Цены, фото работ и отзывы. Пишите напрямую, без комиссии.`,
    all: "Все категории услуг",
  },
  en: {
    title: (c: string) => `Services ${c}: repairs, tutors, doctors, cleaning`,
    desc: (c: string) => `Independent specialists ${c}: repairs, cleaning, beauty, tutors, doctors, lawyers. Prices, photos and reviews. Contact them directly.`,
    all: "All service categories",
  },
  ka: {
    title: (c: string) => `მომსახურება ${c}: ხელოსნები, რეპეტიტორები, ექიმები`,
    desc: (c: string) => `კერძო სპეციალისტები ${c}: რემონტი, დალაგება, სილამაზე, რეპეტიტორები, ექიმები. ფასები, ფოტოები და შეფასებები.`,
    all: "მომსახურების ყველა კატეგორია",
  },
} as const;
const groupOf = (g?: string) => CATEGORY_GROUPS.find((x) => x === g) as CategoryGroup | undefined;

export async function generateMetadata({ params, searchParams }: LangParams & SP): Promise<Metadata> {
  const lang = await langOf(params);
  const sp = await searchParams;
  const city = pageScopeOf(sp.city);
  const c = cityIn(city, lang);
  const g = groupOf(sp.group);
  if (g) return { ...pageMeta(lang, "/services", `${GROUP_LABELS[g][lang]} ${c}`), robots: { index: false, follow: true } };
  return pageMeta(lang, `/services${city === "batumi" ? "" : `?city=${city}`}`, T[lang].title(c), T[lang].desc(c));
}

/** «Услуги» — такая же категория, как остальные: плитки разделов, ниже — лента специалистов. ?group=home — «Дом и ремонт». */
export default async function ServicesPage({ params, searchParams }: LangParams & SP) {
  const lang = await langOf(params);
  const t = T[lang];
  const sp = await searchParams;
  const city = pageScopeOf(sp.city);
  const g = groupOf(sp.group);
  const inGroup = new Set<string>(CATEGORIES.filter((c) => !g || c.group === g).map((c) => c.id));
  const masters = (await publicCatalog(lang).catch(() => [])).filter((m) => inScope(m.city, city) && (!g || [m.category, ...m.extra_categories].some((c) => inGroup.has(c))));
  const n = new Map<string, number>();
  for (const m of masters) if (!m.demo) for (const c of new Set([m.category, ...m.extra_categories])) n.set(c, (n.get(c) ?? 0) + 1);
  const total = masters.filter((m) => !m.demo).length;
  // направления без анкет не показываем: клиент не должен попадать на пустую страницу
  const cats = CATEGORIES.filter((c) => c.id !== "other" && inGroup.has(c.id) && n.get(c.id)).sort((a, b) => n.get(b.id)! - n.get(a.id)!);
  const tile = (id: string) => ({ label: categoryPlural(id, lang), href: serviceHref(lang, id, city), art: `s:${id}` });
  const groups = CATEGORY_GROUPS.map((x) => ({ g: x, cats: cats.filter((c) => c.group === x) })).filter((x) => x.cats.length);
  const name = g ? GROUP_LABELS[g][lang] : SERVICES_T[lang];
  return (
    <div className="pb-6">
      <div className="mx-auto max-w-6xl px-4 pt-1 sm:px-6">
        <SiteSearch city={city} scope={{ label: name, live: true }} />
        <Crumbs lang={lang} items={g ? [{ label: SERVICES_T[lang], href: serviceHref(lang, null, city) }] : []} />
        <h1 className="mt-1 text-[24px] font-bold leading-tight sm:text-[32px]">
          {name} {cityIn(city, lang)} {total > 0 && <span className="font-normal text-muted">{total}</span>}
        </h1>
        <CatTiles lang={lang} items={cats.slice(0, 11).map((c) => tile(c.id))} all={!g && cats.length > 11 ? "#all" : undefined} />
        {g && cats.length > 11 && <CatTiles lang={lang} items={cats.slice(11).map((c) => tile(c.id))} />}
      </div>
      <div className="mt-8">
        <Catalog key={city + (g ?? "")} masters={masters.map(slimMaster)} lang={lang} city={city} feed={sp.bonus !== "1"} />
      </div>
      {!g && (
        <section id="all" className="mx-auto mt-14 max-w-6xl scroll-mt-20 px-4 sm:px-6">
          <h2 className="text-[22px] font-bold sm:text-[24px]">{t.all}</h2>
          <div className="mt-4 gap-x-10 sm:columns-2 lg:columns-3">
            {groups.map((x) => (
              <div key={x.g} className="mb-7 break-inside-avoid">
                <h3 className="text-[17px] font-bold">
                  <Link href={groupHref(lang, x.g, city)} className="inline-flex items-center gap-0.5 hover:text-brand">
                    {GROUP_LABELS[x.g][lang]} <ChevronRight className="h-4 w-4" strokeWidth={2.75} aria-hidden />
                  </Link>
                </h3>
                <ul className="mt-1.5">
                  {x.cats.map((c) => (
                    <li key={c.id}>
                      <Link href={serviceHref(lang, c.id, city)} className="flex justify-between gap-3 py-1.5 text-[15px] hover:text-brand">
                        {categoryPlural(c.id, lang)} <span className="text-muted">{n.get(c.id)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
