import "server-only";
import { placeIndexable } from "./places";
import { dbMode, readLocal, supabase, writeLocal } from "./db";
import type { Place } from "./places";

/*
 * «Места» — хранение и выборки. Supabase (таблица places) или локальный файл для проверки.
 * Если таблицы ещё нет (миграция 0021 не выполнена) — всё возвращает пусто, сайт не падает.
 */

const PAGE = 30;

async function localAll(): Promise<Place[]> {
  if (dbMode() === "none") return [];
  return (await readLocal()).places ?? [];
}

function matches(p: Place, q: string) {
  const s = q.toLowerCase();
  return [p.name, p.name_en, p.name_ka, p.sub, p.addr, p.addr_ru].some((x) => (x ?? "").toLowerCase().includes(s));
}
const fillOf = (p: Place) => (p.desc_ru ? 8 : 0) + (p.photos?.length ? 4 : 0) + (p.hours ? 2 : 0) + (p.phones?.length ? 1 : 0);
const rank = (p: Place) => (p.owner_verified_at ? 0 : 100) - fillOf(p);
const qSafe = (q: string) => q.replace(/[%,()*\\]/g, " ").trim().slice(0, 60);

export async function listPlaces(opts: { cat?: string; city?: string; q?: string; page?: number; subs?: string[]; tag?: string; admin?: { status?: string } }): Promise<{ items: Place[]; total: number }> {
  const page = Math.max(1, opts.page ?? 1);
  const q = qSafe(opts.q ?? "");
  const status = opts.admin ? opts.admin.status : "published";
  const sb = supabase();
  if (sb) {
    let req = sb.from("places").select("*", { count: "exact" });
    if (status) req = req.eq("status", status);
    if (opts.cat) req = req.eq("cat", opts.cat);
    if (opts.city) req = req.eq("city", opts.city);
    if (opts.subs?.length) req = req.in("sub", opts.subs);
    if (opts.tag) req = req.contains("tags", [opts.tag]);
    if (q) req = req.or(["name", "name_en", "name_ka", "sub", "addr", "addr_ru"].map((c) => `${c}.ilike.%${q}%`).join(","));
    const from = (page - 1) * PAGE;
    // сначала подтверждённые владельцем, потом самые заполненные (описание, фото, часы, телефон)
    let r = await req.order("owner_verified_at", { ascending: false, nullsFirst: false }).order("fill", { ascending: false }).order("name").range(from, from + PAGE - 1);
    if (r.error) {
      // колонки fill ещё нет (миграция 0056 не выполнена) — прежний порядок
      let q2 = sb.from("places").select("*", { count: "exact" });
      if (status) q2 = q2.eq("status", status);
      if (opts.cat) q2 = q2.eq("cat", opts.cat);
      if (opts.city) q2 = q2.eq("city", opts.city);
      if (opts.subs?.length) q2 = q2.in("sub", opts.subs);
      if (opts.tag) q2 = q2.contains("tags", [opts.tag]);
      if (q) q2 = q2.or(["name", "name_en", "name_ka", "sub", "addr", "addr_ru"].map((c) => `${c}.ilike.%${q}%`).join(","));
      r = await q2.order("owner_verified_at", { ascending: false, nullsFirst: false }).order("desc_ru", { ascending: true, nullsFirst: false }).order("name").range(from, from + PAGE - 1);
    }
    if (r.error) return { items: [], total: 0 };
    return { items: (r.data as Place[]) ?? [], total: r.count ?? 0 };
  }
  let all = (await localAll()).filter(
    (p) => (!status || p.status === status) && (!opts.cat || p.cat === opts.cat) && (!opts.city || (p.city ?? "batumi") === opts.city) && (!opts.subs?.length || opts.subs.includes(p.sub ?? "")) && (!opts.tag || (p.tags ?? []).includes(opts.tag)) && (!q || matches(p, q)),
  );
  all = all.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  return { items: all.slice((page - 1) * PAGE, page * PAGE), total: all.length };
}
export const PLACES_PAGE = PAGE;

