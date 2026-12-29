import type { Metadata } from "next";
import { Crumbs } from "@/components/Crumbs";
import { SiteSearch } from "@/components/SiteSearch";
import { allProjects } from "@/lib/projects-all";
import { projectPhotos } from "@/lib/project-photos";
import { ProjectCard } from "@/components/ProjectCard";
import { pimg } from "@/lib/projects";
import type { CommonsPhoto } from "@/lib/commons";
import { AlertButton } from "@/components/AlertButton";
import Link from "next/link";
import { langOf, pageMeta, type LangParams } from "@/lib/i18n/page";
import { href, type Locale } from "@/lib/i18n";
import { listListings } from "@/lib/realty-db";
import { KINDS, DEALS } from "@/lib/realty";
import { localizeMasters } from "@/lib/translate-db";
import { listPublishedMasters } from "@/lib/db";
import { cityIn, cityOf } from "@/lib/cities";
import { listingTile } from "@/components/ListingCard";
import { CatTiles } from "@/components/CatTiles";
import { CityPick } from "@/components/CityPick";
import { RealtyFilters, RealtyFiltersPhone } from "@/components/RealtyFilters";
import { RealtyResults } from "@/components/RealtyResults";

export const dynamic = "force-dynamic";

const T = {
  ru: { title: (c: string) => `Недвижимость ${c}: аренда квартир, посуточно, продажа`, h1: "Недвижимость", lead: "Аренда квартир помесячно и посуточно, продажа и сдача под залог — от собственников, агентов, агентств и застройщиков. Видно, кто разместил объявление.", all: "Все", rooms: "Спальни", studio: "Студия", price: "Цена до", district: "Район", any: "Любой", find: "Показать", empty: "По этим условиям пока нет объявлений. Оставьте заявку — риелторы подберут варианты.", req: "Оставить заявку риелторам", found: (n: number) => `Найдено: ${n}`, realtor: "Вы риелтор?", realtorText: "Публикуйте объявления бесплатно — вручную или автоматически из своего Telegram-канала.", realtorBtn: "Как подключить", more: "Ещё" },
  en: { title: (c: string) => `Real estate ${c}: rentals, daily rentals, sales`, h1: "Real estate", lead: "Long-term and daily rentals, sales and pledge rentals — from owners, agents, agencies and developers. You see who posted each listing.", all: "All", rooms: "Bedrooms", studio: "Studio", price: "Price up to", district: "District", any: "Any", find: "Show", empty: "No listings match yet. Leave a request and agents will offer options.", req: "Request to agents", found: (n: number) => `Found: ${n}`, realtor: "Are you an agent?", realtorText: "Post listings for free — manually or automatically from your Telegram channel.", realtorBtn: "How to connect", more: "More" },
  ka: { title: (c: string) => `უძრავი ქონება ${c}: ქირა და გაყიდვა რიელტორებისგან`, h1: "უძრავი ქონება", lead: "ბინები ქირით, დღიურად და გასაყიდად — მხოლოდ რიელტორებისა და სააგენტოებისგან, რომლებსაც NomerOk-ზე ანკეტა აქვთ.", all: "ყველა", rooms: "საძინებელი", studio: "სტუდიო", price: "ფასი მდე", district: "რაიონი", any: "ნებისმიერი", find: "ჩვენება", empty: "ამ პირობებით განცხადებები ჯერ არ არის. დატოვეთ განაცხადი — რიელტორები შეგირჩევენ.", req: "განაცხადი რიელტორებს", found: (n: number) => `ნაპოვნია: ${n}`, realtor: "რიელტორი ხართ?", realtorText: "განათავსეთ განცხადებები უფასოდ — ხელით ან ავტომატურად თქვენი Telegram-არხიდან.", realtorBtn: "როგორ დავაკავშიროთ", more: "მეტი" },
} as const;

