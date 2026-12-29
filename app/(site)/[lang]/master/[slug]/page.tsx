import { allPlaces } from "@/lib/extra-places";
import { curOf, money } from "@/lib/money";
import { indexableProfile } from "@/lib/seo-quality";
import { registryPhones } from "@/lib/registry-import";
import { listingsOf } from "@/lib/realty-db";
import { ListingCard } from "@/components/ListingCard";
import { FREE_TEXT, freeDay } from "@/lib/slots";
import { eventsOfMaster } from "@/lib/events-db";
import { EventCard } from "@/components/EventCard";
import { portfolioSections } from "@/lib/portfolio";
import type { Metadata } from "next";
import { cache, Suspense } from "react";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { orgsOfMaster } from "@/lib/org-db";
import { placeName, placeAddr } from "@/lib/places";
import { formatPhone } from "@/lib/phone";
import { adminGetMaster, getPublishedMasterBySlug } from "@/lib/db";
import { publicDocuments } from "@/lib/documents";
import { categoryLabel, categoryPlural, languageLabel, MEDICAL_CATEGORIES } from "@/lib/categories";
import { getDict, href, isLocale, type Locale } from "@/lib/i18n";
import type { PublicMaster } from "@/lib/types";
import { pageMeta } from "@/lib/i18n/page";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { buildingsOfMaster, fastResponders } from "@/lib/db";
import { PROJECTS } from "@/lib/projects";
import { subcatLabel, subcatsOf } from "@/lib/subcats";
import { SOCIAL } from "@/lib/social-text";
import { TRANSLATE_TEXT, textLang, translateUrl } from "@/lib/translate-link";
import { SocialLinks } from "@/components/SocialLinks";
import { seoCategoryIds } from "@/lib/seo-categories";
import { cityIn, cityLabel } from "@/lib/cities";
import { ContactReveal } from "@/components/ContactReveal";
import { StickyContactBar } from "@/components/StickyContactBar";
import { ViewTracker } from "@/components/ViewTracker";
import { SaveShareRow } from "@/components/SaveShareRow";
import { BoardGallery } from "@/components/board/BoardGallery";
import { Crumbs } from "@/components/Crumbs";
import { SERVICES_T, serviceHref } from "@/lib/site-cats";
import { splitPhoto } from "@/lib/photo-pos";
import { DemoBadge, MasterCard, PL, VerifiedBadge, priceText } from "@/components/MasterCard";
import { RatingLine, Stars } from "@/components/Stars";
import { formatDay } from "@/lib/availability";
import { Gallery } from "@/components/Gallery";
import { Map } from "@/components/map/Map";
import { listPublishedReviews } from "@/lib/reviews-db";
import { botUsername } from "@/lib/telegram";
import { liveOffer } from "@/lib/referral-db";
import { ReferralBox, RefBanner } from "@/components/ReferralBox";
import { localizeMaster } from "@/lib/translate-db";
import { publicCatalog } from "@/lib/public-catalog";

export const dynamic = "force-dynamic";

/** Анкета нужна и описанию страницы, и самой странице — берём из базы один раз за заход. */
const loadMaster = cache(getPublishedMasterBySlug);

type Props = { params: Promise<{ lang: string; slug: string }>; searchParams?: Promise<{ orig?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLocale(lang)) return {};
  const t = getDict(lang);
  const raw = await loadMaster(slug).catch(() => null);
  const m = await localizeMaster(raw, lang);
  if (!m || !raw) return { title: t.meta.masterNotFound };
  const title = t.meta.masterTitle(m.name, categoryLabel(m.category, lang), cityIn(m.city, lang));
  const services = m.services.split(/\n/).map((s) => s.trim()).filter(Boolean).join(", ").slice(0, 150);
  const base = pageMeta(lang, `/master/${m.slug}`, title, `${services}. ${priceText(m, lang)}.`);
  return {
    ...base,
    // в поиск — только анкета на языке, на котором её написал специалист; автопереводы и копии — noindex
    ...(!indexableProfile(m) || m.tr_from || (await import("@/lib/translate-db")).masterSourceLang(raw) !== lang ? { robots: { index: false, follow: true } } : {}),
    openGraph: { ...base.openGraph, images: m.photo_url ? [m.photo_url.split("#")[0]] : undefined },
  };
}

const TR_ORIG = { ru: "Показать оригинал", en: "Show original", ka: "ორიგინალის ნახვა" } as const;
const TR_SHOW = { ru: "Показать перевод", en: "Show translation", ka: "თარგმანის ნახვა" } as const;

const OBJ_T = { ru: (n: number) => `Объекты · ${n}`, en: (n: number) => `Listings · ${n}`, ka: (n: number) => `ობიექტები · ${n}` } as const;
const EV_T = { ru: "Ближайшие мероприятия", en: "Upcoming events", ka: "მომავალი ღონისძიებები" } as const;
const WORKS_AT = { ru: "Работает в:", en: "Works at:", ka: "მუშაობს:" } as const;

