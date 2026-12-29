import { redirect } from "next/navigation";
import { slimMaster } from "@/lib/catalog-slim";
import { LatestOrders } from "@/components/LatestOrders";
import { HomeJournal } from "@/components/HomeJournal";
import type { Metadata } from "next";
import { seoCategoryIds } from "@/lib/seo-categories";
import { SetupNotice } from "@/components/SetupNotice";
import { publicCatalog } from "@/lib/public-catalog";
import { getDict } from "@/lib/i18n";
import { langOf, pageMeta, type LangParams } from "@/lib/i18n/page";
import { SITE_NAME } from "@/lib/site";
import type { PublicMaster } from "@/lib/types";
import { cityIn, cityLabel, inScope, scopeOf } from "@/lib/cities";
import { CitySeo } from "@/components/CitySeo";
import { HomeTop } from "@/components/HomeTop";
import { HomeFeed, type FeedItem } from "@/components/HomeFeed";
import { CityPick } from "@/components/CityPick";
import { SiteSearch } from "@/components/SiteSearch";
import { listingTile } from "@/components/ListingCard";
import { CATEGORIES } from "@/lib/categories";
import { serviceHref, siteCats } from "@/lib/site-cats";
import { BOARD_OPEN, publicItem } from "@/lib/board";
import { listBoard } from "@/lib/board-db";
import { listListings } from "@/lib/realty-db";
import { HomeCity } from "@/components/HomeCity";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params, searchParams }: LangParams & { searchParams: Promise<{ city?: string }> }): Promise<Metadata> {
  const lang = await langOf(params);
  const t = getDict(lang).meta;
  const sp0 = await searchParams;
  const city = scopeOf(sp0.city);
  if (city === "batumi") return pageMeta(lang, "/?city=batumi", t.title(SITE_NAME), t.description);
  // Отдельный заголовок и описание для каждого города — чтобы поиск показывал страницу по запросу «мастер в Тбилиси»
  const l = cityLabel(city, lang);
  const META = {
    ru: [`Специалисты ${cityIn(city, "ru")}: мастера, репетиторы, врачи — ${SITE_NAME}`, `Каталог частных специалистов ${cityIn(city, "ru")}: ремонт, уборка, красота, репетиторы, врачи. Цены, фото работ и отзывы. Пишите напрямую или оставьте заявку.`],
    en: [`Specialists ${cityIn(city, "en")}: repairs, tutors, doctors — ${SITE_NAME}`, `Catalog of independent specialists ${cityIn(city, "en")}: repairs, cleaning, beauty, tutors, doctors. Prices, photos and reviews.`],
    ka: [`სპეციალისტები — ${l} | ${SITE_NAME}`, `კერძო სპეციალისტების კატალოგი ${cityIn(city, "ka")}: ფასები, ნამუშევრები, შეფასებები.`],
  } as const;
  return pageMeta(lang, city === "all" ? "/" : `/?city=${city}`, META[lang][0], META[lang][1]);
}

/** Лента главной: сколько чего отдаём в страницу. */
const FEED = { masters: 36, ads: 16, realty: 8 };

const T = {
  ru: { h1: "Услуги и объявления", services: (n: number) => `Все специалисты: ${n}`, board: "Все объявления", realty: "Недвижимость" },
  en: { h1: "Services and classifieds", services: (n: number) => `All specialists: ${n}`, board: "All ads", realty: "Property" },
  ka: { h1: "მომსახურება და განცხადებები", services: (n: number) => `ყველა სპეციალისტი: ${n}`, board: "ყველა განცხადება", realty: "უძრავი ქონება" },
} as const;

/** Специалисты и объявления вперемешку: объявлений мало — расставляем их ровно по ленте, а не кучей. */
function mix(masters: FeedItem[], ads: FeedItem[]): FeedItem[] {
  if (!ads.length) return masters;
  const step = Math.max(2, Math.min(4, Math.floor(masters.length / ads.length) + 1));
  const out: FeedItem[] = [];
  let a = 0;
  masters.forEach((m, k) => {
    out.push(m);
    if ((k + 2) % step === 0 && a < ads.length) out.push(ads[a++]);
  });
  return [...out, ...ads.slice(a)];
}