const countsCache = new Map<string, { at: number; v: Record<string, number> }>();
/** Сколько опубликованных мест в каждом разделе — во всех городах или в одном (кэш 10 минут). */
export async function placeCounts(city?: string): Promise<Record<string, number>> {
  const key = city ?? "";
  const hit = countsCache.get(key);
  if (hit && Date.now() - hit.at < 600_000) return hit.v;
  const { PLACE_CATS } = await import("./places");
  const sb = supabase();
  const v: Record<string, number> = {};
  if (sb) {
    await Promise.all(
      PLACE_CATS.map(async (c) => {
        let r = sb.from("places").select("id", { count: "exact", head: true }).eq("status", "published").eq("cat", c.id);
        if (city) r = r.eq("city", city);
        const x = await r;
        v[c.id] = x.error ? 0 : x.count ?? 0;
      }),
    );
  } else {
    for (const p of await localAll()) if (p.status === "published" && (!city || (p.city ?? "batumi") === city)) v[p.cat] = (v[p.cat] ?? 0) + 1;
  }
  countsCache.set(key, { at: Date.now(), v });
  return v;
}

const cityCache = new Map<string, { at: number; v: Record<string, number> }>();
/** Сколько опубликованных мест в каждом городе — всего или в одном разделе (кэш 10 минут). */
export async function placeCityCounts(cat?: string): Promise<Record<string, number>> {
  const key = cat ?? "";
  const hit = cityCache.get(key);
  if (hit && Date.now() - hit.at < 600_000) return hit.v;
  const { CITY_IDS } = await import("./cities");
  const sb = supabase();
  const v: Record<string, number> = {};
  if (sb) {
    await Promise.all(
      CITY_IDS.map(async (c) => {
        let r = sb.from("places").select("id", { count: "exact", head: true }).eq("status", "published").eq("city", c);
        if (cat) r = r.eq("cat", cat);
        const x = await r;
        v[c] = x.error ? 0 : x.count ?? 0;
      }),
    );
  } else {
    for (const p of await localAll()) if (p.status === "published" && (!cat || p.cat === cat)) v[p.city ?? "batumi"] = (v[p.city ?? "batumi"] ?? 0) + 1;
  }
  cityCache.set(key, { at: Date.now(), v });
  return v;
}

const facetCache = new Map<string, { at: number; v: { subs: Record<string, number>; tags: Record<string, number> } }>();
/** Сколько мест раздела каждого вида (sub) и с каждой меткой — для фильтров с цифрами (кэш 10 минут). */
export async function placeFacets(cat: string, city?: string): Promise<{ subs: Record<string, number>; tags: Record<string, number> }> {
  const key = `${cat}:${city ?? ""}`;
  const hit = facetCache.get(key);
  if (hit && Date.now() - hit.at < 600_000) return hit.v;
  const v = { subs: {} as Record<string, number>, tags: {} as Record<string, number> };
  const add = (p: Pick<Place, "sub" | "tags">) => {
    if (p.sub) v.subs[p.sub] = (v.subs[p.sub] ?? 0) + 1;
    for (const t of p.tags ?? []) v.tags[t] = (v.tags[t] ?? 0) + 1;
  };
  const sb = supabase();
  if (sb) {
    for (let from = 0; from < 20000; from += 1000) {
      let r = sb.from("places").select("sub,tags").eq("status", "published").eq("cat", cat);
      if (city) r = r.eq("city", city);
      const x = await r.order("id").range(from, from + 999);
      if (x.error) break;
      for (const p of (x.data as Pick<Place, "sub" | "tags">[]) ?? []) add(p);
      if ((x.data ?? []).length < 1000) break;
    }
  } else {
    for (const p of await localAll()) if (p.status === "published" && p.cat === cat && (!city || (p.city ?? "batumi") === city)) add(p);
  }
  facetCache.set(key, { at: Date.now(), v });
  return v;
}

