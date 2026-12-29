import { BOARD_CATS, boardHref } from "./board";
import { CATEGORIES, CATEGORY_GROUPS, GROUP_LABELS, categoryPlural } from "./categories";
import type { Locale } from "./i18n/config";
import { DEALS, KINDS } from "./realty";

/*
 * Единое дерево категорий сайта (как на больших досках объявлений): услуги, недвижимость, транспорт, работа…
 * Для клиента это один каталог. Услуги — анкеты специалистов, недвижимость — /realty, остальное — доска объявлений.
 */
/** art — ключ рисунка для плитки (components/CatArt) */
export type SiteItem = { label: string; href: string; art?: string };
export type SiteGroup = { label: string; href?: string; items: SiteItem[] };
/** tiles — пять главных разделов: ими категория показана на экране «Все категории» в телефоне */
export type SiteCat = { id: string; icon: string; label: string; href: string; groups: SiteGroup[]; tiles: SiteItem[] };
export type Scope = string; // город или "all"

/** Самые частые направления — на экране «Все категории». */
const MAIN_SERVICES = ["repair", "handyman", "cleaning", "beauty", "doctor"];

/** Порядок — от самого наполненного и самого нужного. */
const ORDER = ["transport", "jobs", "home", "electronics", "personal", "hobby", "animals", "business"];

const T = {
  ru: { services: "Услуги", realty: "Недвижимость", projects: "Новостройки", deals: "Аренда и продажа", kinds: "Что ищете", all: "Разделы" },
  en: { services: "Services", realty: "Property", projects: "New developments", deals: "Rent and sale", kinds: "Property type", all: "Sections" },
  ka: { services: "მომსახურება", realty: "უძრავი ქონება", projects: "ახალი აშენებული", deals: "ქირა და გაყიდვა", kinds: "ტიპი", all: "განყოფილებები" },
} as const;

export const SERVICES_T = { ru: T.ru.services, en: T.en.services, ka: T.ka.services } as const;

/** Страница направления услуг: без ?city= это Батуми, вся Грузия — ?city=all. */
export const serviceHref = (lang: Locale, cat: string | null, city: Scope) => `/${lang}/services${cat ? `/${cat}` : ""}${city === "batumi" ? "" : `?city=${city}`}`;
/** Группа направлений: «Дом и ремонт», «Здоровье»… */
export const groupHref = (lang: Locale, group: string, city: Scope) => `/${lang}/services?group=${group}${city === "batumi" ? "" : `&city=${city}`}`;
const realtyHref = (lang: Locale, city: Scope, q: Record<string, string> = {}) => {
  const sp = new URLSearchParams({ ...(city !== "all" && city !== "batumi" ? { city } : {}), ...q });
  return `/${lang}/realty${sp.size ? `?${sp}` : ""}`;
};

export function siteCats(lang: Locale, city: Scope): SiteCat[] {
  const t = T[lang];
  const c = city === "all" ? undefined : city;
  const board = ORDER.map((id) => BOARD_CATS.find((x) => x.id === id)!).map((x): SiteCat => {
    // подрубрика с готовым списком вариантов (марка, тип) раскрывается ещё на уровень — как «Мебель → Диваны»
    const deep = x.subs.map((s) => {
      const a = s.attrs?.find((y) => y.type === "select" && y.filter && (y.k === "kind" || y.k === "brand"));
      return { s, a, options: (a?.options ?? []).filter(([k]) => k !== "other").slice(0, 6) };
    });
    const flat = deep.filter((d) => !d.options.length);
    return {
      id: x.id,
      icon: x.icon,
      label: x.label[lang],
      href: boardHref(lang, { cat: x.id, city: c }),
      tiles: x.subs.slice(0, 5).map((s) => ({ label: s.label[lang], href: boardHref(lang, { cat: x.id, sub: s.id, city: c }), art: `${x.id}/${s.id}` })),
      groups: [
        ...deep
          .filter((d) => d.options.length)
          .map((d) => ({
            label: d.s.label[lang],
            href: boardHref(lang, { cat: x.id, sub: d.s.id, city: c }),
            items: d.options.map(([k, l]) => ({ label: l[lang], href: boardHref(lang, { cat: x.id, sub: d.s.id, city: c, attrs: { [d.a!.k]: k } }) })),
          })),
        ...(flat.length ? [{ label: t.all, items: flat.map((d) => ({ label: d.s.label[lang], href: boardHref(lang, { cat: x.id, sub: d.s.id, city: c }) })) }] : []),
      ],
    };
  });
  return [
    {
      id: "services",
      icon: "wrench",
      label: t.services,
      href: serviceHref(lang, null, city),
      tiles: MAIN_SERVICES.map((id) => ({ label: categoryPlural(id, lang), href: serviceHref(lang, id, city), art: `s:${id}` })),
      groups: CATEGORY_GROUPS.map((g) => ({
        label: GROUP_LABELS[g][lang],
        href: groupHref(lang, g, city),
        items: CATEGORIES.filter((x) => x.group === g && x.id !== "other").map((x) => ({ label: categoryPlural(x.id, lang), href: serviceHref(lang, x.id, city) })),
      })).filter((g) => g.items.length),
    },
    {
      id: "realty",
      icon: "building",
      label: t.realty,
      href: realtyHref(lang, city),
      tiles: [
        ...(["rent", "sale", "daily"] as const).filter((k) => k in DEALS).map((k) => ({ label: DEALS[k][lang], href: realtyHref(lang, city, { deal: k }), art: `r:${k}` })),
        ...(lang === "ru" ? [{ label: t.projects, href: `/ru/novostroyki${c ? `?city=${c}` : ""}`, art: "r:projects" }] : []),
      ],
      groups: [
        { label: t.deals, items: Object.entries(DEALS).map(([k, l]) => ({ label: l[lang], href: realtyHref(lang, city, { deal: k }) })) },
        { label: t.kinds, items: [...Object.entries(KINDS).map(([k, l]) => ({ label: l[lang], href: realtyHref(lang, city, { kind: k }) })), ...(lang === "ru" ? [{ label: t.projects, href: `/ru/novostroyki${c ? `?city=${c}` : ""}` }] : [])] },
      ],
    },
    ...board,
  ];
}

/** Та же страница, но для другого города: у разделов разные правила адреса. */
export function cityUrl(url: string, city: Scope): string {
  const u = new URL(url);
  const services = /^\/(ru|en|ka)\/services(\/|$)/.test(u.pathname);
  u.searchParams.delete("page");
  if (city === (services ? "batumi" : "all")) u.searchParams.delete("city");
  else u.searchParams.set("city", city);
  return `${u.pathname}${u.search}`;
}
