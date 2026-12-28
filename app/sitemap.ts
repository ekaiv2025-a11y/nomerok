import { indexableProfile } from "@/lib/seo-quality";
import { CITIES } from "@/lib/cities";
import { SUBCATS, subcatsOf } from "@/lib/subcats";
import { upcomingEvents } from "@/lib/events-db";
import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { listPublishedMasters } from "@/lib/db";
import { indexArticle, MIN_DISTRICT, MIN_SUBCAT } from "@/lib/index-policy";
import { LOCALES } from "@/lib/i18n/config";
import { seoCategoryIds } from "@/lib/seo-categories";
import { DISTRICTS, servesDistrict } from "@/lib/districts";
import { journalArticles } from "@/lib/journal";
import { indexablePlaces, placeCounts } from "@/lib/places-db";
import { indexableListings } from "@/lib/realty-db";
import { BOARD_CATS } from "@/lib/board";
import { boardCounts, boardIndexable } from "@/lib/board-db";
import { GEO } from "@/lib/geo";
import { PROJECTS } from "@/lib/projects";
import { allProjects } from "@/lib/projects-all";
import { DEVELOPERS } from "@/lib/developers";

export const dynamic = "force-dynamic";

const PAGES: { path: string; priority: number }[] = [
  { path: "", priority: 1 },
  { path: "/services", priority: 0.9 },
  { path: "/request", priority: 0.8 },
  { path: "/realty", priority: 0.7 },
  { path: "/join", priority: 0.6 },
  { path: "/phones", priority: 0.6 },
  { path: "/napominaniya", priority: 0.4 },
  { path: "/bot-v-chat", priority: 0.4 },
  { path: "/how", priority: 0.4 },
  { path: "/contacts", priority: 0.4 },
  { path: "/rules", priority: 0.2 },
  { path: "/about", priority: 0.4 },
  { path: "/privacy", priority: 0.2 },
];

/** Только русская версия (подразделы, районы, места — там остальные языки переведены автоматически и закрыты от поиска). */
const ruOnly = (path: string, priority: number, lastModified?: string): MetadataRoute.Sitemap => [{ url: `${SITE_URL}/ru${path}`, priority, lastModified }];

function entry(path: string, priority: number, lastModified?: string): MetadataRoute.Sitemap {
  const languages = Object.fromEntries(LOCALES.map((l) => [l, `${SITE_URL}/${l}${path}`]));
  return LOCALES.map((l) => ({ url: `${SITE_URL}/${l}${path}`, priority, lastModified, alternates: { languages } }));
}