/** Загрузить полезные контакты города из OpenStreetMap. Похожие места рядом не дублируем — дополняем. */
export async function importOsmCity(city: string, groups: import("./osm-import").OsmGroup[]): Promise<{ found: number; added: number; updated: number; skipped: number; merged: number }> {
  const { fetchOverpass, osmToRows, matchExisting } = await import("./osm-import");
  const rows = osmToRows(await fetchOverpass(city, groups), city);
  type Lite = Pick<Place, "id" | "slug" | "name" | "name_en" | "name_ka" | "lat" | "lng" | "cat">;
  let existing: Lite[] = [];
  const sb = supabase();
  if (sb) {
    for (let from = 0; ; from += 1000) {
      const r = await sb.from("places").select("id,slug,name,name_en,name_ka,lat,lng,cat").eq("city", city).in("cat", ["health", "public", "education", "business", "delivery", "services", "food"]).order("id").range(from, from + 999);
      if (r.error) break;
      existing = existing.concat((r.data as Lite[]) ?? []);
      if ((r.data ?? []).length < 1000) break;
    }
  } else existing = (await localAll()).filter((p) => (p.city ?? "batumi") === city);
  const ids = new Set(existing.map((p) => p.id));
  let merged = 0;
  const final = rows.map((r) => {
    if (ids.has(r.id)) return r;
    const m = matchExisting(r, existing);
    if (!m) return r;
    merged++;
    const prev = existing.find((p) => p.id === m)!;
    // в существующую карточку — только контакты; раздел и название не меняем
    return { ...r, id: prev.id, slug: prev.slug, cat: prev.cat, name: prev.name };
  });
  const res = await importPlaces(final);
  cityCache.clear();
  return { found: rows.length, merged, ...res };
}

export async function getPlaceBySlug(slug: string): Promise<Place | null> {
  const sb = supabase();
  if (sb) {
    const r = await sb.from("places").select("*").eq("slug", slug).maybeSingle();
    return r.error ? null : ((r.data as Place) ?? null);
  }
  return (await localAll()).find((p) => p.slug === slug) ?? null;
}

export async function getPlace(id: string): Promise<Place | null> {
  const sb = supabase();
  if (sb) {
    const r = await sb.from("places").select("*").eq("id", id).maybeSingle();
    return r.error ? null : ((r.data as Place) ?? null);
  }
  return (await localAll()).find((p) => p.id === id) ?? null;
}

/** Места по списку id или адресов (slug) — для подборок. Порядок как в списке. */
export async function placesByRefs(refs: string[]): Promise<Place[]> {
  if (!refs.length) return [];
  const sb = supabase();
  let found: Place[] = [];
  if (sb) {
    const a = await sb.from("places").select("*").in("id", refs);
    const b = await sb.from("places").select("*").in("slug", refs);
    found = [...((a.data as Place[]) ?? []), ...((b.data as Place[]) ?? [])];
  } else {
    found = (await localAll()).filter((p) => refs.includes(p.id) || refs.includes(p.slug));
  }
  const out: Place[] = [];
  for (const r of refs) {
    const p = found.find((x) => x.id === r || x.slug === r);
    if (p && p.status === "published" && !out.includes(p)) out.push(p);
  }
  return out;
}

/** Ближайшие места того же раздела (примерно в пределах километра). */
export async function nearbyPlaces(p: Place, limit = 6): Promise<Place[]> {
  if (p.lat == null || p.lng == null) return [];
  const d = 0.01;
  const sb = supabase();
  let list: Place[];
  if (sb) {
    const r = await sb
      .from("places")
      .select("*")
      .eq("status", "published")
      .eq("cat", p.cat)
      .neq("id", p.id)
      .gte("lat", p.lat - d)
      .lte("lat", p.lat + d)
      .gte("lng", p.lng - d)
      .lte("lng", p.lng + d)
      .limit(40);
    list = (r.data as Place[]) ?? [];
  } else {
    list = (await localAll()).filter((x) => x.status === "published" && x.cat === p.cat && x.id !== p.id && x.lat != null && Math.abs(x.lat - p.lat!) < d && Math.abs(x.lng! - p.lng!) < d);
  }
  const dist = (x: Place) => (x.lat! - p.lat!) ** 2 + (x.lng! - p.lng!) ** 2;
  return list.sort((a, b) => dist(a) - dist(b)).slice(0, limit);
}

