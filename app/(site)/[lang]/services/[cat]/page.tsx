import type { Metadata } from "next";
import { curOf } from "@/lib/money";
import { articlesForCat } from "@/lib/articles";
import { guideFor } from "@/lib/seo/guides";
import Link from "next/link";
import { notFound } from "next/navigation";
import { slimMaster } from "@/lib/catalog-slim";
import { publicCatalog } from "@/lib/public-catalog";
import { CATEGORIES, categoryPlural } from "@/lib/categories";
import { href, isLocale, type Locale } from "@/lib/i18n";
import { pageMeta } from "@/lib/i18n/page";
import { seoText } from "@/lib/seo-categories";
import { MasterCard, priceText } from "@/components/MasterCard";
import { SITE_URL } from "@/lib/site";
import { DISTRICTS } from "@/lib/districts";
import { Catalog } from "@/components/Catalog";
import { Map as MapView } from "@/components/map/Map";
import { masterPoints } from "@/components/map/master-point";
import { cityize, cityIn, inScope, pageScopeOf, type CityScope } from "@/lib/cities";
import { SERVICES_T, serviceHref } from "@/lib/site-cats";
import { SiteSearch } from "@/components/SiteSearch";
import { Crumbs } from "@/components/Crumbs";
import { RequestBand } from "@/components/RequestBand";
import type { SeoText } from "@/lib/seo-categories";

/* Где клиент обычно приходит к специалисту — для них показываем карту «Где принимают». */
const MAP_CATS = new Set(["beauty", "massage", "dentist", "doctor", "vet", "psychologist", "fitness", "tutor", "languages", "music", "speech", "photo", "food", "art", "lawyer", "accountant", "translator", "realtor", "appliances", "furniture"]);
const MAP_T = { ru: "Где принимают", en: "Where they receive clients", ka: "სად იღებენ" } as const;
const MAP_NOTE = { ru: "Показаны специалисты, которые указали адрес, где принимают клиентов. Нажмите на точку — откроется анкета.", en: "Specialists who listed an address where they see clients. Tap a pin to open the profile.", ka: "ნაჩვენებია სპეციალისტები, რომლებმაც მიუთითეს მისამართი. დააჭირეთ წერტილს — გაიხსნება ანკეტა." } as const;

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ lang: string; cat: string }>; searchParams: Promise<{ city?: string }> };
const DIST_LABEL = { ru: "По районам:", en: "By area:", ka: "უბნების მიხედვით:" } as const;

const L: Record<
  Locale,
  {
    all: string;
    faq: string;
    other: string;
  }
> = {
  ru: {
    all: "Все направления →",
    faq: "Частые вопросы",
    other: "Другие направления",
  },
  en: {
    all: "All categories →",
    faq: "FAQ",
    other: "Other services",
  },
  ka: {
    all: "ყველა მიმართულება →",
    faq: "ხშირი კითხვები",
    other: "სხვა მიმართულებები",
  },
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { lang, cat } = await params;
  if (!isLocale(lang)) return {};
  const t = seoText(cat, lang);
  // Направление без большого текста («Трансферы», «Праздники») — обычный список, в поиск не отдаём
  if (!t) return CATEGORIES.some((c) => c.id === cat) ? { ...pageMeta(lang, `/services/${cat}`, `${categoryPlural(cat, lang)} ${cityIn(pageScopeOf((await searchParams).city), lang)}`), robots: { index: false, follow: true } } : {};
  const city = pageScopeOf((await searchParams).city);
  if (city !== "batumi") {
    const m = pageMeta(lang, `/services/${cat}?city=${city}`, cityize(t.title, city, lang), cityize(t.description, city, lang));
    // Город, где в направлении меньше 3 анкет, — страница почти пустая: не отдаём её в поиск (тонкий контент)
    const n = (await publicCatalog(lang).catch(() => [])).filter((x) => !x.demo && inScope(x.city, city) && (x.category === cat || x.extra_categories.includes(cat))).length;
    return n >= 3 ? m : { ...m, robots: { index: false, follow: true } };
  }
  const base = pageMeta(lang, `/services/${cat}`, t.title, t.description);
  // Направление, где в Батуми пока нет ни одной анкеты, — пустая страница: не отдаём её в поиск
  const nb = (await publicCatalog(lang).catch(() => [])).filter((x) => !x.demo && (x.city ?? "batumi") === "batumi" && (x.category === cat || x.extra_categories.includes(cat))).length;
  return nb > 0 ? base : { ...base, robots: { index: false, follow: true } };
}

