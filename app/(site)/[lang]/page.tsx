import { countByCity, slimMaster } from "@/lib/catalog-slim";
import { LatestOrders } from "@/components/LatestOrders";
import { HomeJournal } from "@/components/HomeJournal";
import { BonusStrip } from "@/components/BonusStrip";
import type { Metadata } from "next";
import { Catalog } from "@/components/Catalog";
import { seoCategoryIds } from "@/lib/seo-categories";
import { SetupNotice } from "@/components/SetupNotice";
import { publicCatalog } from "@/lib/public-catalog";
import { getDict } from "@/lib/i18n";
import { langOf, pageMeta, type LangParams } from "@/lib/i18n/page";
import { SITE_NAME } from "@/lib/site";
import type { PublicMaster } from "@/lib/types";
import { cityIn, cityLabel, inScope, scopeOf } from "@/lib/cities";
import { CitySeo } from "@/components/CitySeo";
import { HomeHero, type HeroCat, type HeroCity } from "@/components/HomeHero";
import { ALL_GEORGIA, CITIES } from "@/lib/cities";
import { categoryPlural } from "@/lib/categories";
import { BOARD_CATS, BOARD_OPEN } from "@/lib/board";
import { boardCounts } from "@/lib/board-db";
import { BT } from "@/lib/board-text";
import { HomeBoard } from "@/components/HomeBoard";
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

export default async function Home({ params, searchParams }: LangParams & { searchParams: Promise<{ city?: string }> }) {
  const lang = await langOf(params);
  const sp = await searchParams;
  const city = scopeOf(sp.city);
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

  // В страницу отдаём только выбранный город и только поля карточки; остальное догрузится при поиске
  const cards = masters.filter((m) => inScope(m.city, city)).map(slimMaster);
  const cityCounts = countByCity(masters);
  const count = masters.filter((m) => !m.demo && inScope(m.city, city)).length;
  // Шапка: город прямо в заголовке, плитки самых больших направлений
  const live = masters.filter((m) => !m.demo);
  const heroCities: HeroCity[] = [
    ...CITIES.map((c) => ({ id: c.id, label: c.label[lang], inName: c.in[lang], count: live.filter((m) => (m.city ?? "batumi") === c.id).length })).filter((c) => c.count > 0 || c.id === "batumi"),
    { id: "all", label: ALL_GEORGIA.label[lang], inName: ALL_GEORGIA.in[lang], count: live.length },
  ];
  const inCity = live.filter((m) => inScope(m.city, city));
  const catCount = new Map<string, number>();
  for (const m of inCity) for (const c of new Set([m.category, ...(m.extra_categories ?? [])])) if (c && c !== "other") catCount.set(c, (catCount.get(c) ?? 0) + 1);
  const heroCats: HeroCat[] = [...catCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 7).map(([id, n]) => ({ id, label: categoryPlural(id, lang), count: n }));
  const boardN = BOARD_OPEN ? await boardCounts(city === "all" ? undefined : city).catch(() => ({}) as Record<string, number>) : {};
  const boardTotal = BOARD_CATS.reduce((n, c) => n + (boardN[c.id] ?? 0), 0);
  const cq = city === "all" ? "" : `?city=${city}`;
  // «Недвижимость» — готовый раздел сайта, на главной она живёт среди рубрик объявлений
  const board = BOARD_OPEN
    ? {
        cats: [{ href: `/${lang}/realty${cq}`, label: BT[lang].realty, icon: "building", count: 0 }, ...BOARD_CATS.filter((c) => c.id !== "business").map((c) => ({ href: `/${lang}/board/${c.id}${cq}`, label: c.label[lang], icon: c.icon, count: boardN[c.id] ?? 0 }))].slice(0, 8),
        // число показываем, когда есть что показать
        total: boardTotal >= 4 ? ADS_T[lang](boardTotal) : null,
      }
    : null;
  return (
    <>
      <HomeHero lang={lang} city={city} cities={heroCities} specCount={COUNT_T[lang](count)} cats={broken ? [] : heroCats} board={board} />
      <HomeBoard lang={lang} city={city} />
      {broken ? (
        <SetupNotice lang={lang} />
      ) : (
        <div className="mt-10">
          <BonusStrip lang={lang} masters={masters} city={city} />
          <Catalog key={city} masters={cards} cityCounts={cityCounts} lang={lang} city={city} catPages={seoCategoryIds()} hero />
        </div>
      )}
      {!broken && <LatestOrders lang={lang} />}
      <HomeCity lang={lang} />
      <HomeJournal lang={lang} />
      {!broken && <CitySeo lang={lang} city={city} masters={masters} cats={seoCategoryIds()} />}
    </>
  );
}

const ADS_T = {
  ru: (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? "объявление" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "объявления" : "объявлений"}`,
  en: (n: number) => `${n} ads`,
  ka: (n: number) => `${n} განცხადება`,
} as const;

const COUNT_T = {
  ru: (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? "анкета" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "анкеты" : "анкет"}`,
  en: (n: number) => `${n} profiles`,
  ka: (n: number) => `${n} ანკეტა`,
} as const;
