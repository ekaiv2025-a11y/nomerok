import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { href, isLocale } from "@/lib/i18n";
import { pageMeta } from "@/lib/i18n/page";
import { RUBRICS, formatArticleDate, readingMinutes } from "@/lib/articles";
import { journalArticle, journalArticles } from "@/lib/journal";
import { ArticleGallery } from "@/components/ArticleGallery";
import { ArticleViewTracker } from "@/components/ArticleViewTracker";
import { ArticleComments } from "@/components/ArticleComments";
import { ArticleShare } from "@/components/ArticleShare";
import { GuideSidebar } from "@/components/GuideSidebar";
import { publishedComments } from "@/lib/comments-db";
import { adminGetMaster } from "@/lib/db";
import { REMINDERS } from "@/lib/reminders";
import { botUsername } from "@/lib/telegram";
import { articleViews } from "@/lib/article-views";
import { posStyle } from "@/lib/photo-pos";
import { PlaceCard } from "@/components/PlaceCard";
import { geocodeMissing, placesByRefs } from "@/lib/places-db";
import { after } from "next/server";
import { Map } from "@/components/map/Map";
import { placeAddr, placeName } from "@/lib/places";
import { QUICK } from "@/lib/phones";
import { SITE_URL } from "@/lib/site";
import { articleCity, relatedArticles } from "@/lib/related";
import { makeLinker, manualHrefs } from "@/lib/autolink";
import { categoryLabel, CATEGORIES } from "@/lib/categories";
import { cityIn, cityLabel, isCity } from "@/lib/cities";