export default async function ServicePage({ params, searchParams }: Props) {
  const { lang, cat } = await params;
  const city = pageScopeOf((await searchParams).city);
  const batumi = city === "batumi";
  if (!isLocale(lang)) notFound();
  const t0 = seoText(cat, lang);
  if (!t0) return <PlainCat lang={lang} cat={cat} city={city} />;
  const t = localText(t0, city, lang);
  const l = L[lang];

  const all = await publicCatalog(lang).catch(() => []);
  const masters = all.filter((m) => inScope(m.city, city) && (m.category === cat || m.extra_categories.includes(cat)));
  const mapPoints = MAP_CATS.has(cat)
    ? masters
        .filter((m) => m.place_lat != null && m.place_lng != null && (m.work_mode === "at_place" || m.work_mode === "both"))
        .flatMap((m) => masterPoints(m, lang))
    : [];
  // Цена «от» — только по настоящим специалистам, примеры не считаем
  const priced = masters
    .filter((m) => !m.demo && m.category === cat && m.price_from != null && curOf(m) === "GEL")
    .sort((a, b) => a.price_from! - b.price_from!);
  const price = priced[0] ? priceText(priced[0], lang).toLowerCase() : null;
  const faq = [{ q: t.priceQ, a: t.priceA(price) }, ...t.faq];
  const g0 = guideFor(cat, lang);
  const cz = (x: string) => cityize(x, city, lang);
  const guide = g0 && { ...g0, h: cz(g0.h), intro: cz(g0.intro), sections: g0.sections.map((sec) => ({ ...sec, h: cz(sec.h), p: sec.p.map(cz), list: sec.list?.map(cz), after: sec.after?.map(cz) })) };

  const group = CATEGORIES.find((c) => c.id === cat)?.group;
  const related = CATEGORIES.filter((c) => c.group === group && c.id !== cat);
  const requestHref = href(lang, `/request?category=${cat}${city !== "all" ? `&city=${city}` : ""}`);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      ...([{
        "@type": "FAQPage",
        mainEntity: faq.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      }]),
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: SERVICES_T[lang],
            item: `${SITE_URL}/${lang}/services`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: t.h1,
            item: `${SITE_URL}/${lang}/services/${cat}`,
          },
        ],
      },
    ],
  };

  return (
    <>
    <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-6 sm:pt-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SiteSearch lang={lang} city={city} scope={{ label: categoryPlural(cat, lang), live: true }} />
      <Crumbs lang={lang} items={[{ label: SERVICES_T[lang], href: serviceHref(lang, null, city) }]} />

      <h1 className="mt-2 text-[28px] font-bold leading-tight sm:text-[38px]">
        {t.h1}
      </h1>
      <p className="mt-3 max-w-2xl text-[16px] leading-relaxed text-[#3a3935]">
        {t.lead}
      </p>
      {(() => {
        // Короткая сводка по реальным анкетам: сколько специалистов, цены «от» в анкетах, отзывы
        const live = masters.filter((m) => !m.demo);
        const prices = live.filter((m) => curOf(m) === "GEL").map((m) => m.price_from).filter((p): p is number => typeof p === "number" && p > 0).sort((a, b) => a - b);
        const reviews = live.reduce((a, m) => a + (m.reviews ?? 0), 0);
        if (live.length < 2) return null;
        const F = {
          ru: { n: `${live.length} в каталоге`, p: (a: number, b: number) => (a === b ? `цены в анкетах — от ${a} ₾` : `цены в анкетах — от ${a} до ${b} ₾`), r: (n: number) => `отзывов: ${n}` },
          en: { n: `${live.length} listed`, p: (a: number, b: number) => (a === b ? `prices from ${a} ₾` : `prices ${a}–${b} ₾`), r: (n: number) => `reviews: ${n}` },
          ka: { n: `კატალოგში: ${live.length}`, p: (a: number, b: number) => (a === b ? `ფასები ${a} ₾-დან` : `ფასები ${a}–${b} ₾`), r: (n: number) => `შეფასებები: ${n}` },
        }[lang];
        const items = [F.n, prices.length >= 2 ? F.p(prices[0], prices[prices.length - 1]) : "", reviews > 0 ? F.r(reviews) : ""].filter(Boolean);
        return (
          <ul className="mt-3 flex flex-wrap gap-2 text-[13.5px]">
            {items.map((x) => (
              <li key={x} className="rounded-full bg-brand-soft px-3 py-1 font-semibold text-brand-dark">
                {x}
              </li>
            ))}
          </ul>
        );
      })()}
    </div>

    {/* Каталог с поиском, уточнениями и фильтрами — как на главной, направление уже выбрано */}
    <div className="mt-6">
      <Catalog key={city} masters={masters.map(slimMaster)} lang={lang} city={city} pageCat={cat} subPages />
    </div>

    <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
      {mapPoints.length >= 2 && (
        <section className="mt-10">
          <h2 className="text-[20px] font-bold">📍 {MAP_T[lang]}</h2>
          <p className="mt-1 text-[14px] text-muted">{MAP_NOTE[lang]}</p>
          <div className="mt-3 overflow-hidden rounded-2xl border border-line bg-white p-2">
            <MapView height={420} points={mapPoints} />
          </div>
        </section>
      )}

      {batumi && (<div className="mt-6 flex flex-wrap items-center gap-2 text-[14px]">
        <span className="text-muted">{DIST_LABEL[lang]}</span>
        {DISTRICTS.map((d) => (
          <Link key={d.id} href={href(lang, `/services/${cat}/${d.id}`)} className="rounded-full border border-line bg-white px-3 py-1 hover:border-ink">
            {d.name[lang]}
          </Link>
        ))}
      </div>)}

      {(<>
      <div className="mt-12 grid gap-10 lg:grid-cols-2">
        <section>
          <h2 className="text-[20px] font-bold">{t.servicesTitle}</h2>
          <ul className="mt-3 space-y-2 text-[15px] text-[#3a3935]">
            {t.services.map((s) => (
              <li key={s} className="flex gap-2">
                <span className="text-brand">✓</span>
                {s}
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="text-[20px] font-bold">{t.chooseTitle}</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-[15px] leading-relaxed text-[#3a3935]">
            {t.choose.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </section>
      </div>

      {guide && (
        <article className="mt-14 max-w-3xl">
          <h2 className="text-[24px] font-bold leading-tight sm:text-[28px]">{guide.h}</h2>
          <p className="mt-4 text-[16px] leading-[1.7] text-[#3a3935]">{guide.intro}</p>
          {guide.sections.map((sec) => (
            <section key={sec.h} className="mt-8">
              <h3 className="text-[19px] font-bold leading-snug">{sec.h}</h3>
              {sec.p.map((x, i) => (
                <p key={i} className="mt-3 text-[16px] leading-[1.7] text-[#3a3935]">
                  {x}
                </p>
              ))}
              {sec.list && (
                <ul className="mt-3 space-y-2 text-[16px] leading-relaxed text-[#3a3935]">
                  {sec.list.map((x) => (
                    <li key={x} className="flex gap-2">
                      <span className="text-brand">•</span>
                      <span>{x}</span>
                    </li>
                  ))}
                </ul>
              )}
              {sec.after?.map((x, i) => (
                <p key={i} className="mt-3 text-[16px] leading-[1.7] text-[#3a3935]">
                  {x}
                </p>
              ))}
            </section>
          ))}
          <RequestBand lang={lang} href={requestHref} className="mt-8" />
        </article>
      )}

      <section className="mt-12 max-w-3xl">
        <h2 className="text-[20px] font-bold">{l.faq}</h2>
        <div className="mt-3 divide-y divide-line rounded-2xl border border-line">
          {faq.map((f) => (
            <details key={f.q} className="group px-4 py-3">
              <summary className="cursor-pointer list-none font-semibold marker:hidden">
                <span className="mr-2 inline-block text-brand transition group-open:rotate-90">
                  ›
                </span>
                {f.q}
              </summary>
              <p className="mt-2 pl-4 text-[15px] leading-relaxed text-[#3a3935]">
                {f.a}
              </p>
            </details>
          ))}
        </div>
      </section>

      {lang === "ru" && articlesForCat(cat).length > 0 && (
        <section className="mt-12 max-w-3xl">
          <h2 className="text-[20px] font-bold">💡 Полезно знать</h2>
          <div className="mt-3 grid gap-2">
            {articlesForCat(cat).map((x) => (
              <Link key={x.slug} href={`/ru/guide/${x.slug}`} className="rounded-xl border border-line bg-white px-4 py-3 text-[15px] hover:border-brand">
                {x.emoji} {x.h1}
              </Link>
            ))}
          </div>
        </section>
      )}

      </>)}

      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="text-[20px] font-bold">{l.other}</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {related.map((c) => (
              <Link
                key={c.id}
                href={serviceHref(lang, c.id, city)}
                className="rounded-full border border-line bg-white px-4 py-2 text-[14px] hover:bg-cream"
              >
                {categoryPlural(c.id, lang)}
              </Link>
            ))}
            <Link
              href={serviceHref(lang, null, city)}
              className="rounded-full px-4 py-2 text-[14px] font-semibold text-brand hover:underline"
            >
              {l.all}
            </Link>
          </div>
        </section>
      )}
    </div>
    </>
  );
}

/** Направление без отдельного текста: заголовок и список специалистов. */
async function PlainCat({ lang, cat, city }: { lang: Locale; cat: string; city: CityScope }) {
  if (cat === "other" || !CATEGORIES.some((c) => c.id === cat)) notFound();
  const masters = (await publicCatalog(lang).catch(() => [])).filter((m) => inScope(m.city, city) && (m.category === cat || m.extra_categories.includes(cat)));
  const name = categoryPlural(cat, lang);
  return (
    <>
      <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-6 sm:pt-8">
        <SiteSearch lang={lang} city={city} scope={{ label: name, live: true }} />
        <Crumbs lang={lang} items={[{ label: SERVICES_T[lang], href: serviceHref(lang, null, city) }]} />
        <h1 className="mt-2 text-[28px] font-bold leading-tight sm:text-[38px]">
          {name} <span className="text-muted">{cityIn(city, lang)}</span>
        </h1>
      </div>
      <div className="mt-6 pb-6">
        <Catalog key={city} masters={masters.map(slimMaster)} lang={lang} city={city} pageCat={cat} />
      </div>
    </>
  );
}

/** Тексты направления под выбранный город (или всю Грузию). */
function localText(t: SeoText, city: CityScope, lang: import("@/lib/i18n").Locale): SeoText {
  if (city === "batumi") return t;
  const c = (x: string) => cityize(x, city, lang);
  return {
    ...t,
    title: c(t.title),
    description: c(t.description),
    h1: c(t.h1),
    lead: c(t.lead),
    servicesTitle: c(t.servicesTitle),
    services: t.services.map(c),
    chooseTitle: c(t.chooseTitle),
    choose: t.choose.map(c),
    faq: t.faq.map((f) => ({ q: c(f.q), a: c(f.a) })),
    priceQ: c(t.priceQ),
    priceA: (p) => c(t.priceA(p)),
  };
}
