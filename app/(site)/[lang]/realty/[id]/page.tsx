import type { Metadata } from "next";
import { projectBySlug } from "@/lib/projects";
import { ListingPhone } from "@/components/ListingPhone";
import { otherOfPoster, priceScale } from "@/lib/realty-db";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, href, type Locale } from "@/lib/i18n";
import { pageMeta } from "@/lib/i18n/page";
import { countListing, getListing } from "@/lib/realty-db";
import { AMENITIES, BUILDINGS, CONDITIONS, CUR_SIGN, DEALS, HEATINGS, KINDS, PARKINGS, autoTitle, floorLabel, priceLabel, pricePerM2, roomsLabel, POSTER_KINDS } from "@/lib/realty";
import { after } from "next/server";
import { getPublishedMasterBySlug, adminGetMaster } from "@/lib/db";
import { cityLabel } from "@/lib/cities";
import { categoryLabel } from "@/lib/categories";
import { BoardGallery } from "@/components/board/BoardGallery";
import { Crumbs } from "@/components/Crumbs";
import { ShareButton } from "@/components/ShareButton";
import { Map } from "@/components/map/Map";

export const dynamic = "force-dynamic";

const T = {
  ru: { back: "← Недвижимость", deal: "Сделка", type: "Тип", rooms: "Спальни", area: "Площадь", floor: "Этаж", district: "Район", city: "Город", desc: "Описание", realtor: "Риелтор", contact: "Связаться с риелтором", tg: "Пост в Telegram", archived: "Объявление в архиве — возможно, уже неактуально.", share: "Поделиться", copied: "Ссылка скопирована", report: "Пожаловаться на объявление", reportWhy: "Что не так?", reasons: { gone: "Уже сдано / продано", wrong: "Неверная цена или данные", fake: "Похоже на обман", other: "Другое" }, send: "Отправить", thanks: "Спасибо! Мы проверим объявление.", added: "Опубликовано", roomsTotal: "Комнат всего", baths: "Санузлы", building: "Дом", condition: "Состояние", heating: "Отопление", parking: "Парковка", perM2: "Цена за м²", deposit: "Депозит", minTerm: "Срок от", months: "мес.", amen: "Удобства", video: "▶ Смотреть видео", views: (n: number) => `👁 ${n} просмотров`, note: "Совет: смотрите квартиру лично и не переводите предоплату, пока не увидели объект и договор." },
  en: { back: "← Real estate", deal: "Deal", type: "Type", rooms: "Bedrooms", area: "Area", floor: "Floor", district: "District", city: "City", desc: "Description", realtor: "Agent", contact: "Contact the agent", tg: "Telegram post", archived: "This listing is archived and may be outdated.", share: "Share", copied: "Link copied", report: "Report listing", reportWhy: "What's wrong?", reasons: { gone: "Already rented / sold", wrong: "Wrong price or details", fake: "Looks like a scam", other: "Other" }, send: "Send", thanks: "Thanks! We'll check it.", added: "Posted", roomsTotal: "Total rooms", baths: "Bathrooms", building: "Building", condition: "Condition", heating: "Heating", parking: "Parking", perM2: "Price per m²", deposit: "Deposit", minTerm: "Minimum term", months: "mo.", amen: "Amenities", video: "▶ Watch video", views: (n: number) => `👁 ${n} views`, note: "Tip: view the property in person and don't send a prepayment before you've seen it and the contract." },
  ka: { back: "← უძრავი ქონება", deal: "გარიგება", type: "ტიპი", rooms: "საძინებელი", area: "ფართი", floor: "სართული", district: "რაიონი", city: "ქალაქი", desc: "აღწერა", realtor: "რიელტორი", contact: "რიელტორთან დაკავშირება", tg: "პოსტი Telegram-ში", archived: "განცხადება არქივშია — შესაძლოა აღარ იყოს აქტუალური.", share: "გაზიარება", copied: "ბმული დაკოპირდა", report: "განცხადების გასაჩივრება", reportWhy: "რა არის არასწორი?", reasons: { gone: "უკვე გაქირავდა / გაიყიდა", wrong: "არასწორი ფასი ან მონაცემები", fake: "თაღლითობას ჰგავს", other: "სხვა" }, send: "გაგზავნა", thanks: "მადლობა! შევამოწმებთ.", added: "გამოქვეყნდა", roomsTotal: "ოთახები სულ", baths: "სველი წერტილები", building: "შენობა", condition: "მდგომარეობა", heating: "გათბობა", parking: "პარკინგი", perM2: "ფასი მ²-ზე", deposit: "დეპოზიტი", minTerm: "ვადა", months: "თვ.", amen: "კომფორტი", video: "▶ ვიდეოს ნახვა", views: (n: number) => `👁 ${n} ნახვა`, note: "რჩევა: ნახეთ ბინა პირადად და წინასწარ თანხას ნუ გადაიხდით, სანამ ობიექტს და ხელშეკრულებას არ ნახავთ." },
} as const;