async function boardMap(): Promise<MetadataRoute.Sitemap> {
  const n = await boardCounts().catch(() => ({}) as Record<string, number>);
  const paths = BOARD_CATS.flatMap((c) => [c.id, ...c.subs.map((s) => `${c.id}/${s.id}`)]).filter((p) => (n[p] ?? 0) >= 3);
  return [...entry("/board", 0.8), ...paths.flatMap((p) => entry(`/board/${p}`, 0.6))];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const masters = await listPublishedMasters().catch(() => []);
  const catCount = (c: string, batumiOnly: boolean) =>
    masters.filter((m) => !m.demo && (!batumiOnly || (m.city ?? "batumi") === "batumi") && (m.category === c || m.extra_categories.includes(c))).length;
  // новости (пересказ других изданий) в карту сайта не кладём — у них noindex, см. lib/index-policy.ts
  const ARTICLES = (await journalArticles()).filter(indexArticle);
  // язык, на котором специалист сам написал анкету (по тексту): в поиск идёт только он
  const { masterSourceLang } = await import("@/lib/translate-db");
  const [pc, pl, ls] = await Promise.all([placeCounts().catch(() => ({}) as Record<string, number>), indexablePlaces().catch(() => []), indexableListings().catch(() => [])]);
  return [
    ...PAGES.flatMap((p) => entry(p.path, p.priority)),
    ...ls.flatMap((l) => entry(`/realty/${l.id}`, 0.5, l.updated_at)),
    // доска объявлений: раздел и рубрики, где есть хотя бы 3 объявления
    ...((await boardIndexable()) ? await boardMap() : []),
    // «Грузия»: города, погода по месяцам (только русский)
    { url: `${SITE_URL}/ru/georgia`, priority: 0.8 },
    { url: `${SITE_URL}/ru/novostroyki`, priority: 0.8 },
    { url: `${SITE_URL}/ru/afisha`, priority: 0.8, changeFrequency: "daily" as const },
    ...(await upcomingEvents().catch(() => [])).map((e) => ({ url: `${SITE_URL}/ru/afisha/${e.slug}`, priority: 0.5, lastModified: e.updated_at })),
    ...(await allProjects().catch(() => PROJECTS)).map((p) => ({ url: `${SITE_URL}/ru/novostroyki/${p.slug}`, priority: 0.7, lastModified: p.updated })),
    ...DEVELOPERS.map((d) => ({ url: `${SITE_URL}/ru/novostroyki/z/${d.slug}`, priority: 0.7, lastModified: d.updated })),
    // города; страницы «погода по месяцам» — шаблонные, в поиск не отдаём (noindex)
    ...GEO.map((g) => ({ url: `${SITE_URL}/ru/georgia/${g.id}`, priority: 0.8, lastModified: g.updated })),
    // Статьи — пока только на русском
    { url: `${SITE_URL}/ru/guide`, priority: 0.6 },
    { url: `${SITE_URL}/ru/ceny`, priority: 0.7 },
    ...ARTICLES.map((a) => ({ url: `${SITE_URL}/ru/guide/${a.slug}`, priority: 0.7, lastModified: a.date })),
    // Главная по городам (без ?city= — вся Грузия)
    ...CITIES.filter((c) => masters.some((m) => !m.demo && (m.city ?? "batumi") === c.id)).flatMap((c) => entry(`?city=${c.id}`, 0.9)),
    // направления: только где есть анкеты (пустые страницы закрыты от поиска — см. services/[cat])
    ...seoCategoryIds().filter((c) => catCount(c, true) > 0).flatMap((c) => entry(`/services/${c}`, 0.9)),
    // направления по всей Грузии
    ...seoCategoryIds().filter((c) => catCount(c, false) >= 3).flatMap((c) => entry(`/services/${c}?city=all`, 0.7)),
    // Места города: раздел, категории, карточки с описанием
    ...entry("/places", 0.7),
    ...Object.keys(pc).filter((c) => pc[c] > 0).flatMap((c) => entry(`/places/c/${c}`, 0.6)),
    ...pl.flatMap((x) => ruOnly(`/places/${x.slug}`, 0.5, x.updated_at)),
    // «услуга + район» — только там, где реально есть специалисты в этом районе
    ...seoCategoryIds().flatMap((c) =>
      DISTRICTS.filter((d) => masters.filter((m) => !m.demo && m.city === "batumi" && (m.category === c || m.extra_categories.includes(c)) && servesDistrict(m, d) === "exact").length >= MIN_DISTRICT).flatMap((d) =>
        ruOnly(`/services/${c}/${d.id}`, 0.6),
      ),
    ),
    // подразделы («Сборка мебели», «Педиатр») — только там, где есть настоящие анкеты в Батуми
    ...seoCategoryIds().flatMap((c) =>
      (SUBCATS[c] ?? []).filter((s) => masters.filter((m) => !m.demo && (m.city ?? "batumi") === "batumi" && subcatsOf(m, c).includes(s.id)).length >= MIN_SUBCAT).flatMap((s) => ruOnly(`/services/${c}/${s.id}`, 0.7)),
    ),
    // анкеты без своего текста и отзывов — не в карту сайта (у них noindex, см. lib/seo-quality.ts)
    ...masters.filter((m) => indexableProfile(m)).map((m) => ({ url: `${SITE_URL}/${masterSourceLang(m)}/master/${m.slug}`, priority: 0.7, lastModified: m.updated_at })),
  ];
}
