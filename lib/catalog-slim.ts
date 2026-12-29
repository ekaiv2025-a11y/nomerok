import { cardSummary } from "./card-summary";
import { DAILY, is247 } from "./slots";
import { subcatsOf } from "./subcats";
import type { PublicMaster } from "./types";

/*
 * Анкета для карточки каталога: только то, что видно на карточке, на карте и нужно фильтрам.
 * Раньше в страницу попадали все анкеты целиком (тексты, дипломы, ссылки) — около 1 МБ на каждый заход.
 * Полные тексты для поиска браузер берёт отдельно из /api/catalog, когда человек начинает искать.
 */
const CARD_WORKS = 5;

export function slimMaster(m: PublicMaster): PublicMaster {
  const imported247 = m.imported || is247(m.work_hours);
  const cats = [m.category, ...(m.extra_categories ?? [])];
  const s: Partial<PublicMaster> = {
    id: m.id,
    slug: m.slug,
    name: m.name,
    category: m.category,
    city: m.city,
    work_mode: m.work_mode,
    languages: m.languages,
    photo_url: m.photo_url,
    verified: m.verified,
    reviews: m.reviews,
    portfolio: (m.portfolio ?? []).slice(0, CARD_WORKS).map((p) => ({ url: p.url }) as PublicMaster["portfolio"][number]),
    // Уточнения считаем здесь, по полному тексту: в браузере его уже нет
    subcats: cats.flatMap((c) => subcatsOf(m, c).map((x) => `${c}:${x}`)),
    summary: cardSummary(m.services, m.about),
  };
  if (m.extra_categories?.length) s.extra_categories = m.extra_categories;
  if (m.experience_years) s.experience_years = m.experience_years;
  if (m.price_from != null) Object.assign(s, { price_from: m.price_from, price_unit: m.price_unit });
  if (m.price_currency && m.price_currency !== "GEL") s.price_currency = m.price_currency;
  if (m.price_list?.length) s.price_list = m.price_list;
  if (m.place_address) s.place_address = m.place_address;
  if (m.place_lat != null && m.place_lng != null) Object.assign(s, { place_lat: m.place_lat, place_lng: m.place_lng });
  if (m.extra_places?.length) s.extra_places = m.extra_places;
  if (imported247 && m.work_hours) s.work_hours = m.work_hours;
  // Время не нужно — только дни («сегодня», «завтра», «каждый день»)
  if (m.slots?.length) s.slots = [...new Set(m.slots.map((x) => x.d))].filter((d, _, a) => d === DAILY || !a.includes(DAILY)).map((d) => ({ d, t: "" }));
  if (m.rating != null) s.rating = m.rating;
  for (const k of ["imported", "away", "demo", "fast", "bonus", "direct_off"] as const) if (m[k]) s[k] = true;
  if (m.bonusText) Object.assign(s, { bonusText: m.bonusText, bonusKind: m.bonusKind });
  return s as PublicMaster;
}

/** Текст анкеты для поиска. */
export const searchText = (m: PublicMaster) => `${m.services ?? ""} ${m.about ?? ""}`.replace(/\s+/g, " ").trim();

/** Сколько специалистов в каждом городе (для списка городов). */
export function countByCity(list: PublicMaster[]): Record<string, number> {
  const c: Record<string, number> = {};
  for (const m of list) c[m.city ?? "batumi"] = (c[m.city ?? "batumi"] ?? 0) + 1;
  return c;
}
