import type { PlacePoint } from "./types";

/** Сколько дополнительных адресов можно указать (всего адресов = 1 + MAX_EXTRA_PLACES). */
export const MAX_EXTRA_PLACES = 1;

const inGeorgia = (lat: number, lng: number) => lat > 41 && lat < 43.7 && lng > 40 && lng < 46.8;

/** Дополнительные адреса из формы: только с точкой на карте в пределах Грузии. */
export function parseExtraPlaces(raw: unknown): PlacePoint[] {
  if (!Array.isArray(raw)) return [];
  const out: PlacePoint[] = [];
  for (const x of raw) {
    if (!x || typeof x !== "object") continue;
    const o = x as Record<string, unknown>;
    const lat = Number(o.lat);
    const lng = Number(o.lng);
    if (o.lat == null || !Number.isFinite(lat) || !Number.isFinite(lng) || !inGeorgia(lat, lng)) continue;
    out.push({ address: String(o.address ?? "").trim().slice(0, 200), lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 });
    if (out.length >= MAX_EXTRA_PLACES) break;
  }
  return out;
}

/** Из базы (jsonb) — то же, но мягко: старые/битые значения превращаются в пустой список. */
export function cleanExtraPlaces(raw: unknown): PlacePoint[] {
  return parseExtraPlaces(raw);
}

/** Все точки специалиста: основной адрес + дополнительные. */
export function allPlaces(m: { place_address?: string | null; place_lat: number | null; place_lng: number | null; extra_places?: PlacePoint[] }): PlacePoint[] {
  const main = m.place_lat != null && m.place_lng != null ? [{ address: m.place_address ?? "", lat: m.place_lat, lng: m.place_lng }] : [];
  return [...main, ...(m.extra_places ?? [])];
}