/** Опубликованные места с описанием — для карты сайта. */
export async function indexablePlaces(): Promise<Pick<Place, "slug" | "updated_at">[]> {
  const sb = supabase();
  if (sb) {
    const r = await sb.from("places").select("slug,updated_at,desc_ru,desc_en").eq("status", "published").or("desc_ru.not.is.null,desc_en.not.is.null").limit(5000);
    return ((r.data as Place[]) ?? []).filter((p) => placeIndexable(p)).map((p) => ({ slug: p.slug, updated_at: p.updated_at }));
  }
  return (await localAll()).filter((p) => p.status === "published" && placeIndexable(p));
}

export async function updatePlace(id: string, patch: Partial<Place>): Promise<void> {
  const now = new Date().toISOString();
  const sb = supabase();
  if (sb) {
    const row: Record<string, unknown> = { ...patch, updated_at: now };
    delete row.fill; // вычисляемая колонка
    const r = await sb.from("places").update(row).eq("id", id);
    if (r.error) throw new Error(r.error.message);
    countsCache.clear();
  cityCache.clear();
    return;
  }
  const d = await readLocal();
  d.places = (d.places ?? []).map((p) => (p.id === id ? { ...p, ...patch, updated_at: now } : p));
  await writeLocal(d);
  countsCache.clear();
  cityCache.clear();
}

/** Место, которое этот Telegram сейчас подтверждает (нажал «Это моё заведение» в последний час). */
export async function placeClaimedBy(chatId: number): Promise<Place | null> {
  const since = new Date(Date.now() - 3600_000).toISOString();
  const sb = supabase();
  if (sb) {
    const r = await sb.from("places").select("*").eq("claim_chat_id", chatId).gte("claim_at", since).order("claim_at", { ascending: false }).limit(1);
    return ((r.data as Place[]) ?? [])[0] ?? null;
  }
  return (await localAll()).find((p) => p.claim_chat_id === chatId && (p.claim_at ?? "") >= since) ?? null;
}

const DATA_FIELDS = ["name", "name_en", "name_ka", "cat", "sub", "addr", "addr_ru", "tags", "lat", "lng", "phones", "site", "ig", "socials", "email", "hours", "desc_ru", "desc_en", "src", "links", "area", "city", "checked"] as const;

const isEmpty = (v: unknown) => v == null || v === "" || (Array.isArray(v) && v.length === 0);
const georgianOnly = (s: string) => /[\u10A0-\u10FF]/.test(s) && !/[A-Za-zА-Яа-яЁё]/.test(s);

/** Что дописать в существующее место из файла: только пустые поля, теги — объединить. null — ничего. */
function mergeFill(prev: Place, row: Record<string, unknown>, force = false): Partial<Place> | null {
  const patch: Record<string, unknown> = {};
  // Дубль другой карточки — скрываем (если не правили вручную и не подтверждён владельцем)
  if (row.dup_of && !prev.edited && !prev.owner_verified_at && (prev.status !== "hidden" || prev.dup_of !== row.dup_of)) {
    patch.status = "hidden";
    patch.dup_of = row.dup_of;
  }
  // Ручная сверка (force): исправляет данные из карт, но не трогает правки из админки
  if (force && !prev.edited) {
    for (const k of DATA_FIELDS) {
      const nv = row[k];
      if (isEmpty(nv)) continue;
      const pv = (prev as Record<string, unknown>)[k];
      if (k === "tags") {
        const merged = [...new Set([...((pv as string[]) ?? []), ...(nv as string[])])];
        if (merged.length !== ((pv as string[]) ?? []).length) patch.tags = merged;
      } else if (JSON.stringify(pv) !== JSON.stringify(nv)) patch[k] = nv;
    }
    return Object.keys(patch).length ? (patch as Partial<Place>) : null;
  }
  for (const k of DATA_FIELDS) {
    const nv = row[k];
    if (isEmpty(nv)) continue;
    const pv = (prev as Record<string, unknown>)[k];
    if (k === "tags") {
      const merged = [...new Set([...((pv as string[]) ?? []), ...(nv as string[])])];
      if (merged.length !== ((pv as string[]) ?? []).length) patch.tags = merged;
    } else if (k === "name") {
      if (!prev.edited && georgianOnly(prev.name) && !georgianOnly(String(nv))) {
        patch.name = nv;
        if (!prev.name_ka) patch.name_ka = prev.name;
      }
    } else if (isEmpty(pv)) patch[k] = nv;
  }
  return Object.keys(patch).length ? (patch as Partial<Place>) : null;
}