export default async function Home({ params, searchParams }: LangParams & { searchParams: Promise<{ city?: string; cat?: string; q?: string; bonus?: string }> }) {
  const lang = await langOf(params);
  const sp = await searchParams;
  const city = scopeOf(sp.city);
  // Старые ссылки из постов, баннеров и чатов: ?cat=… → страница направления, ?q=… → поиск, ?bonus=1 → все услуги с фильтром
  if (CATEGORIES.some((c) => c.id === sp.cat && c.id !== "other")) redirect(serviceHref(lang, sp.cat!, city));
  if (sp.q?.trim?.()) redirect(`/${lang}/search?${new URLSearchParams({ q: sp.q.trim().slice(0, 80), ...(city !== "all" ? { city } : {}) })}`);
  if (sp.bonus === "1") redirect(`/${lang}/services?${city !== "batumi" ? `city=${city}&` : ""}bonus=1`);
  let masters: PublicMaster[] = [];
  let broken = false;
  try {
    // база иногда отвечает с задержкой — пробуем ещё раз, прежде чем показывать «временно недоступен»
    masters = await publicCatalog(lang).catch(async () => {
      await new Promise((r) => setTimeout(r, 400));
      return publicCatalog(lang);
    });
  } catch (e) {
    // Любая ошибка базы — показываем аккуратное сообщение, а не белый экран.
    console.error("Ошибка базы. Проверьте /api/health", e);
    broken = true;
  }
  // Сбой базы не должен попасть в кеш CDN (иначе «временно недоступен» висит у всех до 5 минут и дольше):
  // ответ с ошибкой CDN не сохраняет и продолжает отдавать прошлую рабочую копию
  if (broken && process.env.VERCEL_ENV === "production") throw new Error("catalog unavailable");

  const here = masters.filter((m) => !m.demo && inScope(m.city, city));
  // Все анкеты в страницу не кладём: случайная подборка меняется при каждом обновлении кеша (раз в несколько минут), с бонусом — чаще сверху
  const pool = here
    .map((m, i) => ({ m, k: Number(!!m.bonus) * 60 - (i / (here.length || 1)) * 40 + Math.random() * 120 }))
    .sort((a, b) => b.k - a.k)
    .slice(0, FEED.masters)
    .map((x): FeedItem => ({ k: "m", m: slimMaster(x.m) }));
  const c = city === "all" ? undefined : city;
  const byId = new Map(masters.map((m) => [m.id, m]));
  const [ads, realty] = await Promise.all([
    BOARD_OPEN ? listBoard({ city: c }, FEED.ads).then((r) => r.items).catch(() => []) : [],
    listListings({ city: c }).then((r) => r.items).catch(() => []),
  ]);
  const offers: FeedItem[] = [];
  const homes = realty.filter((l) => !l.master_id || byId.has(l.master_id)).slice(0, FEED.realty);
  for (let i = 0; i < Math.max(ads.length, homes.length); i++) {
    if (ads[i]) offers.push({ k: "b", i: publicItem(ads[i]) });
    if (homes[i]) offers.push({ k: "r", r: listingTile(homes[i], lang, homes[i].master_id ? byId.get(homes[i].master_id!) : null) });
  }
  const t = T[lang];
  const cats = siteCats(lang, city);
  const cat = (id: string) => cats.find((x) => x.id === id)!;
  return (
    <>
      <div className="mx-auto max-w-6xl px-4 pt-1 sm:px-6 md:pt-4">
        <SiteSearch city={city} />
        <HomeTop lang={lang} items={cats.map((x) => ({ label: x.label, href: x.href, art: x.id }))} />
      </div>
      {broken ? (
        <SetupNotice lang={lang} />
      ) : (
        <section id="masters" className="mx-auto mt-6 max-w-6xl scroll-mt-20 px-4 sm:px-6 md:mt-8">
          <h1 className="text-[21px] font-bold leading-tight sm:text-[24px]">
            {t.h1} <span className="hidden md:inline">{cityIn(city, lang)}</span>
          </h1>
          <CityPick lang={lang} city={city} className="mt-0.5 h-8 text-[14.5px] text-muted md:hidden" />
          <HomeFeed
            items={mix(pool, offers)}
            lang={lang}
            requestHref={`/${lang}/request${c ? `?city=${c}` : ""}`}
            links={[
              { href: cat("services").href, label: t.services(here.length) },
              { href: `/${lang}/board${c ? `?city=${c}` : ""}`, label: t.board },
              { href: cat("realty").href, label: t.realty },
            ]}
          />
        </section>
      )}
      {!broken && <LatestOrders lang={lang} />}
      <HomeCity lang={lang} />
      <HomeJournal lang={lang} />
      {!broken && <CitySeo lang={lang} city={city} masters={masters} cats={seoCategoryIds()} />}
    </>
  );
}