type Props = { params: Promise<{ lang: string; id: string }>; searchParams: Promise<{ reported?: string }> };

async function load(id: string) {
  const l = await getListing(id);
  if (!l || (l.status !== "published" && l.status !== "archived")) return null;
  // Объявление собственника / агента без анкеты — контакты в самом объявлении
  if (!l.master_id) return { l, m: null };
  const m = await adminGetMaster(l.master_id);
  if (!m || m.status !== "published" || m.archived_at) return null;
  return { l, m };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, id } = await params;
  if (!isLocale(lang)) return {};
  const d = await load(id);
  if (!d) return { robots: { index: false } };
  const title = `${d.l.title || autoTitle(d.l, lang)} — ${priceLabel(d.l, lang)}`;
  const base = pageMeta(lang, `/realty/${id}`, title, (d.l.description ?? "").slice(0, 160));
  return { ...base, ...(d.l.status !== "published" ? { robots: { index: false } } : {}), openGraph: { ...base.openGraph, images: d.l.photos[0] && d.l.photos[0].startsWith("http") ? [d.l.photos[0]] : undefined } };
}

export default async function ListingPage({ params, searchParams }: Props) {
  const { lang: lg, id } = await params;
  if (!isLocale(lg)) notFound();
  const lang = lg as Locale;
  const d = await load(id);
  if (!d) notFound();
  const { l, m } = d;
  const t = T[lang];
  const pub = m ? await getPublishedMasterBySlug(m.slug) : null;
  const [scale, more] = await Promise.all([priceScale(l).catch(() => null), otherOfPoster(l).catch(() => 0)]);
  const fl = floorLabel(l, lang);
  const perM2 = pricePerM2(l);
  const cur = CUR_SIGN[l.currency];
  const rows = (
    [
      [t.deal, DEALS[l.deal][lang]],
      [t.type, KINDS[l.kind][lang]],
      [t.rooms, l.rooms != null ? roomsLabel(l.rooms, lang) : null],
      [t.roomsTotal, l.rooms_total ? String(l.rooms_total) : null],
      [t.area, l.area ? `${l.area} м²` : null],
      [t.floor, fl],
      [t.baths, l.bathrooms != null ? String(l.bathrooms) : null],
      [t.building, l.building ? BUILDINGS[l.building]?.[lang] : null],
      [t.condition, l.condition ? CONDITIONS[l.condition]?.[lang] : null],
      [t.heating, l.heating ? HEATINGS[l.heating]?.[lang] : null],
      [t.parking, l.parking ? PARKINGS[l.parking]?.[lang] : null],
      [t.perM2, perM2],
      [t.deposit, l.deposit ? `${new Intl.NumberFormat("ru-RU").format(l.deposit)} ${cur}` : null],
      [t.minTerm, l.min_months ? `${l.min_months} ${t.months}` : null],
      [t.district, l.district],
      [t.city, cityLabel(l.city, lang)],
    ] as [string, string | null | undefined][]
  ).filter((r): r is [string, string] => !!r[1]);
  const amen = (l.amenities ?? []).filter((a) => a in AMENITIES);
  // просмотр (не считаем, если смотрит сам риелтор из кабинета — он видит статистику там)
  if (l.status === "published") after(() => countListing(l.id, "views").catch(() => null));
  const reported = (await searchParams).reported;
  const title = l.title || autoTitle(l, lang);
  const inCity = l.city === "batumi" ? "" : `?city=${l.city}`;
  const price = (
    <p className="flex flex-wrap items-baseline gap-x-2 text-[28px] font-bold leading-tight">
      {priceLabel(l, lang)}
      {perM2 && <span className="text-[15px] font-normal text-muted">{perM2}</span>}
    </p>
  );
  const aside = (
    <>
      <div className="mb-4 hidden lg:block">{price}</div>
      <div id="contact" className="flex scroll-mt-20 flex-col gap-3">
        {pub && (
          <Link href={href(lang, `/master/${pub.slug}`)} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3 hover:border-brand">
            {pub.photo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={pub.photo_url.split("#")[0]} alt="" className="h-14 w-14 rounded-full object-cover" />
            ) : (
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-[20px] font-bold text-brand">{pub.name.slice(0, 1)}</span>
            )}
            <span className="min-w-0">
              <span className="block font-semibold">{pub.name}</span>
              <span className="block text-[13px] text-muted">{categoryLabel(pub.category, lang)}</span>
            </span>
          </Link>
        )}
        {!m && (
          <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-[22px]">{l.poster_kind === "developer" ? "🏗" : l.poster_kind === "agency" ? "🏢" : l.poster_kind === "agent" ? "🤝" : "🔑"}</span>
            <span className="min-w-0">
              <span className="block font-semibold">{l.contact_name || POSTER_KINDS[l.poster_kind ?? "owner"][lang]}</span>
              {l.contact_name && <span className="block text-[13px] text-muted">{POSTER_KINDS[l.poster_kind ?? "owner"][lang]}</span>}
            </span>
          </div>
        )}
        <div className="order-first space-y-2">
          {m ? (
            <a href={`/api/realty/contact?id=${l.id}&lang=${lang}`} className="btn-primary h-12 w-full px-5">
              {t.contact}
            </a>
          ) : (
            <ListingPhone id={l.id} label={POSTER_T[lang].show} />
          )}
          <div className="flex flex-wrap gap-2">
            {l.tg_link && (
              <a href={l.tg_link} target="_blank" rel="noopener noreferrer" className="btn-ghost h-10 px-4 text-[14px]">
                {t.tg}
              </a>
            )}
            <ShareButton title={l.title} label={t.share} done={t.copied} className="btn-ghost h-11 px-4 text-[14px]" />
          </div>
        </div>
        <div className="space-y-2">
          {more > 0 && <p className="text-[13px] text-muted">{SCALE_T[lang].more(more)}</p>}
          <p className="text-[12px] text-muted">
            ID: {l.id.slice(0, 8).toUpperCase()} · {t.added}: {new Date(l.created_at).toLocaleDateString(lang === "ka" ? "ka-GE" : lang === "en" ? "en-GB" : "ru-RU")}
            {(l.views ?? 0) >= 10 ? ` · ${t.views(l.views!)}` : ""}
          </p>
          <p className="text-[12px] text-muted">{t.note}</p>
        </div>
      </div>
    </>
  );
  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 pt-1 sm:px-6">
      <Crumbs lang={lang} items={[{ label: t.back.replace("← ", ""), href: href(lang, `/realty${inCity}`) }, { label: DEALS[l.deal][lang], href: href(lang, `/realty?deal=${l.deal}${inCity.replace("?", "&")}`) }]} />
      {l.status === "archived" && <p className="mt-3 rounded-xl bg-[#fdf6e6] p-3 text-[14px]">{t.archived}</p>}
      {/* Телефон: фото → заголовок и цена → связь → подробности. Компьютер: цена и связь справа */}
      <div className="mt-2 grid grid-cols-1 gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr]">
        <div className="flex min-w-0 flex-col">
          {l.photos.length > 0 && (
            <div className="order-1 lg:order-2 lg:mt-5">
              <BoardGallery photos={l.photos} title={title} />
            </div>
          )}
          <div className={`order-2 lg:order-1 ${l.photos.length ? "mt-4 lg:mt-0" : ""}`}>
            <h1 className="text-[24px] font-bold leading-tight [overflow-wrap:anywhere] sm:text-[32px]">{title}</h1>
            <div className="mt-2 lg:hidden">{price}</div>
          </div>
        </div>
        <aside className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="lg:sticky lg:top-20">{aside}</div>
        </aside>
        <div className="min-w-0 lg:col-start-1">
          <h2 className="text-[19px] font-bold">{PARAMS_T[lang]}</h2>
          <dl className="mt-2 grid gap-x-8 sm:grid-cols-2">
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-line py-2 text-[15px]">
                <dt className="text-muted">{k}</dt>
                <dd className="text-right font-medium [overflow-wrap:anywhere]">{v}</dd>
              </div>
            ))}
          </dl>

          {amen.length > 0 && (
            <section className="mt-6">
              <h2 className="text-[19px] font-bold">{t.amen}</h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {amen.map((a) => (
                  <span key={a} className="rounded-full bg-brand-soft px-3 py-1.5 text-[14px] text-brand-dark">
                    {AMENITIES[a].e} {AMENITIES[a][lang]}
                  </span>
                ))}
              </div>
            </section>
          )}

          {l.video && (
            <a href={l.video} target="_blank" rel="noopener noreferrer nofollow" className="btn-ghost mt-5 h-11 px-5">
              {t.video}
            </a>
          )}

          {scale && (
            <section className="mt-6 rounded-2xl border border-line bg-white p-4">
              <p className="text-[14px] font-semibold">{SCALE_T[lang].title}</p>
              <div className="mt-2 grid grid-cols-5 gap-1">
                {SCALE_T[lang].levels.map((x, i) => (
                  <div key={x} className={`rounded-lg px-1 py-1.5 text-center text-[11px] font-semibold leading-tight ${i === scale.level ? ["bg-brand text-white", "bg-[#3d9b6e] text-white", "bg-accent text-ink", "bg-[#e88a4a] text-white", "bg-[#c4452b] text-white"][i] : "bg-cream text-muted"}`}>
                    {x}
                  </div>
                ))}
              </div>
              <p className="mt-2 text-[12px] text-muted">{SCALE_T[lang].note(scale.n)}</p>
            </section>
          )}

          {l.project_slug && projectBySlug(l.project_slug) && (
            <Link href={`/ru/novostroyki/${l.project_slug}`} className="mt-5 flex items-center gap-2 rounded-2xl border border-line bg-white p-3 text-[15px] font-semibold hover:border-brand">
              🏗 ЖК {projectBySlug(l.project_slug)!.name} — о комплексе, сроки и ход стройки →
            </Link>
          )}

          {l.description && (
            <section className="mt-6">
              <h2 className="text-[19px] font-bold">{t.desc}</h2>
              <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-[#3a3935]">{l.description}</p>
            </section>
          )}

          {l.lat != null && l.lng != null && (
            <div className="mt-6">
              <Map height={260} points={[{ lat: l.lat, lng: l.lng, title: l.title }]} />
            </div>
          )}

          <details className="mt-8 rounded-2xl border border-line p-4">
            <summary className="cursor-pointer text-[14px] font-semibold text-muted">{reported ? t.thanks : t.report}</summary>
            {!reported && (
              <form action="/api/realty/report" method="post" className="mt-3 space-y-2">
                <input type="hidden" name="id" value={l.id} />
                <input type="hidden" name="lang" value={lang} />
                <p className="text-[14px]">{t.reportWhy}</p>
                {Object.entries(t.reasons).map(([k, v]) => (
                  <label key={k} className="flex items-center gap-2 text-[14px]">
                    <input type="radio" name="reason" value={k} required /> {v}
                  </label>
                ))}
                <button className="btn-ghost h-10 px-4 text-[14px]">{t.send}</button>
              </form>
            )}
          </details>
        </div>
      </div>
    </div>
  );
}