type Props = { params: Promise<{ lang: string; slug: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  const a = lang === "ru" ? await journalArticle(slug) : null;
  if (!a) return { robots: { index: false } };
  const base = pageMeta("ru", `/guide/${a.slug}`, a.title, a.description);
  const { indexArticle, noindex } = await import("@/lib/index-policy");
  return { ...base, alternates: { canonical: `/ru/guide/${a.slug}` }, openGraph: { ...base.openGraph, type: "article" }, ...(indexArticle(a) ? {} : noindex()) };
}

export default async function ArticlePage({ params }: Props) {
  const { lang, slug } = await params;
  if (!isLocale(lang) || lang !== "ru") notFound();
  const a = await journalArticle(slug);
  if (!a) notFound();
  const ARTICLES = await journalArticles();
  const views = (await articleViews([a.slug]).catch(() => ({}) as Record<string, number>))[a.slug] ?? 0;
  // статья от специалиста — показываем автора, если его анкета опубликована
  const am = a.authorId ? await adminGetMaster(a.authorId).catch(() => null) : null;
  const author = am && am.status === "published" && !am.archived_at ? am : null;
  // сезонное напоминание по теме статьи (кондиционер, котёл, плесень, уборка к Новому году)
  const base = (x: string) => x.replace(/-(batumi|tbilisi)(?=-|$)/, "");
  const rem = REMINDERS.find((r) => r.guide && base(r.guide) === base(a.slug)) ?? null;
  const remBot = rem ? await botUsername().catch(() => null) : null;
  const comments = (await publishedComments(a.slug).catch(() => [])).map((c) => ({ id: c.id, author_name: c.author_name, text: c.text, reply: c.reply, created_at: c.created_at }));
  const refs = a.body.flatMap((b) => ("places" in b ? b.places : []));
  const placeList = refs.length ? await placesByRefs(refs) : [];
  // У мест подборки нет точки на карте — ищем координаты по адресу в фоне (страница не ждёт)
  const noGeo = placeList.filter((x) => x.lat == null && !x.geo_tried).map((x) => x.id);
  if (noGeo.length) after(() => geocodeMissing(noGeo.length, noGeo).catch(() => undefined));
  let placeN = 0;
  // похожие по смыслу: 5 — в колонке справа (на компьютере), внизу — следующие; на телефоне колонки нет, внизу — все
  const others = relatedArticles(a, ARTICLES, 11);
  // ссылки в тексте: [текст](/ru/…) и автоссылки на статьи и разделы каталога
  const city = articleCity(a);
  const cityOk = isCity(city) ? city : null;
  const linkify = makeLinker(`/ru/guide/${a.slug}`, { city: cityOk, reserved: manualHrefs([JSON.stringify(a.body)]) });
  // в «советах» и таблицах без автоссылок: короткие блоки, ссылки в них мешают читать
  const tipLink = makeLinker(`/ru/guide/${a.slug}`, { auto: false });
  const topicCats = (a.cats ?? []).filter((c) => CATEGORIES.some((x) => x.id === c)).slice(0, 4);
  // городская статья «Мастера и быт» для этого города — ссылка из новостей
  const cityGuide = cityOk ? ARTICLES.find((x) => x.slug === `mastera-i-byt-${cityOk}` && x.slug !== a.slug) : null;
  const rub = RUBRICS[a.rubric ?? "home"];
  const ld = [
    { "@context": "https://schema.org", "@type": "Article", headline: a.h1, description: a.description, datePublished: a.date, inLanguage: "ru", mainEntityOfPage: `${SITE_URL}/ru/guide/${a.slug}`, dateModified: a.date, author: author ? { "@type": "Person", name: author.name, url: `${SITE_URL}/ru/master/${author.slug}` } : { "@type": "Organization", name: "Редакция NomerOk" }, publisher: { "@type": "Organization", name: "NomerOk.ge" } },
    ...(a.faq?.length ? [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: a.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }] : []),
  ];
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12 lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-10">
      <div className="min-w-0">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <ArticleViewTracker slug={a.slug} />
      <nav className="flex flex-wrap items-center gap-2 text-[14px] text-muted">
        <Link href={href(lang, "/guide")} className="hover:text-brand">
          ← Журнал
        </Link>
        <span>·</span>
        <Link href={href(lang, `/guide?r=${a.rubric}`)} className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[13px] font-medium text-brand-dark hover:underline">
          {rub.emoji} {rub.label}
        </Link>
      </nav>
      <h1 className="mt-3 text-[26px] font-bold leading-tight sm:text-[34px]">
        {a.emoji} {a.h1}
      </h1>
      <p className="mt-2 text-[13px] text-muted">
        {author ? (
          <Link href={`/ru/master/${author.slug}`} className="font-medium text-ink hover:text-brand">
            ✍️ {author.name}, {categoryLabel(author.category, "ru").toLowerCase()}
          </Link>
        ) : (
          <Link href="/ru/about" className="hover:text-brand">
            Редакция NomerOk
          </Link>
        )}{" "}
        · {formatArticleDate(a.date)} · {readingMinutes(a)} мин чтения{views > 0 ? ` · 👁 ${views}` : ""}
        {a.rubric !== "news" && !author && (
          <>
            {" "}
            ·{" "}
            <Link href="/ru/about" className="underline hover:text-brand">
              как мы проверяем цены
            </Link>
          </>
        )}
      </p>
      <div className="mt-3">
        <ArticleShare url={`${SITE_URL}/ru/guide/${a.slug}`} title={a.h1} compact />
      </div>
      {a.cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={a.cover} alt="" className="mt-5 h-[260px] w-full rounded-2xl object-cover sm:h-[380px]" style={posStyle(a.cover)} />
      )}
      {a.cover && a.coverCredit && (
        <p className="mt-1.5 text-[12px] text-muted">
          Фото:{" "}
          <a href={a.coverCredit.source} target="_blank" rel="noopener noreferrer nofollow" className="underline">
            {a.coverCredit.credit}
          </a>
          , {a.coverCredit.license}
          {/commons\.wikimedia/.test(a.coverCredit.source) ? ", Wikimedia Commons. Иллюстрация, не снимок события." : ""}
        </p>
      )}
      {a.lead && <p className="mt-4 text-[17px] leading-relaxed text-[#3a3935]">{a.lead}</p>}

      <article className="mt-6 space-y-4 text-[16px] leading-relaxed text-[#2a2925]">
        {a.body.map((b, i) => {
          if ("h2" in b) return <h2 key={i} className="pt-3 text-[21px] font-bold text-ink">{b.h2}</h2>;
          if ("p" in b) return <p key={i} className="whitespace-pre-line">{linkify(b.p)}</p>;
          if ("list" in b) {
            const L = b.ordered ? "ol" : "ul";
            return (
              <L key={i} className={`space-y-1.5 pl-6 ${b.ordered ? "list-decimal" : "list-disc"} marker:text-brand`}>
                {b.list.map((x, j) => <li key={j}>{typeof x === "string" ? linkify(x) : x}</li>)}
              </L>
            );
          }
          if ("table" in b)
            return (
              <figure key={i} className="sm:overflow-x-auto">
                {/* Телефон: каждая строка — карточка; третья колонка раньше пряталась за правым краем */}
                <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white text-[14.5px] sm:hidden">
                  {b.table.rows.map((r, j) => (
                    <div key={j} className="px-3 py-2.5">
                      {/* короткое второе значение (цена) — в одну строку с названием, остальное — мелко ниже */}
                      {String(r[1] ?? "").length <= 28 ? (
                        <p className="flex items-baseline justify-between gap-3">
                          <span className="font-medium">{tipLink(r[0])}</span>
                          <span className="max-w-[45%] shrink-0 text-right font-semibold">{tipLink(r[1])}</span>
                        </p>
                      ) : (
                        <>
                          <p className="font-medium">{tipLink(r[0])}</p>
                          <p className="mt-0.5 text-[13.5px]">
                            <span className="text-muted">{b.table.head[1]}: </span>
                            {tipLink(r[1])}
                          </p>
                        </>
                      )}
                      {r.slice(2).map((c, k) => (
                        <p key={k} className="mt-0.5 text-[12.5px] text-muted">
                          {b.table.head[k + 2]}: {tipLink(c)}
                        </p>
                      ))}
                    </div>
                  ))}
                </div>
                <table className="hidden w-full min-w-[480px] border-collapse sm:table overflow-hidden rounded-2xl border border-line bg-white text-left text-[14.5px]">
                  <thead className="bg-cream">
                    <tr>
                      {b.table.head.map((h, j) => (
                        <th key={j} className="border-b border-line px-3 py-2 font-semibold">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.table.rows.map((r, j) => (
                      <tr key={j} className="border-b border-line last:border-0">
                        {r.map((c, k) => (
                          <td key={k} className={`px-3 py-2 align-top ${k === 0 ? "font-medium" : ""}`}>{tipLink(c)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {b.table.caption && <figcaption className="mt-1.5 text-[12.5px] text-muted">{b.table.caption}</figcaption>}
              </figure>
            );
          if ("tip" in b) {
            // «Коротко:\n• факт\n• факт» → заголовок и аккуратный список
            const lines = b.tip.split("\n").map((x) => x.trim()).filter(Boolean);
            const items = lines.filter((x) => /^[•\-–]\s*/.test(x)).map((x) => x.replace(/^[•\-–]\s*/, ""));
            const head = lines.filter((x) => !/^[•\-–]\s*/.test(x)).join(" ");
            if (items.length >= 2)
              return (
                <div key={i} className="rounded-2xl border border-[#f0d58a] bg-[#fff8e6] p-4 text-[15px]">
                  {head && <p className="font-bold">💡 {tipLink(head)}</p>}
                  <ul className={`${head ? "mt-2 " : ""}space-y-1.5 pl-5 [&>li]:list-disc [&>li]:marker:text-[#c9a227]`}>
                    {items.map((x, j) => <li key={j}>{tipLink(x)}</li>)}
                  </ul>
                </div>
              );
            return <p key={i} className="whitespace-pre-line rounded-2xl border border-[#f0d58a] bg-[#fff8e6] p-4 text-[15px]">💡 {tipLink(b.tip)}</p>;
          }
          if ("phones" in b)
            return (
              <div key={i} className="rounded-2xl bg-cream p-4">
                <p className="text-[14px] font-semibold">Номера, которые стоит сохранить:</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {QUICK.map((q) => (
                    <a key={q.dial} href={`tel:${q.dial}`} className="rounded-xl bg-white px-3 py-2 text-[13px] hover:shadow-sm">
                      <span className="text-muted">{q.icon} {q.label.ru}</span>
                      <span className="block whitespace-nowrap font-bold">{q.show}</span>
                    </a>
                  ))}
                </div>
                <Link href={href(lang, "/phones")} className="mt-2 inline-block text-[14px] font-semibold text-brand hover:underline">
                  Все полезные телефоны Батуми →
                </Link>
              </div>
            );
          if ("map" in b) {
            const pts = b.map.map((x, k) => ({ lat: x.lat, lng: x.lng, label: k + 1, title: `${k + 1}. ${x.name}`, subtitle: x.note }));
            return (
              <div key={i} className="rounded-2xl border border-line bg-white p-2">
                <Map height={380} points={pts} />
                <ol className="space-y-1 px-3 pb-2 pt-3 text-[14px]">
                  {b.map.map((x, k) => (
                    <li key={k} className="flex gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-[12px] font-bold text-white">{k + 1}</span>
                      <span>
                        <b>{x.name}</b>
                        {x.note ? <span className="text-muted"> — {x.note}</span> : null}{" "}
                        <a href={`https://www.google.com/maps/search/?api=1&query=${x.lat},${x.lng}`} target="_blank" rel="noopener noreferrer nofollow" className="whitespace-nowrap text-brand underline">
                          маршрут
                        </a>
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            );
          }
          if ("event" in b) {
            const e = b.event;
            const mapQ = encodeURIComponent(`${e.venue}, ${e.address}`);
            return (
              <div key={i} className="rounded-2xl border border-line bg-white p-4 sm:p-5">
                <p className="text-[13px] font-semibold uppercase tracking-wide text-brand">{e.when}</p>
                <p className="mt-1 text-[18px] font-bold leading-snug">{e.title}</p>
                {e.what && <p className="mt-1 text-[15px] text-[#3a3935]">{e.what}</p>}
                <p className="mt-2 text-[14px]">
                  📍 <b>{e.venue}</b>, {e.address}{" "}
                  <a href={`https://www.google.com/maps/search/?api=1&query=${mapQ}`} target="_blank" rel="noopener noreferrer nofollow" className="whitespace-nowrap text-brand underline">
                    на карте
                  </a>
                </p>
                {e.organizer && <p className="mt-1 text-[14px] text-muted">Организатор: {e.organizer}</p>}
                <div className="mt-2 flex flex-wrap gap-1.5 text-[13px]">
                  {e.price && <span className="rounded-full bg-brand-soft px-2.5 py-1 font-semibold text-brand-dark">🎟 {e.price}</span>}
                  {e.age && <span className="rounded-full bg-cream px-2.5 py-1">{e.age}</span>}
                </div>
                {e.note && <p className="mt-2 text-[13px] text-muted">ℹ️ {e.note}</p>}
                {(e.buy || e.info) && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {e.buy && (
                      <a href={e.buy} target="_blank" rel="noopener noreferrer nofollow" className="btn-primary h-10 px-4 text-[14px]">
                        Купить билет
                      </a>
                    )}
                    {e.info && (
                      <a href={e.info} target="_blank" rel="noopener noreferrer nofollow" className="btn-ghost h-10 px-4 text-[14px]">
                        Подробнее
                      </a>
                    )}
                  </div>
                )}
              </div>
            );
          }
          if ("spot" in b) {
            const e = b.spot;
            const mapQ = e.lat != null && e.lng != null ? `${e.lat},${e.lng}` : encodeURIComponent(`${e.name}, ${e.address}`);
            return (
              <div key={i} className="rounded-2xl border border-line bg-white p-4 sm:p-5">
                {e.opened && <p className="text-[13px] font-semibold uppercase tracking-wide text-brand">🆕 {e.opened}</p>}
                <p className="mt-1 text-[18px] font-bold leading-snug">{e.name}</p>
                <p className="mt-1 text-[15px] text-[#3a3935]">{linkify(e.what)}</p>
                <p className="mt-2 text-[14px]">
                  📍 {e.address}{" "}
                  <a href={`https://www.google.com/maps/search/?api=1&query=${mapQ}`} target="_blank" rel="noopener noreferrer nofollow" className="whitespace-nowrap text-brand underline">
                    на карте
                  </a>
                </p>
                {(e.hours || e.price) && (
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[13px]">
                    {e.hours && <span className="rounded-full bg-cream px-2.5 py-1">🕘 {e.hours}</span>}
                    {e.price && <span className="rounded-full bg-brand-soft px-2.5 py-1 font-semibold text-brand-dark">{e.price}</span>}
                  </div>
                )}
                <div className="mt-3 flex flex-wrap gap-2 text-[14px]">
                  {e.site && (
                    <a href={e.site} target="_blank" rel="noopener noreferrer nofollow" className="btn-ghost h-9 px-4 text-[13px]">
                      Сайт
                    </a>
                  )}
                  {e.ig && (
                    <a href={e.ig} target="_blank" rel="noopener noreferrer nofollow" className="btn-ghost h-9 px-4 text-[13px]">
                      Instagram
                    </a>
                  )}
                  <a href={e.src} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex h-9 items-center text-[13px] text-muted underline">
                    Источник
                  </a>
                </div>
              </div>
            );
          }
          if ("img" in b)
            return (
              <figure key={i} className="overflow-hidden rounded-2xl bg-cream">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={b.img.split("#")[0]} alt={b.alt} loading="lazy" className="w-full object-cover" />
                {b.license ? (
                  <figcaption className="px-4 py-2 text-[12px] text-muted">
                    {b.alt}. Фото: {b.credit},{" "}
                    <a href={b.source} target="_blank" rel="noopener noreferrer nofollow" className="underline">
                      {b.license}
                    </a>
                  </figcaption>
                ) : b.alt ? (
                  <figcaption className="px-4 py-2 text-[13px] text-muted">{b.alt}</figcaption>
                ) : null}
              </figure>
            );
          if ("places" in b) {
            const ps = b.places.map((r) => placeList.find((x) => x.id === r || x.slug === r)).filter((x): x is NonNullable<typeof x> => !!x);
            const start = placeN;
            const pts = ps
              .map((x, k) => ({ x, n: start + k + 1 }))
              .filter(({ x }) => x.lat != null && x.lng != null)
              .map(({ x, n }) => ({ lat: x.lat!, lng: x.lng!, label: n, title: `${n}. ${placeName(x, lang)}`, subtitle: placeAddr(x, lang) ?? undefined, href: href(lang, `/places/${x.slug}`) }));
            return (
              <div key={i} className="space-y-3">
                {pts.length > 0 && (
                  <div className="rounded-2xl border border-line bg-white p-2">
                    <Map height={360} points={pts} />
                    <p className="px-2 pb-1 pt-2 text-[13px] text-muted">
                      📍 Номер на карте = номер в списке ниже. Нажмите на кружок, чтобы увидеть название; колесо мыши — приблизить или отдалить.
                      {pts.length < ps.length ? ` На карте ${pts.length} из ${ps.length} — у остальных точный адрес уточняется.` : ""}
                    </p>
                  </div>
                )}
                {ps.map((x) => (
                  <div key={x.id} id={`p-${++placeN}`} className="scroll-mt-24">
                    <PlaceCard p={x} lang={lang} n={placeN} wide />
                  </div>
                ))}
              </div>
            );
          }
          if ("link" in b)
            return (
              <Link key={i} href={href(lang, b.href)} className="flex items-center justify-between gap-3 rounded-2xl bg-brand px-5 py-4 text-[16px] font-semibold text-white hover:bg-brand-dark">
                {b.link} <span aria-hidden>→</span>
              </Link>
            );
          return (
            <Link key={i} href={href(lang, cityOk && cityOk !== "batumi" ? `/?city=${cityOk}&cat=${b.cat}` : `/services/${b.cat}`)} className="flex items-center justify-between gap-3 rounded-2xl bg-brand px-5 py-4 text-[16px] font-semibold text-white hover:bg-brand-dark">
              {b.cta} <span aria-hidden>→</span>
            </Link>
          );
        })}
      </article>

      {a.photos && a.photos.length > 0 && <ArticleGallery photos={a.photos} />}

      {a.sources && a.sources.length > 1 ? (
        <p className="mt-6 text-[14px] text-muted">
          Источники:{" "}
          {a.sources.map((s, k) => (
            <span key={s.url}>
              {k > 0 && ", "}
              <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="text-brand underline">
                {s.name}
              </a>
            </span>
          ))}
        </p>
      ) : (
        a.source && (
          <p className="mt-6 text-[14px] text-muted">
            Источник:{" "}
            <a href={a.source.url} target="_blank" rel="noopener noreferrer nofollow" className="text-brand underline">
              {a.source.name}
            </a>
          </p>
        )
      )}

      {author && (
        <section className="mt-8 flex flex-col gap-4 rounded-2xl border border-line bg-cream p-5 sm:flex-row sm:items-center">
          {author.photo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={author.photo_url} alt="" className="h-16 w-16 shrink-0 rounded-full object-cover" />
          ) : (
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[26px]">✍️</span>
          )}
          <div className="min-w-0 grow">
            <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Автор статьи</p>
            <p className="text-[17px] font-bold">{author.name}</p>
            <p className="text-[14px] text-muted">
              {categoryLabel(author.category, "ru")}
              {isCity(author.city) ? ` · ${cityLabel(author.city, "ru")}` : ""}
            </p>
            <p className="mt-1 text-[12.5px] text-muted">Статья написана специалистом и проверена редакцией NomerOk. Мнение автора может не совпадать с мнением редакции.</p>
          </div>
          <Link href={`/ru/master/${author.slug}`} className="btn-primary h-11 shrink-0 px-5 text-[14px]">
            Анкета и контакты
          </Link>
        </section>
      )}

      {rem && remBot && (
        <a href={`https://t.me/${remBot}?start=rem_${rem.id}`} target="_blank" rel="noopener noreferrer" className="mt-8 flex items-center gap-3 rounded-2xl border border-[#229ED9]/30 bg-[#eef8fd] p-4 hover:shadow-sm">
          <span className="text-[28px]" aria-hidden>🔔</span>
          <span className="min-w-0 grow">
            <span className="block text-[15px] font-bold">Напомнить {rem.when.ru} в Telegram</span>
            <span className="block text-[13px] text-muted">«{rem.title.ru}» — раз в год, бесплатно, отписаться одной кнопкой</span>
          </span>
          <span className="shrink-0 text-[14px] font-semibold text-[#1c89bd]">Подписаться →</span>
        </a>
      )}

      <div className="mt-8 rounded-2xl border border-line bg-white p-4">
        <ArticleShare url={`${SITE_URL}/ru/guide/${a.slug}`} title={a.h1} />
      </div>

      {a.faq && a.faq.length > 0 && (
        <section className="mt-10">
          <h2 className="text-[21px] font-bold">Частые вопросы</h2>
          <div className="mt-3 space-y-3">
            {a.faq.map((f) => (
              <details key={f.q} className="rounded-2xl border border-line bg-white p-4">
                <summary className="cursor-pointer font-semibold">{f.q}</summary>
                <p className="mt-2 text-[15px] text-[#3a3935]">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}



      <ArticleComments slug={a.slug} comments={comments} />

      {(topicCats.length > 0 || cityOk) && (
        <section className="mt-10 rounded-2xl bg-brand-soft p-5">
          <h2 className="text-[18px] font-bold">🔎 Специалисты по теме{cityOk ? ` ${cityIn(cityOk, "ru")}` : ""}</h2>
          <p className="mt-1 text-[14px] text-[#3d5a4c]">Фото работ, цены и отзывы — связывайтесь напрямую или оставьте заявку.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {topicCats.map((c) => (
              <Link key={c} href={href(lang, cityOk && cityOk !== "batumi" ? `/?city=${cityOk}&cat=${c}#masters` : `/services/${c}`)} className="rounded-full bg-white px-3.5 py-1.5 text-[14px] font-medium text-brand-dark hover:shadow-sm">
                {categoryLabel(c, "ru")}
              </Link>
            ))}
            <Link href={href(lang, cityOk ? `/?city=${cityOk}#masters` : "/#masters")} className="rounded-full bg-brand px-3.5 py-1.5 text-[14px] font-semibold text-white">
              Все специалисты{cityOk ? ` ${cityIn(cityOk, "ru")}` : ""} →
            </Link>
          </div>
        </section>
      )}

      {(cityOk || cityGuide) && (
        <div className="mt-4 flex flex-wrap gap-2 text-[14px]">
          {cityOk && (
            <Link href={href(lang, `/guide?r=news&c=${["tbilisi", "batumi", "kutaisi"].includes(cityOk) ? cityOk : "regions"}`)} className="rounded-full border border-line px-3.5 py-1.5 hover:border-brand">
              📰 Ещё новости: {cityLabel(cityOk, "ru")}
            </Link>
          )}
          {cityGuide && (
            <Link href={href(lang, `/guide/${cityGuide.slug}`)} className="rounded-full border border-line px-3.5 py-1.5 hover:border-brand">
              🏙 {cityGuide.h1}
            </Link>
          )}
        </div>
      )}

      {others.length > 0 && (
        <section className="mt-10">
          <h2 className="text-[20px] font-bold">Читайте также</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((o, i) => (
              <Link key={o.slug} href={href(lang, `/guide/${o.slug}`)} className={`group overflow-hidden rounded-2xl border border-line bg-white transition hover:shadow-md ${i < 5 && others.length >= 8 ? "lg:hidden" : ""} ${i >= 6 ? "hidden lg:block" : ""}`}>
                <span className={`relative flex aspect-[16/10] items-center justify-center overflow-hidden bg-gradient-to-br ${RUBRICS[o.rubric ?? "home"].bg}`}>
                  {o.cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={o.cover} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" style={posStyle(o.cover)} />
                  ) : (
                    <span className="text-[44px]" aria-hidden>
                      {o.emoji}
                    </span>
                  )}
                  <span className="absolute left-2 top-2 rounded-full bg-white/85 px-2 py-0.5 text-[11px] font-semibold">
                    {RUBRICS[o.rubric ?? "home"].emoji} {RUBRICS[o.rubric ?? "home"].label}
                  </span>
                </span>
                <span className="block p-3 text-[15px] font-semibold leading-snug group-hover:text-brand">{o.h1}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
      </div>
      <GuideSidebar articles={ARTICLES} current={a.slug} related={others} />
    </div>
  );
}
