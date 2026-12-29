import type { Metadata } from "next";
import { priceHistory } from "@/lib/realty-extras-db";
import { PriceChart } from "@/components/PriceChart";
import { InstallmentCalc } from "@/components/InstallmentCalc";
import { AlertButton } from "@/components/AlertButton";
import { CompareBar, CompareToggle } from "@/components/CompareProjects";
import { getProjectFull, allProjects } from "@/lib/projects-all";
import { UnitsBrowser } from "@/components/UnitsBrowser";
import { DevLeadForm } from "@/components/DevLeadForm";
import { ArticleGallery } from "@/components/ArticleGallery";
import { listListings } from "@/lib/realty-db";
import { ListingCard } from "@/components/ListingCard";
import type { Listing } from "@/lib/realty";
import Link from "next/link";
import { listPublishedMasters, mastersInBuilding } from "@/lib/db";
import { categoryLabel } from "@/lib/categories";
import { notFound } from "next/navigation";
import { pageMeta } from "@/lib/i18n/page";
import { IMAGE_KIND, PROJECTS, PROJECT_STATUS, pimg, type ImageKind, fmtMoney, priceLine, projectBySlug, projectPlace } from "@/lib/projects";
import { cityIn, cityLabel } from "@/lib/cities";
import { GeoBlocks } from "@/components/geo/GeoBlocks";
import { ProjectLeadForm } from "@/components/ProjectLeadForm";
import { Map } from "@/components/map/Map";
import { geoPhoto } from "@/lib/geo-photo";
import { projectPhotos } from "@/lib/project-photos";
import { allProjectMedia } from "@/lib/project-media";
import { Gallery } from "@/components/Gallery";
import { SITE_URL } from "@/lib/site";
import { developerBySlug } from "@/lib/developers";

export const revalidate = 86400;

type Props = { params: Promise<{ lang: string; slug: string }> };

export function generateStaticParams() {
  return PROJECTS.map((p) => ({ lang: "ru", slug: p.slug }));
}

const label = (id: string) => cityLabel(id, "ru");
const where = (p: { city?: string; place?: string }) => (p.place ? `в ${p.place}` : p.city ? cityIn(p.city, "ru") : "в Грузии");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  const p = (await getProjectFull(slug))?.p ?? null;
  if (lang !== "ru" || !p) return {};
  const price = priceLine(p);
  return pageMeta("ru", `/novostroyki/${p.slug}`, `ЖК ${p.name} ${where(p)}: цены, срок сдачи, застройщик ${p.developer}`, `${PROJECT_STATUS[p.status].label}${p.completion ? `, сдача ${p.completion}` : ""}${price ? `, ${price}` : ""}. ${p.lead}`.slice(0, 200));
}