export default async function MasterPage({ params, searchParams }: Props) {
  const { lang, slug } = await params;
  if (!isLocale(lang)) notFound();
  const showOrig = (await searchParams)?.orig === "1";
  const raw = await loadMaster(slug);
  const tr = await localizeMaster(raw, lang);
  const m = showOrig ? raw : tr;
  if (!m) {
    // анкету объединили с другой — ведём на основную
    const to = await import("@/lib/merge-masters").then((x) => x.mergedTarget(slug)).catch(() => null);
    if (to) permanentRedirect(`/${lang}/master/${to}`);
    notFound();
  }
  const d = getDict(lang);
  const t = d.master;
  const rv = d.reviews;
  const real = !m.demo;
  const isRealtor = m.category === "realtor" || (m.extra_categories ?? []).includes("realtor");
  // Всё для анкеты запрашиваем одновременно: раньше запросы шли по очереди, и страница открывалась 2–3 секунды
  const [reviews, authored, row, bot, eventsAll, listings, orgs, bonus, worked, fastSet] = await Promise.all([
    real ? listPublishedReviews(m.id).catch(() => []) : [],
    real ? import("@/lib/posts-db").then((x) => x.postsByAuthor(m.id)).catch(() => []) : [],
    // полная анкета — только если есть документы или это анкета из реестра (там рабочие телефоны)
    m.docs_verified || m.imported ? adminGetMaster(m.id).catch(() => null) : null,
    real ? botUsername() : null,
    real ? eventsOfMaster(m.id, true).catch(() => []) : [],
    real && isRealtor ? listingsOf(m.id).catch(() => []) : [],
    real ? orgsOfMaster(m.id).catch(() => []) : [],
    // 🎁 бонус за рекомендацию (если специалист включил и бонусы не закончились)
    real ? liveOffer(m.id) : null,
    // «Работал в ЖК»: дома из заявок, где клиент подтвердил, что договорился с этим специалистом
    real ? buildingsOfMaster(m.id).catch(() => [] as string[]) : [],
    // «Отвечает быстро»: обычно откликается на заявки в течение часа (по откликам за 90 дней)
    real ? fastResponders().catch(() => new Set<string>()) : new Set<string>(),
  ]);
  // статьи, которые специалист написал для журнала NomerOk
  const myArticles = authored.filter((p) => p.status === "published").sort((a, b) => (b.published_at ?? b.created_at).localeCompare(a.published_at ?? a.created_at));
  // Проверенные документы, которые специалист разрешил показывать (ссылки действуют час)
  const docs = m.docs_verified ? await publicDocuments(row?.documents) : [];
  const fast = fastSet.has(m.id);
  const dateFmt = new Intl.DateTimeFormat(lang === "ka" ? "ka-GE" : lang === "en" ? "en-GB" : "ru-RU", { day: "numeric", month: "long", year: "numeric" });
  const reviewBody = (r: (typeof reviews)[number], i: number) => (
                      <>
                        <div className="flex items-start gap-3">
                          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[15px] font-bold ${AVA[i % AVA.length]}`} aria-hidden>
                            {(r.author_name.trim().match(/[\p{L}\d]/u)?.[0] ?? "★").toUpperCase()}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                              <span className="font-semibold">{r.author_name}</span>
                              <span className="text-[12.5px] text-muted">{dateFmt.format(new Date(r.created_at))}</span>
                            </div>
                            <Stars value={r.rating} size={13} className="mt-0.5" />
                          </div>
                        </div>
                        <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-[#3a3935] sm:pl-12">{r.text}</p>
                        {r.photos.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2 sm:pl-12">
                            {r.photos.map((p) => (
                              <a key={p} href={p} target="_blank" rel="noopener noreferrer">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={p} alt="" loading="lazy" className="h-20 w-20 rounded-xl bg-cream object-cover hover:opacity-90" />
                              </a>
                            ))}
                          </div>
                        )}
                        {r.reply && (
                          <div className="mt-3 rounded-xl border-l-4 border-brand bg-brand-soft/60 px-3 py-2 sm:ml-12">
                            <p className="text-[13px] font-semibold text-brand-dark">{rv.reply}</p>
                            <p className="mt-0.5 whitespace-pre-line text-[14px] leading-relaxed text-[#3a3935]">{r.reply}</p>
                          </div>
                        )}
                      </>
  );
  const cat = categoryLabel(m.category, lang);
  const events = eventsAll.slice(0, 4);
  // У риелторов и агентств — их объекты (опубликованные объявления)
  const objects = listings.filter((l) => l.status === "published");
  const works = orgs.filter((x) => x.place.status === "published");
  // Анкета из открытого реестра (нотариусы и т. п.), без клиники: рабочие телефоны самой анкеты
  const ownPhones = m.imported && !works[0] && row ? registryPhones(row) : [];
  const services = m.services.split(/\n/).map((s) => s.trim()).filter(Boolean);
  const url = `${SITE_URL}/${lang}/master/${m.slug}`;

  // Разметка schema.org: поисковики и ИИ-ответы понимают, кто это, где работает, что делает и какие отзывы.
  // Телефон в разметку не кладём — он открывается кнопкой «Показать контакты».
  const avg = reviews.length ? Math.round((reviews.reduce((a, r) => a + r.rating, 0) / reviews.length) * 10) / 10 : 0;
  const ld = m.demo
    ? []
    : [
        {
          "@context": "https://schema.org",
          "@type": "ProfessionalService",
          name: m.name,
          url,
          ...(m.photo_url ? { image: m.photo_url } : {}),
          description: (m.about || services.join(", ")).replace(/\s+/g, " ").slice(0, 300),
          areaServed: { "@type": "City", name: cityLabel(m.city, lang) },
          ...(m.place_address ? { address: { "@type": "PostalAddress", streetAddress: m.place_address, addressLocality: cityLabel(m.city, lang), addressCountry: "GE" } } : {}),
          ...(m.place_lat != null && m.place_lng != null ? { geo: { "@type": "GeoCoordinates", latitude: m.place_lat, longitude: m.place_lng } } : {}),
          ...(m.languages.length ? { knowsLanguage: m.languages } : {}),
          ...(m.price_from != null ? { priceRange: `от ${money(m.price_from, curOf(m))}`, currenciesAccepted: curOf(m) } : {}),
          ...(services.length
            ? { hasOfferCatalog: { "@type": "OfferCatalog", name: cat, itemListElement: services.slice(0, 12).map((x) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: x.replace(/^[-•·*]\s*/, "").slice(0, 120) } })) } }
            : {}),
          ...(reviews.length
            ? {
                aggregateRating: { "@type": "AggregateRating", ratingValue: avg, reviewCount: reviews.length, bestRating: 5, worstRating: 1 },
                review: reviews.slice(0, 5).map((r) => ({ "@type": "Review", author: { "@type": "Person", name: r.author_name }, datePublished: r.created_at.slice(0, 10), reviewBody: r.text.slice(0, 500), reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5 } })),
              }
            : {}),
        },
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: SITE_NAME, item: `${SITE_URL}/${lang}` },
            ...(seoCategoryIds().includes(m.category) ? [{ "@type": "ListItem", position: 2, name: cat, item: `${SITE_URL}/${lang}/services/${m.category}` }] : []),
            { "@type": "ListItem", position: seoCategoryIds().includes(m.category) ? 3 : 2, name: m.name, item: url },
          ],
        },
      ];

  // короткое «образование» (одна строка) — в карточку вверху, длинное — отдельным разделом
  const shortCreds = !!m.credentials?.trim() && m.credentials.trim().length <= 160 && !m.credentials.trim().includes("\n");
  const shots = [...new Set([splitPhoto(m.photo_url).src, ...m.portfolio.map((p) => p.url)].filter((u): u is string => !!u))].slice(0, 13);
  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-1 sm:px-6 lg:pb-8">
      {ld.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />}
      <Crumbs lang={lang} items={[{ label: SERVICES_T[lang], href: serviceHref(lang, null, m.city ?? "batumi") }, ...(m.category === "other" ? [] : [{ label: categoryPlural(m.category, lang), href: serviceHref(lang, m.category, m.city ?? "batumi") }])]} />
      {/* Как страница объявления. Телефон: фото → имя и цена → контакты → подробности. Компьютер: справа цена и контакты */}
      <div className="mt-2 grid grid-cols-1 gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr]">
        <div className="flex min-w-0 flex-col">
          {shots.length > 0 && (
            <div className="order-1 lg:order-2 lg:mt-5">
              <BoardGallery photos={shots} title={m.name} />
            </div>
          )}
          <div className={`order-2 min-w-0 lg:order-1 ${shots.length ? "mt-4 lg:mt-0" : ""}`}>
            <h1 className="text-[24px] font-bold leading-tight [overflow-wrap:anywhere] sm:text-[32px]">{m.name}</h1>
            {m.name_orig && <p className="text-[13px] text-muted">{m.name_orig}</p>}
            {m.verified && <VerifiedBadge label={getDict(lang).card.verified} large />}
            {m.demo && <DemoBadge label={getDict(lang).card.demo} />}
            <p className="mt-1 text-[15px] text-muted">
              {cat}
              {subcatsOf(m).length ? ` (${subcatsOf(m).map((id) => subcatLabel(m.category, id, lang)).join(", ").toLowerCase()})` : ""} · {cityLabel(m.city, lang)}
              {m.experience_years ? ` · ${t.experience(m.experience_years)}` : ""}
            </p>
            {works.length > 0 && (
              <p className="mt-1 text-[14px]">
                🏢 {WORKS_AT[lang]}{" "}
                {works.map((x, k) => (
                  <span key={x.place.id}>
                    {k > 0 && ", "}
                    <Link href={href(lang, `/places/${x.place.slug}`)} className="font-semibold text-brand hover:underline">
                      {placeName(x.place, lang)}
                    </Link>
                  </span>
                ))}
              </p>
            )}
            {m.seen_days == null && !!m.quiet && !m.demo && (
              <p className="mt-1 flex items-center gap-1.5 text-[13px] text-muted">
                <span className="h-2 w-2 rounded-full bg-[#d6d2c8]" />
                {SOCIAL[lang].seenLong}
              </p>
            )}
            {m.seen_days != null && (
              <p className="mt-1 flex items-center gap-1.5 text-[13px] text-muted">
                <span className={`h-2 w-2 rounded-full ${m.seen_days <= 1 ? "bg-[#2fb36b]" : m.seen_days <= 7 ? "bg-[#9fd3b6]" : "bg-[#d6d2c8]"}`} />
                {SOCIAL[lang].seen(m.seen_days)}
              </p>
            )}
            {m.extra_categories.filter((c) => c !== "other").length > 0 && (
              <p className="mt-0.5 text-[14px] text-muted">
                {t.also} {m.extra_categories.filter((c) => c !== "other").map((c) => categoryLabel(c, lang)).join(", ")}
              </p>
            )}
            {m.rating != null && m.reviews > 0 && (
              <a href="#reviews" className="mt-1.5 block">
                <RatingLine rating={m.rating} count={m.reviews} label={d.reviews.count(m.reviews)} />
              </a>
            )}
            {fast && (
              <p className="mt-1.5 text-[13px] font-semibold text-[#8a5a00]" title={FAST_HINT[lang]}>
                ⚡ {FAST_HINT[lang]}
              </p>
            )}
            <p className="mt-2 text-[22px] font-bold lg:hidden">{priceText(m, lang)}</p>
          </div>
        </div>

        <aside className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="lg:sticky lg:top-20">
            <p className="mb-4 hidden text-[28px] font-bold leading-tight lg:block">{priceText(m, lang)}</p>
            {m.demo ? (
              <div className="rounded-2xl border border-accent/50 bg-[#fdf6e6] p-5">
                <p className="font-semibold">{t.demoTitle}</p>
                <p className="mt-1 text-[14px] leading-relaxed text-[#5a4a22]">{t.demoText}</p>
                <Link href={href(lang, `/request?category=${m.category}`)} className="btn-primary mt-4 h-11 w-full">
                  {getDict(lang).nav.leaveRequest}
                </Link>
              </div>
            ) : (
              <>
                {m.away ? (
                  <div className="rounded-2xl border border-accent/50 bg-[#fdf6e6] p-5">
                    <p className="font-semibold">⏸ {t.awayTitle}</p>
                    <p className="mt-1 text-[14px] leading-relaxed text-[#5a4a22]">
                      {m.away_until ? `${t.awayUntil(formatDay(m.away_until, lang))} ` : ""}
                      {t.awayText}
                    </p>
                    <Link href={href(lang, `/request?category=${m.category}`)} className="btn-primary mt-4 h-11 w-full">
                      {d.nav.leaveRequest}
                    </Link>
                  </div>
                ) : m.imported ? (
                  <ClinicContact m={m} lang={lang} clinic={works[0]?.place ?? null} own={ownPhones} />
                ) : (
                  <>
                    <ViewTracker masterId={m.id} />
                    {freeDay(m.slots) && (
                      <p className="mb-2 rounded-xl bg-brand-soft px-3.5 py-2.5 text-[14px] font-semibold text-brand-dark">
                        🟢 {FREE_TEXT[lang][freeDay(m.slots)!]}
                        {(m.slots ?? []).filter((x) => x.t && x.d === (m.slots ?? []).find((y) => freeDay([y]))?.d).map((x) => `, ${x.t}`).join("")}
                      </p>
                    )}
                    <ContactReveal
                      masterId={m.id}
                      slug={m.slug}
                      lang={lang}
                      hideRequest={!!m.direct_off}
                      footer={<SaveShareRow slug={m.slug} tgHref={`/api/tg-start?p=sv_${m.id.replace(/-/g, "")}`} url={url} text={t.shareText(m.name, cat)} lang={lang} />}
                    />
                    <StickyContactBar contactsLabel={t.stickyContacts} writeLabel={t.stickyWrite} writeHref={m.direct_off ? null : href(lang, `/master/${m.slug}/message`)} />
                  </>
                )}
              </>
            )}
          </div>
        </aside>

        <div className="min-w-0 lg:col-start-1">
          {!m.demo && !m.imported && <RefBanner lang={lang} slug={m.slug} />}
          {(() => {
            // Главное о работе — одной карточкой вверху, а не отдельными разделами внизу страницы
            const label = (x: string) => x.replace(/:\s*$/, "");
            const facts: { k: string; label: string; value: string }[] = [
              { k: "where", label: t.where, value: t.modes[m.work_mode] },
              ...((m.work_mode === "at_client" || m.work_mode === "both") && m.service_area ? [{ k: "area", label: label(t.serviceArea), value: m.service_area }] : []),
              ...(m.work_hours ? [{ k: "hours", label: label(t.workHours), value: m.work_hours }] : []),
              ...(m.languages.length ? [{ k: "lang", label: t.languages, value: m.languages.map((l) => languageLabel(l, lang)).join(", ") }] : []),
              ...(shortCreds ? [{ k: "edu", label: t.credentials, value: m.credentials.trim() }] : []),
            ];
            return (
              <dl className="mb-8 grid gap-x-6 gap-y-3 rounded-2xl bg-cream px-4 py-3.5 sm:grid-cols-2">
                {facts.map((x) => (
                  <div key={x.k} className="min-w-0">
                    <dt className="text-[12.5px] text-muted">{x.label}</dt>
                    <dd className="mt-0.5 text-[15px] leading-snug">{x.value}</dd>
                  </div>
                ))}
              </dl>
            );
          })()}
          {events.length > 0 && (
            <section className="mb-8">
              <h2 className="text-[18px] font-bold">🎟 {EV_T[lang]}</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {events.map((e) => (
                  <EventCard key={e.id} e={e} lang={lang} />
                ))}
              </div>
            </section>
          )}
          {objects.length > 0 && (
            <section className="mb-8">
              <h2 className="text-[18px] font-bold">🏠 {OBJ_T[lang](objects.length)}</h2>
              <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3">
                {objects.slice(0, 9).map((l) => (
                  <ListingCard key={l.id} l={l} lang={lang} />
                ))}
              </div>
            </section>
          )}
          {(m.price_list ?? []).length > 0 && (
            <section className="mb-8">
              <h2 className="text-[18px] font-bold">{PL[lang].title}</h2>
              <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-white">
                {m.price_list!.map((x, i) => (
                  <li key={i} className="flex items-baseline justify-between gap-4 px-4 py-2.5 text-[15px]">
                    <span>{x.name}</span>
                    <span className="shrink-0 font-semibold">{x.from == null ? PL[lang].deal : PL[lang].from(x.from, curOf(m))}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {services.length > 0 && (
            <section>
              <h2 className="text-[18px] font-bold">{t.services}</h2>
              {/* Короткие строки (услуга — цена) — списком; если специалист написал связный текст — показываем как текст */}
              {services.some((s) => s.length > 90) ? (
                <p className="mt-3 whitespace-pre-line rounded-2xl border border-line px-4 py-3 text-[15px] leading-relaxed">{m.services.trim()}</p>
              ) : (
                <ul className="mt-3 divide-y divide-line rounded-2xl border border-line">
                  {services.map((s, i) => (
                    <li key={i} className="px-4 py-3 text-[15px]">
                      {s}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* фото работ уже в галерее сверху; отдельным разделом — когда они разложены по альбомам или их много */}
          {(m.portfolio.length > 12 || new Set(m.portfolio.map((p) => p.sec).filter(Boolean)).size > 1 || m.portfolio.some((p) => p.caption)) && (
            <section className="mt-8">
              <h2 className="text-[18px] font-bold">
                {t.portfolio} <span className="font-normal text-muted">{m.portfolio.length}</span>
              </h2>
              <Gallery
                items={m.portfolio}
                sections={portfolioSections(m, lang)}
                allLabel={lang === "ru" ? "Все" : lang === "ka" ? "ყველა" : "All"}
                moreText={lang === "ru" ? "Показать все ({n})" : lang === "ka" ? "ყველას ნახვა ({n})" : "Show all ({n})"}
              />
            </section>
          )}

          <SocialLinks links={m.links} lang={lang} tgMasterId={m.has_tg && !m.demo ? m.id : null} />

          {(() => {
              // основной адрес + второй (если указан): у каждого — адрес и кнопки маршрута, на карте обе точки
              const places = allPlaces(m);
              if (!places.length) return null;
              return (
          <section className="mt-8">
            <h2 className="text-[18px] font-bold">{MAP_T[lang]}</h2>
                <div className="mt-3">
                  <Map height={260} points={places.map((p) => ({ lat: p.lat, lng: p.lng, title: p.address || undefined }))} />
                  {places.map((p, i) => (
                    <div key={i} className="mt-3">
                      {p.address && <p className="mb-2 text-[15px] font-semibold">📍 {places.length > 1 ? `${i + 1}. ` : ""}{p.address}</p>}
                      <div className="flex flex-wrap gap-2">
                        <a href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`} target="_blank" rel="noopener noreferrer" className="btn-ghost h-10 px-4 text-[14px]">
                          🧭 {t.route}
                        </a>
                        <a href={`https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`} target="_blank" rel="noopener noreferrer" className="btn-ghost h-10 px-4 text-[14px]">
                          {t.openMap}
                        </a>
                        <a href={`https://yandex.ru/maps/?pt=${p.lng},${p.lat}&z=17&l=map`} target="_blank" rel="noopener noreferrer" className="btn-ghost h-10 px-4 text-[14px]">
                          {t.openYandex}
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
          </section>
              );
            })()}

          {m.about && (
            <section className="mt-8">
              <h2 className="text-[18px] font-bold">{t.about}</h2>
              <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-[#3a3935]">{m.about}</p>
            </section>
          )}

          {m.credentials && !shortCreds && (
            <section className="mt-8">
              <h2 className="text-[18px] font-bold">{t.credentials}</h2>
              <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-[#3a3935]">{m.credentials}</p>
            </section>
          )}

          {docs.length > 0 && (
            <section id="documents" className="mt-8 scroll-mt-24">
              <h2 className="text-[18px] font-bold">{t.documents}</h2>
              <p className="mt-1 text-[13px] text-muted">{t.docsVerifiedNote}</p>
              {docs.some((x) => x.type === "image") && (
                <Gallery items={docs.filter((x) => x.type === "image").map((x) => ({ url: x.url, caption: `${t.kinds[x.kind]}: ${x.title}` }))} />
              )}
              {docs.some((x) => x.type === "pdf") && (
                <ul className="mt-3 space-y-2">
                  {docs
                    .filter((x) => x.type === "pdf")
                    .map((x) => (
                      <li key={x.id}>
                        <a href={x.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-xl border border-line p-3 text-[15px] hover:bg-cream">
                          📄 <span className="text-muted">{t.kinds[x.kind]}:</span> <b>{x.title}</b> <span className="ml-auto text-[12px] text-muted">PDF</span>
                        </a>
                      </li>
                    ))}
                </ul>
              )}
            </section>
          )}

          {worked.length > 0 && (
            <section className="mt-8">
              <h2 className="text-[18px] font-bold">🏢 {WORKED_T[lang].title}</h2>
              <p className="mt-1 text-[13px] text-muted">{WORKED_T[lang].hint}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {worked.map((w) => {
                  const pr = PROJECTS.find((x) => x.name.toLowerCase() === w.toLowerCase());
                  return pr ? (
                    <Link key={w} href={`/ru/novostroyki/${pr.slug}`} className="rounded-full border border-line bg-white px-3 py-1 text-[13px] hover:border-brand">
                      {w}
                    </Link>
                  ) : (
                    <span key={w} className="rounded-full bg-cream px-3 py-1 text-[13px]">
                      {w}
                    </span>
                  );
                })}
              </div>
            </section>
          )}

          {myArticles.length > 0 && (
            <section className="mt-8">
              <h2 className="text-[18px] font-bold">✍️ {AUTHOR_T[lang].title}</h2>
              <p className="mt-0.5 text-[13.5px] text-muted">{AUTHOR_T[lang].sub(myArticles.length)}</p>
              <ul className="mt-3 space-y-2">
                {myArticles.map((p) => (
                  <li key={p.id}>
                    <Link href={`/ru/guide/${p.slug}`} className="group block rounded-2xl border border-line bg-white p-4 hover:border-brand">
                      <span className="block text-[16px] font-semibold leading-snug group-hover:text-brand">{p.title}</span>
                      {p.lead && <span className="mt-1 line-clamp-2 block text-[14px] leading-relaxed text-muted">{p.lead}</span>}
                      <span className="mt-1.5 block text-[12.5px] text-muted">{dateFmt.format(new Date(p.published_at ?? p.created_at))}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {tr?.tr_from ? (
            <p className="mt-6 text-[13px]">
              <Link href={href(lang, `/master/${m.slug}${showOrig ? "" : "?orig=1"}`)} className="text-muted underline hover:text-brand" rel="nofollow">
                {showOrig ? TR_SHOW[lang] : TR_ORIG[lang]}
              </Link>
            </p>
          ) : (() => {
            // «Описание — на языке специалиста» и «Перевести» — только если текст не на языке страницы
            const full = [m.services, m.about, m.credentials].filter(Boolean).join("\n\n");
            const tl = textLang(full);
            return tl && tl !== lang ? (
              <>
                <p className="mt-6 text-[12px] text-muted">{t.ownLanguageNote}</p>
                <a href={translateUrl(full, lang)} target="_blank" rel="noopener noreferrer" className="btn-ghost mt-2 h-10 px-4 text-[14px]">
                  {TRANSLATE_TEXT[lang]}
                </a>
              </>
            ) : null;
          })()}


          {MEDICAL_CATEGORIES.includes(m.category) && (
            <p className="mt-10 rounded-xl border border-accent/40 bg-[#fdf6e6] p-4 text-[13px] leading-relaxed text-[#5a4a22]">{t.medical(SITE_NAME)}</p>
          )}

          {!m.demo && (
            <section id="reviews" className="mt-10 scroll-mt-24">
              <h2 className="text-[18px] font-bold">{rv.title}</h2>
              <div className="mt-3 flex flex-col gap-4 rounded-2xl bg-cream p-4 sm:flex-row sm:items-center">
                {reviews.length > 0 ? (
                  <div className="flex items-center gap-3">
                    <span className="text-[40px] font-extrabold leading-none tracking-tight">{avg.toFixed(1)}</span>
                    <span>
                      <Stars value={Math.round(avg)} size={16} />
                      <span className="mt-1 block text-[13px] text-muted">{rv.count(reviews.length)}</span>
                    </span>
                  </div>
                ) : (
                  <p className="flex-1 text-[14px] leading-relaxed text-muted">{rv.none}</p>
                )}
                {bot && (
                  <div className={`flex flex-col gap-1.5 sm:items-end ${reviews.length ? "flex-1" : "sm:max-w-[240px] sm:shrink-0"}`}>
                    <a href={`https://t.me/${bot}?start=rv_${m.id}`} target="_blank" rel="noopener noreferrer" className="btn h-10 gap-2 bg-[#229ED9] px-4 text-[14px] text-white hover:bg-[#1c89bd]">
                      ⭐ {rv.leave}
                    </a>
                    <span className="text-[12px] text-muted sm:text-right">{REVIEW_NOTE[lang]}</span>
                  </div>
                )}
              </div>
              {reviews.length > 0 && (
                <ul className="mt-2 divide-y divide-line">
                  {reviews.slice(0, 5).map((r, i) => (
                    <li key={r.id} className="py-4">
                      {reviewBody(r, i)}
                    </li>
                  ))}
                </ul>
              )}
              {reviews.length > 5 && (
                <details className="group mt-1">
                  <summary className="cursor-pointer list-none text-[14px] font-semibold text-brand hover:underline group-open:hidden">{MORE_REVIEWS[lang](reviews.length)}</summary>
                  <ul className="divide-y divide-line">
                    {reviews.slice(5).map((r, i) => (
                      <li key={r.id} className="py-4">
                        {reviewBody(r, i + 5)}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </section>
          )}

        </div>
      </div>

      <div className="lg:max-w-[calc(100%-380px)]">
          {bonus && !m.away && (
            <ReferralBox
              lang={lang}
              slug={m.slug}
              master={`${m.name} — ${cat}`}
              friend={bonus.offer.friend}
              reward={bonus.offer.reward}
              left={bonus.left}
              hasRef={bonus.ref}
              repost={bonus.repost ? bonus.offer.repost : null}
              url={m.short ? `${SITE_URL}/${m.short}` : `${SITE_URL}/${lang}/master/${m.slug}`}
              card={`/api/card/${m.slug}?s=${m.photo_url ? "photo" : "green"}&lang=${lang}&dl=1`}
            />
          )}
          {!m.demo && (
            <p className="mt-8 text-[12.5px]">
              <Link href={href(lang, `/complaint?m=${m.slug}`)} className="text-muted underline decoration-line underline-offset-2 hover:text-danger">
                {d.complaint.link}
              </Link>
            </p>
          )}
      </div>

      {/* Похожие догружаются следом: сама анкета их не ждёт */}
      <Suspense fallback={null}>
        <Similar m={m} lang={lang} />
      </Suspense>
    </div>
  );
}

/** Похожие — только та же основная категория в том же городе: доп. категории («Также») дают странные совпадения. */
async function Similar({ m, lang }: { m: PublicMaster; lang: Locale }) {
  const t = getDict(lang).master;
  const similar = (await publicCatalog(lang).catch(() => [])).filter((x) => x.id !== m.id && x.city === m.city && x.category === m.category).slice(0, 8);
  if (!similar.length) return null;
  return (
    <section className="mt-14 border-t border-line pt-8">
      <h2 className="text-[20px] font-bold">{t.similarTitle(categoryPlural(m.category, lang))}</h2>
      <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4">
        {similar.map((x) => (
          <MasterCard key={x.id} m={x} lang={lang} />
        ))}
      </div>
      <Link href={m.city === "batumi" && seoCategoryIds().includes(m.category) ? href(lang, `/services/${m.category}`) : `${href(lang)}?${m.city !== "batumi" ? `city=${m.city}&` : ""}cat=${m.category}`} className="btn-ghost mx-auto mt-6 flex h-12 w-full max-w-xs text-[15px]">
        {t.allLink}
      </Link>
    </section>
  );
}
const CC_SOLO = {
  ru: { title: "Запись и вопросы — по телефону", call: "Позвонить", note: "Анкета составлена редакцией NomerOk по открытым данным официального реестра" },
  en: { title: "Appointments by phone", call: "Call", note: "This profile was compiled by NomerOk from an official public registry" },
  ka: { title: "ჩაწერა ტელეფონით", call: "დარეკვა", note: "პროფილი შეადგინა NomerOk-მა ოფიციალური ღია რეესტრის მონაცემებით" },
} as const;
const CC = {
  ru: {
    title: "Запись через клинику",
    call: "Позвонить в клинику",
    page: "Страница клиники",
    note: "Анкета составлена редакцией NomerOk по открытым данным с сайта клиники",
    src: "источник",
    check: "Сведения могут измениться — уточняйте при записи.",
    you: "Это вы? Напишите нам — подтвердим анкету, дополним или удалим её.",
    write: "Написать в NomerOk",
  },
  en: {
    title: "Book via the clinic",
    call: "Call the clinic",
    page: "Clinic page",
    note: "This profile was compiled by NomerOk from public information on the clinic's website",
    src: "source",
    check: "Details may change — please check when booking.",
    you: "Is this you? Write to us — we'll confirm, update or remove the profile.",
    write: "Contact NomerOk",
  },
  ka: {
    title: "ჩაწერა კლინიკის მეშვეობით",
    call: "კლინიკაში დარეკვა",
    page: "კლინიკის გვერდი",
    note: "პროფილი შეადგინა NomerOk-მა კლინიკის საიტის ღია მონაცემებით",
    src: "წყარო",
    check: "ინფორმაცია შეიძლება შეიცვალოს — დააზუსტეთ ჩაწერისას.",
    you: "ეს თქვენ ხართ? მოგვწერეთ — დავადასტურებთ, შევავსებთ ან წავშლით პროფილს.",
    write: "მოგვწერეთ",
  },
} as const;

/** Анкета по данным сайта клиники: записываются через клинику, личных контактов нет. */
function ClinicContact({ m, lang, clinic, own = [] }: { m: { source_url?: string | null; place_address: string; work_hours?: string }; lang: import("@/lib/i18n/config").Locale; clinic: import("@/lib/places").Place | null; own?: string[] }) {
  const solo = !clinic && own.length > 0;
  const t = solo ? { ...CC[lang], ...CC_SOLO[lang] } : CC[lang];
  const phones = solo ? own : (clinic?.phones ?? []).slice(0, 2);
  const addr = clinic ? placeAddr(clinic, lang) : m.place_address;
  return (
    <div className="space-y-3">
      <div id="contact" className="scroll-mt-20 rounded-2xl border border-brand/25 bg-brand-soft p-5">
        <p className="text-[17px] font-bold text-brand-dark">{solo ? "📞" : "🏥"} {t.title}</p>
        {clinic && (
          <p className="mt-1 text-[15px] font-semibold">
            <Link href={href(lang, `/places/${clinic.slug}`)} className="hover:underline">
              {placeName(clinic, lang)}
            </Link>
          </p>
        )}
        {addr && <p className="mt-0.5 text-[13.5px] text-[#2f4a3e]">📍 {addr}</p>}
        {(clinic?.hours || (solo && m.work_hours)) && <p className="mt-0.5 text-[13px] text-[#2f4a3e]">🕒 {clinic?.hours || m.work_hours}</p>}
        <div className="mt-3 space-y-2">
          {phones.length > 0 && <p className="text-[13px] font-semibold text-brand-dark">{t.call}:</p>}
          {phones.map((ph, i) => (
            <a key={ph} href={`tel:${ph.replace(/[^\d+]/g, "")}`} className={`${i === 0 ? "btn-primary" : "btn-ghost bg-white"} h-11 w-full gap-2 text-[15px]`}>
              📞 {formatPhone(ph)}
            </a>
          ))}
          {clinic && (
            <Link href={href(lang, `/places/${clinic.slug}`)} className="block pt-1 text-center text-[14px] font-semibold text-brand hover:underline">
              {t.page} →
            </Link>
          )}
        </div>
      </div>
      <p className="rounded-2xl border border-line bg-white p-4 text-[12.5px] leading-relaxed text-muted">
        {t.note}
        {m.source_url && (
          <>
            {" "}
            (
            <a href={m.source_url} target="_blank" rel="noopener noreferrer nofollow" className="underline">
              {t.src}
            </a>
            )
          </>
        )}
        . {t.check}
        <br />
        {t.you}{" "}
        <Link href={href(lang, "/contacts")} className="font-semibold text-brand underline">
          {t.write}
        </Link>
      </p>
    </div>
  );
}

const FAST_HINT = { ru: "Отвечает быстро — обычно в течение часа после заявки", en: "Replies fast — usually within an hour of a request", ka: "სწრაფად პასუხობს — ჩვეულებრივ განაცხადიდან ერთ საათში" } as const;

const WORKED_T = {
  ru: { title: "Работал в ЖК", hint: "По заявкам на NomerOk, где клиент подтвердил, что договорился с этим специалистом." },
  en: { title: "Worked in these complexes", hint: "From NomerOk requests where the client confirmed they hired this specialist." },
  ka: { title: "მუშაობდა კომპლექსებში", hint: "NomerOk-ის განაცხადებიდან, სადაც კლიენტმა დაადასტურა, რომ ამ სპეციალისტთან შეთანხმდა." },
} as const;

const AUTHOR_T = {
  ru: { title: "Делится опытом", sub: (n: number) => (n === 1 ? "Статья в журнале NomerOk" : "Статьи в журнале NomerOk") },
  en: { title: "Shares expertise", sub: (n: number) => (n === 1 ? "Article in the NomerOk journal" : "Articles in the NomerOk journal") },
  ka: { title: "გამოცდილებას უზიარებს", sub: () => "სტატიები NomerOk-ის ჟურნალში" },
} as const;
const MAP_T = { ru: "Адрес на карте", en: "On the map", ka: "რუკაზე" } as const;
const REVIEW_NOTE = { ru: "Отзыв подтверждается через Telegram — накрутить нельзя", en: "Reviews are confirmed via Telegram", ka: "შეფასება დასტურდება Telegram-ით" } as const;
const MORE_REVIEWS = { ru: (n: number) => `Показать все отзывы (${n})`, en: (n: number) => `Show all reviews (${n})`, ka: (n: number) => `ყველა შეფასება (${n})` } as const;
// мягкие цвета для кружков с первой буквой имени в отзывах
const AVA = ["bg-brand-soft text-brand-dark", "bg-[#fdf1d8] text-[#8a5a00]", "bg-[#e8eefc] text-[#2d4a9a]", "bg-[#fbe7ea] text-[#9a2d40]", "bg-[#ece7fb] text-[#4d2d9a]"];