const PARAMS_T = { ru: "Об объекте", en: "Details", ka: "ობიექტის შესახებ" } as const;

const POSTER_T = {
  ru: { who: "Кто разместил", show: "Показать телефон" },
  en: { who: "Posted by", show: "Show phone" },
  ka: { who: "ვინ განათავსა", show: "ტელეფონის ნახვა" },
} as const;

const SCALE_T = {
  ru: { title: "Цена по сравнению с похожими", levels: ["Ниже рынка", "Хорошая", "Средняя", "Выше средней", "Высокая"], note: (n: number) => `Сравнили с ${n} похожими объявлениями на NomerOk (тот же город, сделка и тип; для продажи — цена за м²).`, more: (n: number) => `У этого автора ещё ${n} объявл. на NomerOk.` },
  en: { title: "Price vs similar listings", levels: ["Below market", "Good", "Average", "Above average", "High"], note: (n: number) => `Compared with ${n} similar NomerOk listings (same city, deal and type; per m² for sales).`, more: (n: number) => `This poster has ${n} more listing(s).` },
  ka: { title: "ფასი მსგავსებთან შედარებით", levels: ["ბაზარზე დაბალი", "კარგი", "საშუალო", "საშუალოზე მაღალი", "მაღალი"], note: (n: number) => `შევადარეთ ${n} მსგავს განცხადებას.`, more: (n: number) => `ამ ავტორს კიდევ ${n} განცხადება აქვს.` },
} as const;