type SP = { city?: string; deal?: string; rooms?: string; max?: string; min?: string; district?: string; page?: string; kind?: string; area?: string; new?: string; reno?: string; am?: string; owner?: string; floor?: string; sort?: string };
/** Сбросить всё, что выбрано в фильтрах. */
const EMPTY = { city: undefined, deal: undefined, rooms: undefined, min: undefined, max: undefined, district: undefined, page: undefined, kind: undefined, area: undefined, new: undefined, reno: undefined, am: undefined, owner: undefined, floor: undefined, sort: undefined };
const EMPTY_CITY = {
  ru: "Объявлений в этом городе пока нет. Опишите, что ищете: заявку увидят риелторы. Сдаёте или продаёте? Разместите объект бесплатно.",
  en: "No listings in this city yet. Describe what you are looking for and agents will see your request. Renting out or selling? Post it for free.",
  ka: "ამ ქალაქში განცხადებები ჯერ არ არის. აღწერეთ, რას ეძებთ: განაცხადს რიელტორები ნახავენ. აქირავებთ ან ყიდით? განათავსეთ უფასოდ.",
} as const;
const DEAL_H1 = {
  ru: { rent: "Аренда недвижимости", sale: "Продажа недвижимости", daily: "Жильё посуточно", pledge: "Жильё под залог" },
  en: { rent: "Property for rent", sale: "Property for sale", daily: "Daily rentals", pledge: "Pledge rentals" },
  ka: { rent: "ქირავდება უძრავი ქონება", sale: "იყიდება უძრავი ქონება", daily: "ბინები დღიურად", pledge: "გირავდება ბინები" },
} as const;

export async function generateMetadata({ params, searchParams }: LangParams & { searchParams: Promise<SP> }): Promise<Metadata> {
  const lang = (await langOf(params)) as Locale;
  const sp = await searchParams;
  const city = cityOf(sp.city);
  return pageMeta(lang, "/realty", T[lang].title(cityIn(city, lang)), T[lang].lead);
}

