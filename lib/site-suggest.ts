import { BOARD_CATS, boardHref, suggestSubs, subOf, catOf } from "./board";
import { CATEGORIES, categoryPlural } from "./categories";
import { norm } from "./fuzzy";
import type { Locale } from "./i18n/config";
import { detectIntent } from "./search-intent";
import { serviceHref, siteCats, type Scope } from "./site-cats";

/* Подсказки поиска: «течёт кран» → Сантехники, «диван» → Мебель. Работает и в браузере, и на сервере. */
export type Suggest = { label: string; parent: string; href: string };

/** Слова, по которым видно задачу, а не вещь. */
const TASK = /ремонт|чин(ить|ка)|почин|чист|мыт|помы|стир|сбор|собра|перетя|устан|настро|перевоз|перевез|достав|замен|заправ|подключ|нуж(ен|на|ны|но)|мастер|теч|слома|не работает|репетит|уро(к|ки)|repair|clean|fix|assembl|install|deliver|broken|leak|tutor|need|შეკეთ|დალაგ|აწყობ|მონტაჟ|რეპეტ/i;

const REALTY = /квартир|студи[юя]|аренд|снять|недвиж|участок|новострой|\bapartment|\bflat\b|\brent\b|house|ბინა|ქირა|სახლი/i;
/** Задачи, которых нет в словаре направлений. */
const EXTRA: [RegExp, string][] = [
  [/(ремонт|почин|слома).*(телефон|айфон|ноут|компьют|планшет|телевиз)/i, "appliances"],
  [/перевоз|перевез|грузчик|переезд/i, "moving"],
  [/(ремонт|перетя|сборк|собра).*(мебел|диван|кресл|шкаф)/i, "furniture"],
];
const ALL = { ru: "Категория", en: "Category", ka: "კატეგორია" } as const;
const siteLabels = (id: string) => (["ru", "en", "ka"] as Locale[]).map((l) => siteCats(l, "all").find((x) => x.id === id)!.label);

/** «Снять квартиру» → аренда в «Недвижимости». null — запрос не про жильё («уборка квартиры», «агент по недвижимости»). */
export function realtyLink(q: string, lang: Locale, city: Scope): string | null {
  if (!REALTY.test(q) || TASK.test(q) || /уборк|агент|риел|риэл|юрист|дизайн|страхов|ключ|клининг/i.test(q)) return null;
  const deal = /посуточ|сутки|\bdaily/i.test(q) ? "daily" : /снять|аренд|сда[мёе]|\brent|ქირა/i.test(q) ? "rent" : /куп|прода|\bbuy|\bsale/i.test(q) ? "sale" : null;
  const href = siteCats(lang, city)[1].href;
  return deal ? `${href}${href.includes("?") ? "&" : "?"}deal=${deal}` : href;
}

export function suggestCats(q: string, lang: Locale, city: Scope, max = 5): Suggest[] {
  const query = norm(q).trim();
  if (query.length < 2) return [];
  const c = city === "all" ? undefined : city;
  const services = siteCats(lang, city)[0].label;
  const out: Suggest[] = [];
  const add = (x: Suggest) => out.some((y) => y.href === x.href) || out.push(x);
  const svc = (id: string) => add({ label: categoryPlural(id, lang), parent: services, href: serviceHref(lang, id, city) });
  const sub = (cat: string, id: string) => add({ label: subOf(cat, id)!.label[lang], parent: catOf(cat)!.label[lang], href: boardHref(lang, { cat, sub: id, city: c }) });
  // 1. название начинается с того, что набрали (на любом из трёх языков): сначала по первому слову, потом по остальным
  const starts = (l: Record<Locale, string>, first: boolean) =>
    Object.values(l).some((v) => {
      const w = norm(v).split(/[\s,:]+/);
      return first ? w[0].startsWith(query) : w.slice(1).some((x) => x.length > 2 && x.startsWith(query));
    });
  for (const first of [true, false]) {
    for (const x of siteCats(lang, city)) if (first && siteLabels(x.id).some((v) => norm(v).startsWith(query))) add({ label: x.label, parent: ALL[lang], href: x.href });
    for (const x of CATEGORIES) if (x.id !== "other" && (starts(x.label, first) || starts(x.plural, first))) svc(x.id);
    for (const x of BOARD_CATS) for (const s of x.subs) if (starts(s.label, first)) sub(x.id, s.id);
  }
  // квартиры и дома — в недвижимость
  const r = realtyLink(q, lang, city);
  if (r) add({ label: siteCats(lang, city)[1].label, parent: ALL[lang], href: r });
  // 2. по смыслу
  const intents = detectIntent(q).filter((i) => i.cat !== "other");
  if (!intents.length) for (const [re, cat] of EXTRA) if (re.test(q)) intents.push({ cat });
  // «стиральная машина» — не автомобиль
  const things = suggestSubs(q).filter((x) => x.cat !== "transport" || !/стираль|посудомо|швейн|кофема/i.test(q));
  // «диван», «велосипед» — ищут вещь; «чистка дивана», «ремонт велосипеда», «течёт кран» — ищут мастера
  const byIntent = () => intents.forEach((i) => svc(i.cat));
  const byThing = () => things.forEach((x) => sub(x.cat, x.sub));
  if (things.length && !TASK.test(q)) {
    byThing();
    byIntent();
  } else {
    byIntent();
    byThing();
  }
  return out.slice(0, max);
}