export default async function ProjectPage({ params }: Props) {
  const { lang, slug } = await params;
  const full = await getProjectFull(slug);
  if (lang !== "ru" || !full) notFound();
  const { p, dev: devProj, units } = full;
  // история цены за м² (пишется раз в день, см. lib/realty-daily.ts)
  const priceHist = (await priceHistory(p.slug).catch(() => [])).filter((x) => x.per_m2).map((x) => ({ day: x.day, v: x.per_m2! }));
  const st = PROJECT_STATUS[p.status];
  // то же фото, что в списке (у каждого ЖК своё)
  // фото застройщика из кабинета важнее загруженных в админке
  const own = devProj?.photos.length ? undefined : (await allProjectMedia().catch(() => null))?.get(p.slug);
  // Квартиры в этом ЖК, которые разместили собственники, агенты и сам застройщик
  // мастера, с которыми договорились клиенты из этого ЖК (по заявкам на NomerOk)
  const workedIds = await mastersInBuilding(p.name).catch(() => [] as string[]);
  const workedHere = workedIds.length ? (await listPublishedMasters().catch(() => [])).filter((x) => !x.demo && workedIds.includes(x.id)).slice(0, 8) : [];
  const forSale = (await listListings({ project: p.slug }).catch(() => ({ items: [] as Listing[], total: 0 }))).items.filter((l) => l.deal === "sale");
  // свои фото (админка) → фото застройщика → вид района
  const gallery = own?.photos.length
    ? { urls: own.photos, credit: own.credit, items: own.photos.slice(1).map((url) => ({ url, caption: "" })) }
    : p.images?.length
      ? {
          urls: p.images.map((i) => pimg(i.url)),
          credit: [...new Set(p.images.map((i) => i.credit))].join(", "),
          items: p.images.slice(1).map((i) => ({ url: pimg(i.url), caption: i.caption ?? "", sec: i.kind ?? "exterior" })),
        }
      : null;
  const kinds = (Object.keys(IMAGE_KIND) as ImageKind[]).map((id) => ({ id, label: IMAGE_KIND[id] }));
  const dev = p.developerSlug ? developerBySlug(p.developerSlug) : null;
  const photo = gallery ? null : ((await projectPhotos().catch(() => null))?.get(p.slug) ?? (await geoPhoto(p.photo?.q, Date.now() + 1200)));
  const c = p.price?.currency ?? "USD";
  const facts: [string, React.ReactNode][] = [
    ["Застройщик", dev ? <Link href={`/ru/novostroyki/z/${dev.slug}`} className="text-brand underline-offset-2 hover:underline">{p.developer} →</Link> : p.developer],
    ["Статус", st.label],
    ...(p.completion ? ([["Срок сдачи", p.completion]] as [string, string][]) : []),
    ...(p.price?.perM2 ? ([["Цена за м²", `от ${fmtMoney(p.price.perM2, c)}`]] as [string, string][]) : []),
    ...(p.price?.from ? ([["Квартиры", `от ${fmtMoney(p.price.from, c)}`]] as [string, string][]) : []),
    ...(p.floors ? ([["Этажей", p.floors]] as [string, string][]) : []),
    ...(p.units ? ([["Квартир", String(p.units)]] as [string, string][]) : []),
    ["Где", [projectPlace(p, label), p.district, p.address].filter(Boolean).join(", ")],
  ];
  const others = (await allProjects()).filter((x) => x.slug !== p.slug && (x.city ?? x.place) === (p.city ?? p.place)).slice(0, 3);
  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "Residence",
      name: `ЖК ${p.name}`,
      description: p.lead,
      url: `${SITE_URL}/ru/novostroyki/${p.slug}`,
      ...(p.address ? { address: { "@type": "PostalAddress", streetAddress: p.address, addressLocality: projectPlace(p, label), addressCountry: "GE" } } : {}),
      ...(p.coords ? { geo: { "@type": "GeoCoordinates", latitude: p.coords[0], longitude: p.coords[1] } } : {}),
    },
    ...(p.faq?.length ? [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: p.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }] : []),
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Новостройки", item: `${SITE_URL}/ru/novostroyki` }, { "@type": "ListItem", position: 2, name: `ЖК ${p.name}`, item: `${SITE_URL}/ru/novostroyki/${p.slug}` }] },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <nav className="flex flex-wrap gap-1.5 text-[14px] text-muted">
        <Link href="/ru/novostroyki" className="hover:text-brand">Новостройки</Link>
        {p.city && (
          <>
            ›{" "}
            <Link href={`/ru/novostroyki?city=${p.city}`} className="hover:text-brand">
              {label(p.city)}
            </Link>
          </>
        )}
      </nav>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px]">
        <span className={`rounded-full px-2.5 py-0.5 font-semibold ${st.cls}`}>{st.label}</span>
        {p.completion && <span className="text-muted">Сдача: {p.completion}</span>}
      </div>
      <h1 className="mt-2 text-[28px] font-bold leading-tight sm:text-[38px]">
        ЖК {p.name} {where(p)}
      </h1>
      <p className="mt-2 max-w-3xl text-[16px] leading-relaxed text-[#3a3935] sm:text-[18px]">{p.lead}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <CompareToggle slug={p.slug} big />
        <AlertButton project={p.slug} />
      </div>
      <CompareBar />

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0">
          {gallery ? (
            <div className="mb-6">
              {/* Фото целиком, без обрезки: по бокам — размытая копия того же фото */}
              <div className="relative mb-2 aspect-[4/3] overflow-hidden rounded-2xl bg-ink sm:aspect-[16/10]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={gallery.urls[0]} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-2xl" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={gallery.urls[0]} alt={`ЖК ${p.name}`} className="relative h-full w-full object-contain" />
              </div>
              {gallery.items.length > 0 && <Gallery items={gallery.items} sections={kinds} allLabel="Все фото" moreText="Все фото ({n})" />}
              {gallery.credit && <p className="mt-1 text-[12px] text-muted">Фото и визуализации: {gallery.credit}</p>}
            </div>
          ) : null}
          {photo && (
            <figure className="mb-6 overflow-hidden rounded-2xl border border-line bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt={p.photo?.alt ?? `Район ЖК ${p.name}`} className="aspect-[16/9] w-full object-cover" />
              <figcaption className="px-3 py-2 text-[12px] text-muted">
                {p.photo?.alt ?? "Вид района"} · фото:{" "}
                <a href={photo.source} target="_blank" rel="noopener noreferrer nofollow" className="underline">
                  {photo.credit}
                </a>
                , {photo.license}
              </figcaption>
            </figure>
          )}
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3">
            {facts.map(([k, v], i) => {
              // последняя короткая плашка растягивается до конца ряда — без серых пустых клеток
              const n = facts.filter(([x]) => x !== "Где").length;
              const last = k !== "Где" && i === n - 1;
              const span = last ? `${n % 2 === 1 ? "col-span-2" : ""} ${n % 3 === 1 ? "sm:col-span-3" : n % 3 === 2 ? "sm:col-span-2" : "sm:col-span-1"}` : "";
              return (
                <div key={k} className={`bg-white p-3.5 ${k === "Где" ? "col-span-full" : span}`}>
                  <dt className="text-[12px] text-muted">{k}</dt>
                  <dd className="mt-0.5 text-[15px] font-semibold leading-snug">{v}</dd>
                </div>
              );
            })}
          </dl>
          {p.price && (
            <p className="mt-2 text-[12px] text-muted">
              Цены — на {p.price.date}. Актуальные условия уточняйте по заявке.
            </p>
          )}
          {priceHist.length >= 2 && (
            <section className="mt-6">
              <PriceChart points={priceHist} />
            </section>
          )}
          {p.features && p.features.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {p.features.map((f) => (
                <span key={f} className="rounded-full bg-cream px-3 py-1 text-[13px]">
                  {f}
                </span>
              ))}
            </div>
          )}

          {p.units_table && p.units_table.length > 0 && (
            <section className="mt-8">
              <h2 className="text-[22px] font-bold">Квартиры и цены</h2>
              <div className="mt-3 overflow-hidden rounded-2xl border border-line bg-white">
                <table className="w-full text-left text-[15px]">
                  <thead className="bg-cream text-[13px] text-muted">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Тип</th>
                      <th className="px-4 py-2.5 font-semibold">Площадь</th>
                      <th className="px-4 py-2.5 font-semibold">Цена от</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {p.units_table.map((u) => (
                      <tr key={u.type + (u.area ?? "")}>
                        <td className="px-4 py-2.5 font-semibold">
                          {u.type}
                          {u.note && <span className="block text-[12px] font-normal text-muted">{u.note}</span>}
                        </td>
                        <td className="px-4 py-2.5">{u.area ?? "—"}</td>
                        <td className="px-4 py-2.5">{u.priceFrom ? fmtMoney(u.priceFrom, c) : "по запросу"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {units.length > 0 && (
            <section id="kvartiry" className="mt-8 scroll-mt-20">
              <h2 className="text-[22px] font-bold">Квартиры от застройщика</h2>
              <div className="mt-3">
                <UnitsBrowser units={units} project={p.slug} projectName={`ЖК ${p.name}`} />
              </div>
            </section>
          )}

          <section className="mt-8">
            <h2 className="text-[22px] font-bold">{units.length ? "Квартиры от собственников и агентов" : "Квартиры в продаже"}{forSale.length ? ` · ${forSale.length}` : ""}</h2>
            {forSale.length > 0 ? (
              <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3">
                {forSale.slice(0, 9).map((l) => (
                  <ListingCard key={l.id} l={l} lang="ru" realtor={l.contact_name ? { name: l.contact_name } : null} />
                ))}
              </div>
            ) : (
              <p className="mt-2 text-[15px] text-muted">Пока никто не разместил квартиру в этом комплексе.</p>
            )}
            <Link href={`/ru/realty/my?new=1&project=${p.slug}`} className="btn-ghost mt-3 h-10 px-4 text-[14px]">
              + Продаёте квартиру в ЖК {p.name}? Разместить бесплатно
            </Link>
          </section>

          {p.amenities && p.amenities.length > 0 && (
            <section className="mt-8">
              <h2 className="text-[22px] font-bold">В комплексе</h2>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {p.amenities.map((a) => (
                  <li key={a} className="flex gap-2 rounded-xl bg-white px-3.5 py-2.5 text-[15px] ring-1 ring-line">
                    <span className="text-brand">✓</span>
                    {a}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {p.payment && p.payment.length > 0 && (
            <section className="mt-8">
              <h2 className="text-[22px] font-bold">Условия покупки</h2>
              <ul className="mt-3 space-y-2 text-[15px]">
                {p.payment.map((x) => (
                  <li key={x} className="flex gap-2">
                    <span className="text-brand">•</span>
                    {x}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[12px] text-muted">Условия могут меняться — точные уточняйте по заявке.</p>
            </section>
          )}

          {p.progress && p.progress.length > 0 && (
            <section className="mt-8">
              <h2 className="text-[22px] font-bold">Ход строительства</h2>
              <ol className="mt-3 space-y-3 border-l-2 border-brand/30 pl-5">
                {(devProj?.progress.length ? devProj.progress : p.progress.map((x) => ({ ...x, photos: [] as string[] }))).map((x) => (
                  <li key={x.date + x.text} className="relative">
                    <span className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full bg-brand" />
                    <p className="text-[13px] font-semibold text-brand-dark">{x.date}</p>
                    {x.text && <p className="text-[15px] text-[#3a3935]">{x.text}</p>}
                    {x.photos.length > 0 && <ArticleGallery photos={x.photos} className="mt-2" />}
                  </li>
                ))}
              </ol>
            </section>
          )}

          <div className="mt-8">
            <GeoBlocks blocks={p.body} self={`/ru/novostroyki/${p.slug}`} cityQuery={p.city} />
          </div>

          {p.coords && (
            <section className="mt-8">
              <h2 className="text-[22px] font-bold">Расположение</h2>
              <div className="mt-3 overflow-hidden rounded-2xl border border-line bg-white p-2">
                <Map height={340} points={[{ lat: p.coords[0], lng: p.coords[1], title: `ЖК ${p.name}`, subtitle: p.address }]} />
              </div>
            </section>
          )}

          {workedHere.length > 0 && (
            <section className="mt-8">
              <h2 className="text-[22px] font-bold">Мастера, которые работали в {p.name}</h2>
              <p className="mt-1 text-[13px] text-muted">По заявкам на NomerOk, где клиенты из этого ЖК подтвердили, что договорились со специалистом.</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {workedHere.map((w) => (
                  <Link key={w.slug} href={`/ru/master/${w.slug}`} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3 hover:shadow-sm">
                    {w.photo_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={w.photo_url} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
                    ) : (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[18px]">👤</span>
                    )}
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{w.name}</span>
                      <span className="block truncate text-[13px] text-muted">{categoryLabel(w.category, "ru")}</span>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {p.faq && p.faq.length > 0 && (
            <section className="mt-8">
              <h2 className="text-[22px] font-bold">Вопросы</h2>
              <div className="mt-3 divide-y divide-line rounded-2xl border border-line bg-white">
                {p.faq.map((f) => (
                  <div key={f.q} className="p-4">
                    <p className="font-semibold">{f.q}</p>
                    <p className="mt-1 text-[15px] text-[#3a3935]">{f.a}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="mt-8 text-[13px] leading-relaxed text-muted">
            {devProj && !devProj.linked_slug ? (
              <p>Информацию о ЖК, квартирах и ценах размещает застройщик в своём кабинете на NomerOk{p.updated ? `, обновлено ${p.updated}` : ""}. Это не оферта — условия уточняйте в отделе продаж.</p>
            ) : (
              <p>Описание составлено редакцией NomerOk по материалам застройщика и открытым источникам{p.updated ? `, проверено ${p.updated}` : ""}{devProj ? "; квартиры, цены, фото и ход стройки — от застройщика" : ""}. Это не официальный сайт застройщика и не оферта.</p>
            )}
            {!devProj && (
              <p className="mt-2">
                Вы представляете застройщика?{" "}
                <Link href={`/ru/realty/dev?claim=${p.slug}`} className="font-semibold text-brand underline">
                  Добавьте квартиры, планировки и ход стройки бесплатно →
                </Link>
              </p>
            )}
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          {devProj ? (
            <div className="space-y-4">
              <div className="rounded-3xl border border-line bg-white p-5">
                <p className="text-[19px] font-bold leading-tight">Написать застройщику</p>
                <p className="mt-1 mb-4 text-[14px] text-muted">Заявка уйдёт в отдел продаж ЖК {p.name}: свободные квартиры, планировки, рассрочка.</p>
                {units.length > 0 && (
                  <a href="#kvartiry" className="btn-ghost mb-3 h-10 w-full text-[14px]">
                    Выбрать квартиру · свободно {units.filter((u) => u.status === "free").length}
                  </a>
                )}
                <DevLeadForm project={p.slug} />
              </div>
              <details className="rounded-3xl border border-line bg-white p-5">
                <summary className="cursor-pointer text-[15px] font-semibold">Подобрать и другие варианты через агентство</summary>
                <div className="mt-3">
                  <ProjectLeadForm project={p.slug} projectName={`ЖК ${p.name}`} city={p.city} />
                </div>
              </details>
            </div>
          ) : (
            <div className="rounded-3xl border border-line bg-white p-5">
              <p className="text-[19px] font-bold leading-tight">Узнать цены и свободные квартиры</p>
              <p className="mt-1 mb-4 text-[14px] text-muted">Специалист агентства недвижимости пришлёт планировки и условия или предложит похожие варианты.</p>
              <ProjectLeadForm project={p.slug} projectName={`ЖК ${p.name}`} city={p.city} />
            </div>
          )}
          <div>
            <p className="mb-2 text-[15px] font-semibold">🧮 Сколько платить в месяц</p>
            <InstallmentCalc price={p.price?.currency !== "GEL" ? p.price?.from : undefined} />
          </div>
        </aside>
      </div>

      {others.length > 0 && (
        <section className="mt-12">
          <h2 className="text-[22px] font-bold">Другие новостройки {where(p)}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {others.map((x) => (
              <Link key={x.slug} href={`/ru/novostroyki/${x.slug}`} className="rounded-2xl border border-line bg-white p-4 transition hover:border-brand">
                <span className="text-[12px] font-semibold text-muted">{PROJECT_STATUS[x.status].label}</span>
                <span className="mt-1 block text-[16px] font-bold">ЖК {x.name}</span>
                <span className="mt-1 block text-[13px] text-muted">{priceLine(x) ?? x.developer}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