export default async function RealtyPage({ params, searchParams }: LangParams & { searchParams: Promise<SP> }) {
  const lang = (await langOf(params)) as Locale;
  const t = T[lang];
  const sp = await searchParams;
  const city = cityOf(sp.city);
  const deal = sp.deal && sp.deal in DEALS ? sp.deal : undefined;
  const rooms = sp.rooms !== undefined && /^[0-3]$/.test(sp.rooms) ? Number(sp.rooms) : undefined;
  const maxPrice = Number(sp.max) > 0 ? Number(sp.max) : undefined;
  const minPrice = Number(sp.min) > 0 ? Number(sp.min) : undefined;
  const minFloor = Number(sp.floor) > 0 ? Number(sp.floor) : undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const kind = sp.kind && sp.kind in KINDS ? sp.kind : undefined;
  const minArea = Number(sp.area) > 0 ? Number(sp.area) : undefined;
  const amenity = sp.am && ["sea_view", "pets_ok", "balcony"].includes(sp.am) ? sp.am : undefined;
  const [{ items, total }, masters] = await Promise.all([
    listListings({
      city,
      deal,
      rooms,
      maxPrice,
      minPrice,
      district: sp.district || undefined,
      page,
      kind,
      minArea,
      building: sp.new === "1" ? "new" : undefined,
      renovated: sp.reno === "1",
      amenity,
      owner: sp.owner === "1",
      minFloor,
      sort: sp.sort === "cheap" || sp.sort === "expensive" ? sp.sort : undefined,
    }),
    listPublishedMasters().then((x) => localizeMasters(x, lang)).catch(() => []),
  ]);
  const byId = new Map(masters.map((m) => [m.id, m]));
  // Раздел открыт всегда (23.11.2026): разместить объект может любой — пустой раздел зовёт стать первым
  // объявления риелторов — только с живой анкетой; собственники, агенты и застройщики без анкеты — как есть
  const list = items.filter((l) => !l.master_id || byId.has(l.master_id));
  // Новостройки из нашего каталога: при пустом разделе — вместо пустоты, при покупке — рядом с объявлениями
  const showProjects = lang === "ru" && (!list.length || !deal || deal === "sale");
  const allP = showProjects ? await allProjects().catch(() => []) : [];
  const inCity = allP.filter((p) => p.city === city);
  const others = allP.filter((p) => p.city !== city);
  const pPhotos = allP.length ? await projectPhotos().catch(() => new globalThis.Map<string, CommonsPhoto>()) : new globalThis.Map<string, CommonsPhoto>();
  const card = (p: (typeof allP)[number]) => (
    <ProjectCard key={p.slug} p={p} photo={pPhotos.get(p.slug) ?? (p.images?.[0] ? { url: pimg(p.images[0].url, true), credit: p.images[0].credit, license: "", source: "", title: "dev" } : undefined)} />
  );
  const projectsBlock = allP.length ? (
    <section className="mt-12">
      {inCity.length > 0 && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 className="text-[20px] font-bold">
              🏗 Новостройки {cityIn(city, "ru")}
              <span className="font-normal text-muted"> · {inCity.length}</span>
            </h2>
            <Link href={`/ru/novostroyki?city=${city}`} className="text-[14px] font-semibold text-brand hover:underline">
              Все с фильтрами →
            </Link>
          </div>
          <p className="mt-1 text-[14px] text-muted">Строящиеся и сданные ЖК: застройщик, срок сдачи, цены, квартиры и ход стройки.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{inCity.map(card)}</div>
        </>
      )}
      {others.length > 0 && (
        <>
          <div className={`flex flex-wrap items-end justify-between gap-2 ${inCity.length ? "mt-8" : ""}`}>
            <h2 className="text-[20px] font-bold">
              🏗 {inCity.length ? "Новостройки в других городах Грузии" : "Новостройки Грузии"}
              <span className="font-normal text-muted"> · {others.length}</span>
            </h2>
            <Link href="/ru/novostroyki" className="text-[14px] font-semibold text-brand hover:underline">
              Все новостройки →
            </Link>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{others.slice(0, 12).map(card)}</div>
          {others.length > 12 && (
            <Link href="/ru/novostroyki" className="btn-ghost mt-3 h-11 w-full text-[14px]">
              Ещё {others.length - 12} ЖК →
            </Link>
          )}
        </>
      )}
    </section>
  ) : null;
  const qs = (patch: Partial<SP>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, ...patch }).filter(([, v]) => v) as [string, string][]);
    return `/${lang}/realty${p.toString() ? `?${p}` : ""}`;
  };
  const keep = { city: city === "batumi" ? undefined : city };
  const active = [sp.rooms, minPrice || maxPrice, sp.district, kind, minArea, minFloor, sp.new === "1", sp.reno === "1", amenity, sp.owner === "1"].filter(Boolean).length;
  const filterProps = {
    lang,
    active,
    action: `/${lang}/realty`,
    reset: qs({ ...EMPTY, ...keep, deal }),
    f: { city, deal, rooms: rooms === undefined ? undefined : String(rooms), min: minPrice, max: maxPrice, district: sp.district, kind, area: minArea, floor: minFloor, new: sp.new === "1", reno: sp.reno === "1", am: amenity, owner: sp.owner === "1", sort: sp.sort },
  };
  const deals = [{ k: undefined as string | undefined, l: t.all as string }, ...Object.entries(DEALS).map(([k, v]) => ({ k: k as string | undefined, l: v[lang] as string }))];
  const projectsHref = `/ru/novostroyki?city=${city}`;
  const tiles = [
    ...Object.entries(DEALS).map(([k, v]) => ({ label: v[lang], href: qs({ ...EMPTY, ...keep, deal: k }), art: `r:${k}` })),
    ...(lang === "ru" ? [{ label: "Новостройки", href: projectsHref, art: "r:projects" }] : []),
    ...(["house", "commercial", "land"] as const).map((k) => ({ label: KINDS[k][lang], href: qs({ ...EMPTY, ...keep, kind: k }), art: { house: "r:house", commercial: "r:shop", land: "r:land" }[k] })),
  ];
  const tiles0 = !deal && !active && page === 1 && !sp.sort;
  // в городе ещё нет ни одного объекта — фильтровать нечего: сразу «разместить» и новостройки
  const bare = tiles0 && !list.length;
  const empty = (
    <div className="rounded-2xl bg-cream px-5 py-10 text-center">
      <p className="text-[15px] text-muted">{bare ? EMPTY_CITY[lang] : t.empty}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <Link href={href(lang, `/request?category=realtor${city !== "batumi" ? `&city=${city}` : ""}`)} className="btn-primary h-11 px-5">
          {t.req}
        </Link>
        <Link href={href(lang, "/realty/add")} className="btn-ghost h-11 px-5">
          {ADD_T[lang].btn}
        </Link>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 pb-6 pt-1 sm:px-6 sm:pb-10">
      <SiteSearch city={city} noAll />
      <Crumbs lang={lang} items={deal ? [{ label: t.h1, href: qs({ ...EMPTY, ...keep }) }] : []} />
      <h1 className="mt-1 text-[24px] font-bold leading-tight [overflow-wrap:anywhere] sm:text-[32px]">
        {deal ? DEAL_H1[lang][deal as keyof typeof DEALS] : t.h1} {cityIn(city, lang)} {total > 0 && <span className="font-normal text-muted">{total}</span>}
      </h1>
      {tiles0 && <CatTiles lang={lang} items={tiles} />}

      {bare && (
        <div className="mt-6">
          <CityPick lang={lang} city={city} className="mb-2 h-9 text-[14.5px] md:hidden" />
          {empty}
        </div>
      )}
      {!bare && <div className={`${tiles0 ? "mt-6 lg:mt-9" : "mt-3 lg:mt-6"} lg:grid lg:grid-cols-[264px_minmax(0,1fr)] lg:gap-8`}>
        <aside className="hidden lg:block">
          <nav className="mb-7 text-[15px]" aria-label={t.h1}>
            <ul>
              {deals.map((d) => (
                <li key={d.k ?? ""}>
                  <Link href={qs({ deal: d.k, page: undefined })} aria-current={deal === d.k ? "page" : undefined} className={`block py-1 hover:text-brand ${deal === d.k ? "font-bold" : ""}`}>
                    {d.l}
                  </Link>
                </li>
              ))}
              {lang === "ru" && (
                <li>
                  <Link href={projectsHref} className="block py-1 hover:text-brand">
                    Новостройки
                  </Link>
                </li>
              )}
            </ul>
          </nav>
          <RealtyFilters {...filterProps} />
        </aside>
        <section className="min-w-0">
          <div className="flex items-center justify-between gap-3 lg:hidden">
            <CityPick lang={lang} city={city} className="h-9 text-[14.5px]" />
            <RealtyFiltersPhone {...filterProps} />
          </div>
          {!tiles0 && (
            <ul className="no-scrollbar -mx-4 mt-1.5 flex gap-1.5 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:hidden">
              {deals.map((d) => (
                <li key={d.k ?? ""} className="shrink-0">
                  <Link href={qs({ deal: d.k, page: undefined })} className={`inline-flex h-9 items-center whitespace-nowrap rounded-xl px-3.5 text-[14px] ${deal === d.k ? "bg-ink text-white" : "bg-[#f1efe8]"}`}>
                    {d.l}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <RealtyResults
            lang={lang}
            items={list.map((l) => listingTile(l, lang, l.master_id ? byId.get(l.master_id) : null, true))}
            sort={sp.sort === "cheap" || sp.sort === "expensive" ? sp.sort : ""}
            hrefs={{ "": qs({ sort: undefined, page: undefined }), cheap: qs({ sort: "cheap", page: undefined }), expensive: qs({ sort: "expensive", page: undefined }) }}
            empty={empty}
          >
            {lang === "ru" && <AlertButton city={city} defaultDeal={deal} label="Сообщать о новых" plain />}
          </RealtyResults>
          {page * 24 < total && (
            <div className="mt-8 text-center">
              <Link href={qs({ page: String(page + 1) })} className="btn-ghost h-11 px-6">
                {t.more}
              </Link>
            </div>
          )}
        </section>
      </div>}
      {projectsBlock}

      <p className="mt-12 max-w-[70ch] text-[15px] leading-relaxed text-muted">{ADD_T[lang].lead}</p>
      <section className="mt-5 rounded-2xl bg-brand-soft p-5 sm:flex sm:items-center sm:justify-between sm:gap-6">
        <div>
          <p className="font-semibold text-brand-dark">{ADD_T[lang].title}</p>
          <p className="mt-1 text-[14px] text-[#3d5a4c]">{ADD_T[lang].text}</p>
        </div>
        <div className="mt-3 flex shrink-0 flex-wrap gap-2 sm:mt-0">
          <Link href={href(lang, "/realty/add")} className="btn-primary h-11 px-5">
            {ADD_T[lang].btn}
          </Link>
          <Link href={href(lang, "/realty/agents")} className="btn-ghost h-11 px-4 text-[14px]">
            {t.realtorBtn}
          </Link>
        </div>
      </section>
    </div>
  );
}

const ADD_T = {
  ru: { lead: "Аренда квартир помесячно и посуточно, продажа, сдача под залог — от собственников, агентов, агентств и застройщиков. Видно, кто разместил объявление; объявления проверяет администратор.", title: "Продаёте или сдаёте недвижимость?", text: "Разместить объект может любой — собственник, агент, агентство или застройщик. Бесплатно, проверка администратором — обычно в течение дня. Риелторы могут подключить свой Telegram-канал.", btn: "+ Разместить объект" },
  en: { lead: "Long-term and daily rentals, sales and pledge rentals — from owners, agents, agencies and developers. You see who posted each listing; listings are reviewed by the administrator.", title: "Selling or renting out property?", text: "Anyone can post — owner, agent, agency or developer. Free; reviewed by the administrator, usually within a day. Agents can connect their Telegram channel.", btn: "+ Post a property" },
  ka: { lead: "ბინები ქირით, დღიურად, გასაყიდად და გირავდება — მესაკუთრეებისგან, აგენტებისგან, სააგენტოებისა და დეველოპერებისგან.", title: "ყიდით ან აქირავებთ?", text: "ობიექტის განთავსება ყველას შეუძლია — მესაკუთრეს, აგენტს, სააგენტოს, დეველოპერს. უფასოდ.", btn: "+ ობიექტის განთავსება" },
} as const;