/**
 * Импорт мест из файла data/places-*.json.
 * Новые — добавляет. У существующих только ДОПОЛНЯЕТ пустые поля (не затирает проверенные и ручные правки),
 * теги объединяет, грузинское название заменяет читаемым (оригинал — в name_ka). Статус, фото и владельца не меняет.
 */
export async function importPlaces(rows: (Partial<Place> & { id: string; slug: string; name: string; cat: string; whatsapp?: boolean })[]): Promise<{ added: number; updated: number; skipped: number }> {
  const now = new Date().toISOString();
  const clean = rows.map((r) => {
    const o: Record<string, unknown> = { id: r.id, slug: r.slug };
    for (const k of DATA_FIELDS) o[k] = (r as Record<string, unknown>)[k] ?? (k === "phones" || k === "socials" || k === "links" || k === "tags" ? [] : k === "area" || k === "city" ? (r.city ?? r.area ?? "batumi") : null);
    if (r.dup_of) o.dup_of = r.dup_of;
    return { row: o, status: r.status ?? "published", force: !!(r as { force?: boolean }).force };
  });
  const sb = supabase();
  let added = 0;
  let updated = 0;
  let skipped = 0;
  if (sb) {
    const existing = new Map<string, Place>();
    for (let from = 0; ; from += 1000) {
      const r = await sb.from("places").select("*").order("id").range(from, from + 999);
      if (r.error) throw new Error(/does not exist|schema cache/i.test(r.error.message) ? "Таблица мест ещё не создана (миграция 0021) — дождитесь обновления сайта" : r.error.message);
      for (const x of r.data as Place[]) existing.set(x.id, x);
      if ((r.data ?? []).length < 1000) break;
    }
    const fresh = clean.filter((c) => !existing.has(c.row.id as string)).map((c) => ({ ...c.row, status: c.status, created_at: now, updated_at: now }));
    const upd: Record<string, unknown>[] = [];
    for (const c of clean) {
      const prev = existing.get(c.row.id as string);
      if (!prev) continue;
      const patch = mergeFill(prev, c.row, c.force);
      if (patch) {
        const row: Record<string, unknown> = { ...prev, ...patch, updated_at: now };
        delete row.fill; // вычисляемая колонка — базе её передавать нельзя
        upd.push(row);
      }
      else skipped++;
    }
    for (let i = 0; i < fresh.length; i += 500) {
      const r = await sb.from("places").insert(fresh.slice(i, i + 500));
      if (r.error) throw new Error(r.error.message);
      added += Math.min(500, fresh.length - i);
    }
    for (let i = 0; i < upd.length; i += 500) {
      const r = await sb.from("places").upsert(upd.slice(i, i + 500), { onConflict: "id" });
      if (r.error) throw new Error(r.error.message);
      updated += Math.min(500, upd.length - i);
    }
  } else {
    const d = await readLocal();
    const map = new Map((d.places ?? []).map((p) => [p.id, p]));
    for (const c of clean) {
      const prev = map.get(c.row.id as string);
      if (!prev) {
        map.set(c.row.id as string, { ...(c.row as unknown as Place), status: c.status as Place["status"], created_at: now, updated_at: now });
        added++;
      } else {
        const patch = mergeFill(prev, c.row, c.force);
        if (!patch) skipped++;
        else {
          map.set(prev.id, { ...prev, ...patch, updated_at: now });
          updated++;
        }
      }
    }
    d.places = [...map.values()];
    await writeLocal(d);
  }
  countsCache.clear();
  cityCache.clear();
  return { added, updated, skipped };
}

