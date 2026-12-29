import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { BoardGrid } from "@/components/board/BoardCard";
import { CityPick } from "@/components/CityPick";
import { MasterCard } from "@/components/MasterCard";
import { RequestBand } from "@/components/RequestBand";
import { SiteSearch } from "@/components/SiteSearch";
import { boardHref, publicItem } from "@/lib/board";
import { listBoard } from "@/lib/board-db";
import { cityIn, scopeOf } from "@/lib/cities";
import { findMasters } from "@/lib/find-masters";
import { langOf, pageMeta, type LangParams } from "@/lib/i18n/page";
import { serviceHref } from "@/lib/site-cats";
import { realtyLink, suggestCats } from "@/lib/site-suggest";

export const dynamic = "force-dynamic";
type SP = { q?: string | string[]; city?: string };

const T = {
  ru: { title: "Поиск", h: (q: string) => `«${q}»`, cats: "Категории", spec: "Специалисты", ads: "Объявления", all: "Смотреть всех", allAds: "Все объявления", none: "Ничего не нашлось", noneText: "Попробуйте другое слово или выберите категорию.", other: (n: number) => `Есть в других городах: ${n}. Показать по всей Грузии`, start: "Напишите, что ищете: услугу или вещь.", noSpec: "Специалистов по этому запросу здесь пока нет.", noAds: "Объявлений по этому запросу пока нет.", post: "Разместить своё" },
  en: { title: "Search", h: (q: string) => `“${q}”`, cats: "Categories", spec: "Specialists", ads: "Ads", all: "See all", allAds: "All ads", none: "Nothing found", noneText: "Try another word or choose a category.", other: (n: number) => `Found in other cities: ${n}. Show all of Georgia`, start: "Type what you need: a service or an item.", noSpec: "No specialists for this search here yet.", noAds: "No ads for this search yet.", post: "Post yours" },
  ka: { title: "ძებნა", h: (q: string) => `«${q}»`, cats: "კატეგორიები", spec: "სპეციალისტები", ads: "განცხადებები", all: "ყველას ნახვა", allAds: "ყველა განცხადება", none: "ვერაფერი მოიძებნა", noneText: "სცადეთ სხვა სიტყვა ან აირჩიეთ კატეგორია.", other: (n: number) => `სხვა ქალაქებში: ${n}. მთელი საქართველო`, start: "დაწერეთ, რას ეძებთ: მომსახურებას თუ ნივთს.", noSpec: "ამ ძიებით სპეციალისტები აქ ჯერ არ არიან.", noAds: "ამ ძიებით განცხადებები ჯერ არ არის.", post: "განათავსეთ თქვენი" },
} as const;

export async function generateMetadata({ params }: LangParams): Promise<Metadata> {
  const lang = await langOf(params);
  return { ...pageMeta(lang, "/search", T[lang].title), robots: { index: false, follow: true } };
}

