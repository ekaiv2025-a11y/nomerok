import Link from "next/link";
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
import { HomeMasters } from "@/components/HomeMasters";
import { RequestBand } from "@/components/RequestBand";
import { CATEGORIES, categoryPlural } from "@/lib/categories";
import { serviceHref } from "@/lib/site-cats";
import { BOARD_OPEN } from "@/lib/board";
import { boardCounts } from "@/lib/board-db";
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

/** Сколько анкет отдаём в страницу: из них браузер случайно показывает двенадцать. */
const POOL = 36;

const LIST_T = {
  ru: { h: (c: string) => `Специалисты ${c}`, all: (n: number) => `Все специалисты: ${n}` },
  en: { h: (c: string) => `Specialists ${c}`, all: (n: number) => `All specialists: ${n}` },
  ka: { h: (c: string) => `სპეციალისტები ${c}`, all: (n: number) => `ყველა სპეციალისტი: ${n}` },
} as const;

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
  const catCount = new Map<string, number>();
  for (const m of here) for (const c of new Set([m.category, ...(m.extra_categories ?? [])])) if (c !== "other" && CATEGORIES.some((x) => x.id === c)) catCount.set(c, (catCount.get(c) ?? 0) + 1);
  const top = [...catCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id]) => ({ id, label: categoryPlural(id, lang) }));
  // Все анкеты в страницу не кладём: случайная подборка меняется при каждом обновлении кеша (раз в несколько минут)
  const pool = here
    .map((m, i) => ({ m, k: Number(!!m.bonus) * 1000 - (i / (here.length || 1)) * 40 + Math.random() * 120 }))
    .sort((a, b) => b.k - a.k)
    .slice(0, POOL)
    .map((x) => slimMaster(x.m));
  const boardN = BOARD_OPEN ? await boardCounts(city === "all" ? undefined : city).catch(() => ({}) as Record<string, number>) : {};
  const servicesHref = serviceHref(lang, null, city);
  const t = LIST_T[lang];
  return (
    <>
      <HomeTop lang={lang} city={city} count={here.length} top={top} counts={boardN} />
      <HomeBoard lang={lang} city={city} />
      {broken ? (
        <SetupNotice lang={lang} />
      ) : (
        <section id="masters" className="mx-auto mt-10 max-w-6xl scroll-mt-20 px-4 sm:px-6">
          <div className="flex items-end justify-between gap-x-3 flex-wrap">
            <h2 className="text-[22px] font-bold sm:text-[26px]">{t.h(cityIn(city, lang))}</h2>
            <Link href={servicesHref} className="shrink-0 pb-1 text-[14px] font-semibold text-brand hover:underline">
              {t.all(here.length)}
            </Link>
          </div>
          <HomeMasters pool={pool} lang={lang} href={servicesHref} all={t.all(here.length)} />
          <RequestBand lang={lang} href={`/${lang}/request${city === "all" ? "" : `?city=${city}`}`} className="mt-8" />
        </section>
      )}
      {!broken && <LatestOrders lang={lang} />}
      <HomeCity lang={lang} />
      <HomeJournal lang={lang} />
      {!broken && <CitySeo lang={lang} city={city} masters={masters} cats={seoCategoryIds()} />}
    </>
  );
}