export async function adminPlaceStats(): Promise<{ total: number; published: number; withDesc: number; owners: number }> {
  const sb = supabase();
  if (sb) {
    const head = () => sb.from("places").select("id", { count: "exact", head: true });
    const [t, p, d, o] = await Promise.all([
      head(),
      head().eq("status", "published"),
      head().not("desc_ru", "is", null),
      head().not("owner_verified_at", "is", null),
    ]);
    return { total: t.count ?? 0, published: p.count ?? 0, withDesc: d.count ?? 0, owners: o.count ?? 0 };
  }
  const all = await localAll();
  return { total: all.length, published: all.filter((p) => p.status === "published").length, withDesc: all.filter((p) => p.desc_ru).length, owners: all.filter((p) => p.owner_verified_at).length };
}

/* ---------- координаты по адресу (OpenStreetMap Nominatim, не чаще 1 запроса в секунду) ---------- */

const UA = "Nomerok.ge/1.0 (https://nomerok.ge)";
const VIEWBOX = "41.52,41.75,41.85,41.50"; // Батуми и окрестности

async function nominatim(q: string): Promise<{ lat: number; lng: number } | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ge&viewbox=${VIEWBOX}&bounded=1&q=${encodeURIComponent(q)}`;
  try {
    const r = await fetch(url, { headers: { "User-Agent": UA }, cache: "no-store" });
    const j = (await r.json()) as { lat: string; lon: string }[];
    return j[0] ? { lat: Number(j[0].lat), lng: Number(j[0].lon) } : null;
  } catch {
    return null;
  }
}

/** Найти координаты для опубликованных мест без точки на карте (за раз — не больше limit, ~1 секунда на место). */
export async function geocodeMissing(limit = 40, onlyIds?: string[]): Promise<{ found: number; failed: number; left: number }> {
  const sb = supabase();
  let todo: Place[] = [];
  if (sb) {
    let q = sb.from("places").select("*").eq("status", "published").is("lat", null).eq("geo_tried", false);
    if (onlyIds?.length) q = q.in("id", onlyIds);
    const r = await q.limit(limit);
    if (r.error) throw new Error(/geo_tried/.test(r.error.message) ? "Нужна миграция 0025 — дождитесь обновления сайта" : r.error.message);
    todo = r.data as Place[];
  } else {
    todo = (await localAll()).filter((p) => p.status === "published" && p.lat == null && !p.geo_tried && (!onlyIds || onlyIds.includes(p.id))).slice(0, limit);
  }
  let found = 0;
  let failed = 0;
  for (const p of todo) {
    const { toRussianAddress } = await import("./place-addr");
    const variants = [p.addr, p.addr_ru, toRussianAddress(p.addr)].filter((x): x is string => !!x).map((a) => (/batumi|батуми|ბათუმ/i.test(a) ? a : `${a}, Batumi`));
    let hit: { lat: number; lng: number } | null = null;
    for (const v of [...new Set(variants)]) {
      hit = await nominatim(v.replace(/^Батуми,\s*(.+)$/, "$1, Батуми"));
      await new Promise((r) => setTimeout(r, 1100));
      if (hit) break;
    }
    await updatePlace(p.id, hit ? { lat: hit.lat, lng: hit.lng, geo_tried: true } : { geo_tried: true });
    if (hit) found++;
    else failed++;
  }
  let left = 0;
  if (sb) {
    const r = await sb.from("places").select("id", { count: "exact", head: true }).eq("status", "published").is("lat", null).eq("geo_tried", false);
    left = r.count ?? 0;
  } else left = (await localAll()).filter((p) => p.status === "published" && p.lat == null && !p.geo_tried).length;
  return { found, failed, left };
}

/** Места, где этот Telegram — подтверждённый владелец (последние подтверждённые первыми). */
export async function placesOwnedBy(chatId: number): Promise<Place[]> {
  const sb = supabase();
  if (sb) {
    const r = await sb.from("places").select("*").eq("owner_chat_id", chatId).not("owner_verified_at", "is", null).order("owner_verified_at", { ascending: false });
    return r.error ? [] : (r.data as Place[]);
  }
  return (await localAll()).filter((p) => p.owner_chat_id === chatId && p.owner_verified_at);
}