/** Общий поиск: подходящие категории, специалисты и объявления. */
export default async function SearchPage({ params, searchParams }: LangParams & { searchParams: Promise<SP> }) {
  const lang = await langOf(params);
  const t = T[lang];
  const sp = await searchParams;
  const q = String(Array.isArray(sp.q) ? sp.q[0] : (sp.q ?? "")).trim().slice(0, 80);
  const city = scopeOf(sp.city);
  const c = city === "all" ? undefined : city;
  // «снять квартиру» — сразу в «Недвижимость» с нужным фильтром
  const realty = realtyLink(q, lang, city);
  if (realty) redirect(realty);
  const cats = suggestCats(q, lang, city, 6);
  const [spec, ads] = q ? await Promise.all([findMasters(q, lang, city), listBoard({ q, city: c }, 8).catch(() => ({ items: [], total: 0 }))]) : [{ list: [], cat: null, elsewhere: 0 }, { items: [], total: 0 }];
  // что искали: услугу или вещь — тот раздел и показываем первым
  const things = cats[0] && !cats[0].href.includes("/services");
  const reqHref = `/${lang}/request?${new URLSearchParams({ ...(spec.cat ? { category: spec.cat } : {}), ...(c ? { city: c } : {}), ...(q.length > 2 ? { text: q } : {}) })}`;
  const wantSpec = spec.list.length > 0 || (!!spec.cat && !things);
  const head = (h: string, n: number, href: string | null, label: string) => (
    <div className="flex items-end justify-between gap-3">
      <h2 className="text-[21px] font-bold sm:text-[24px]">
        {h} {n > 0 && <span className="font-normal text-muted">{n}</span>}
      </h2>
      {href && (
        <Link href={href} className="shrink-0 text-[14px] font-semibold text-brand hover:underline">
          {label}
        </Link>
      )}
    </div>
  );
  const specBlock = wantSpec && (
    <section key="spec" className="mt-8">
      {head(t.spec, spec.list.length, spec.cat && spec.list.length > 8 ? serviceHref(lang, spec.cat, city) : null, t.all)}
      {spec.list.length ? (
        <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4">
          {spec.list.slice(0, spec.cat ? 8 : 24).map((m) => (
            <MasterCard key={m.id} m={m} lang={lang} />
          ))}
        </div>
      ) : (
        <p className="mt-3 text-[15px] text-muted">{t.noSpec}</p>
      )}
      {spec.elsewhere > 0 && spec.list.length < 4 && (
        <p className="mt-4">
          <Link href={`/${lang}/search?${new URLSearchParams({ q })}`} className="text-[15px] font-semibold text-brand hover:underline">
            {t.other(spec.elsewhere)}
          </Link>
        </p>
      )}
      <RequestBand lang={lang} href={reqHref} className="mt-6" />
    </section>
  );
  const adsBlock = (ads.total > 0 || things) && (
    <section key="ads" className="mt-8">
      {head(t.ads, ads.total, ads.total > 8 ? boardHref(lang, { q, city: c }) : null, t.allAds)}
      {ads.items.length ? (
        <div className="mt-4">
          <BoardGrid items={ads.items.map(publicItem)} lang={lang} wide />
        </div>
      ) : (
        <p className="mt-3 text-[15px] text-muted">
          {t.noAds}{" "}
          <Link href={`/${lang}/board/new`} className="font-semibold text-brand hover:underline">
            {t.post}
          </Link>
        </p>
      )}
    </section>
  );
  return (
    <div className="mx-auto max-w-6xl px-4 pb-4 pt-3 sm:px-6">
      <SiteSearch city={city} q={q} />
      <h1 className="mt-1 text-[24px] font-bold leading-tight [overflow-wrap:anywhere] sm:text-[32px]">
        {q ? t.h(q) : t.title} <span className="text-muted">{cityIn(city, lang)}</span>
      </h1>
      <CityPick lang={lang} city={city} className="mt-1 h-9 text-[14.5px] md:hidden" />
      {!q && <p className="mt-2 text-[15px] text-muted">{t.start}</p>}
      {cats.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label={t.cats}>
          {cats.map((x) => (
            <li key={x.href}>
              <Link href={x.href} className="inline-flex min-h-11 items-center gap-1.5 rounded-2xl bg-cream px-4 py-2 text-[14.5px] hover:bg-brand-soft">
                <span className="text-muted">{x.parent}</span>
                <ChevronRight className="h-3.5 w-3.5 text-muted" aria-hidden />
                <b>{x.label}</b>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {things ? [adsBlock, specBlock] : [specBlock, adsBlock]}
      {q && !specBlock && !adsBlock && (
        <div className="mt-8 rounded-3xl border border-dashed border-line bg-cream px-5 py-10 text-center">
          <p className="text-[18px] font-bold">{t.none}</p>
          <p className="mt-1.5 text-[15px] text-muted">{t.noneText}</p>
        </div>
      )}
      {q && !specBlock && <RequestBand lang={lang} href={reqHref} className="mt-8" />}
    </div>
  );
}
