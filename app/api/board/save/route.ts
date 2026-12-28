import { NextResponse } from "next/server";
import { MAX_ACTIVE, BOARD_PHOTOS, boardGel, subOf, type BoardCurrency, type BoardItem } from "@/lib/board";
import { boardMe, phoneReady } from "@/lib/board-auth";
import { boardOfOwner, createBoardItem, getBoardItem, updateBoardItem, type BoardDraft } from "@/lib/board-db";
import { askAdminAboutItem } from "@/lib/board-notify";
import { BT } from "@/lib/board-text";
import { isCity } from "@/lib/cities";
import { isLocale, type Locale } from "@/lib/i18n/config";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r/g, "").trim().slice(0, max) : "") || null;
const num = (v: unknown, max: number) => {
  const n = Number(String(v ?? "").replace(/[\s\u00a0]/g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 && n <= max ? Math.round(n * 100) / 100 : null;
};
const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);

/** Создать или изменить объявление. Новое и исправленное после отказа — на проверку; опубликованное после правки остаётся на сайте. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  if (!b || typeof b !== "object") return NextResponse.json({ ok: false }, { status: 400 });
  const lang: Locale = isLocale(b.lang) ? b.lang : "ru";
  const e = BT[lang].err;
  const fail = (error: string, field: string, status = 422) => NextResponse.json({ ok: false, error, field }, { status });
  const who = await boardMe();
  if (!who) return fail(e.login, "login", 401);

  const draft = b.publish === false;
  const sub = subOf(b.cat, b.sub);
  if (!sub) return fail(e.cat, "cat");
  const title = str(b.title, 80);
  if (!title || title.length < 3) return fail(e.title, "title");
  const description = str(b.description, 4000);
  const photos = (Array.isArray(b.photos) ? b.photos : []).filter((u: unknown): u is string => typeof u === "string" && (/^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/photos\//.test(u) || (process.env.NODE_ENV !== "production" || process.env.LOCAL_DB === "1" ? u.startsWith("data:image/") : false))).slice(0, BOARD_PHOTOS);
  const job = b.cat === "jobs";
  if (!draft && !job && !photos.length) return fail(e.photo, "photos");
  if (!draft && (description?.length ?? 0) < 10) return fail(e.desc, "description");
  const price_kind = oneOf(b.price_kind, ["fixed", "free", "ask"] as const, "fixed");
  const price = price_kind === "fixed" ? num(b.price, 100_000_000) : null;
  if (!draft && price_kind === "fixed" && price == null) return fail(e.price, "price");
  const currency = oneOf<BoardCurrency>(b.currency, ["GEL", "USD", "EUR"], "GEL");
  // номер, имя и тип продавца — только из профиля: чужой телефон в объявление не вписать.
  // Номер не подтверждён — объявление выходит без телефона, покупатели пишут на сайте.
  const me = who.profile;
  const contact_mode = phoneReady(me) ? oneOf(b.contact_mode, ["both", "msg", "call"] as const, "both") : "msg";

  const attrs: Record<string, string> = {};
  let year: number | null = null;
  let mileage: number | null = null;
  for (const a of sub.attrs ?? []) {
    const v = str(b.attrs?.[a.k], 60);
    if (!v) continue;
    if (a.k === "year") {
      const n = Math.round(Number(v));
      if (n >= 1950 && n <= new Date().getFullYear() + 1) year = n;
    } else if (a.k === "mileage") mileage = num(v, 3_000_000);
    else if (a.type !== "select" || a.options?.some(([k]) => k === v)) attrs[a.k] = v;
  }
  const data = {
    seller_type: me?.seller_type ?? "private",
    contact_name: who.name.slice(0, 60) || null,
    contact_phone: phoneReady(me) ? me.phone : null,
    contact_mode,
    cat: String(b.cat),
    sub: sub.id,
    city: isCity(b.city) ? b.city : "batumi",
    district: str(b.district, 60),
    title,
    description,
    price,
    currency,
    price_gel: price == null ? null : Math.round(boardGel(price, currency)),
    price_kind,
    haggle: price_kind === "fixed" && !job && !!b.haggle,
    swap: !job && !!b.swap,
    ship: !job && !!b.ship,
    condition: sub.noCondition ? null : oneOf(b.condition, ["new", "used"] as const, "used"),
    attrs,
    year,
    mileage: mileage == null ? null : Math.round(mileage),
    photos,
  } satisfies Partial<BoardItem>;

  if (b.id) {
    const old = await getBoardItem(String(b.id));
    if (!old || old.owner_chat_id !== who.chatId) return fail(e.notFound, "id", 404);
    // опубликованное остаётся на сайте; снятое и просроченное после правки возвращает кнопка в «Моих объявлениях»
    const status = draft && old.status !== "published" ? "draft" : old.status === "published" ? "published" : old.status === "hidden" ? "hidden" : "pending";
    const lower = old.status === "published" && old.price != null && price != null && old.currency === currency && price < old.price;
    const raised = old.price != null && price != null && (price >= (old.old_price ?? Infinity) || old.currency !== currency);
    await updateBoardItem(old.id, { ...data, status, ...(lower ? { old_price: old.old_price ?? old.price } : raised || price == null ? { old_price: null } : {}) });
    const next = { ...old, ...data, status } as BoardItem;
    if (status === "pending" && old.status !== "pending") await askAdminAboutItem(next).catch(() => null);
    else if (status === "published" && (old.title !== title || old.description !== description || old.sub !== sub.id || old.photos.join() !== photos.join())) await askAdminAboutItem(next, true).catch(() => null);
    return NextResponse.json({ ok: true, id: old.id, status });
  }

  const mine = await boardOfOwner(who.chatId);
  if (mine.filter((i) => i.status === "published" || i.status === "pending").length >= MAX_ACTIVE) return fail(e.limit(MAX_ACTIVE), "limit");
  if (mine.filter((i) => Date.parse(i.created_at) > Date.now() - 86400_000).length >= 20) return fail(e.daily, "limit");
  // двойное нажатие «Разместить»: то же самое объявление второй раз не создаём
  const twin = mine.find((i) => i.title === title && i.sub === sub.id && Date.parse(i.created_at) > Date.now() - 120_000);
  if (twin) return NextResponse.json({ ok: true, id: twin.id, status: twin.status });
  const i = await createBoardItem({ ...data, owner_chat_id: who.chatId, status: draft ? "draft" : "pending" } as BoardDraft, me?.key);
  if (!draft) await askAdminAboutItem(i).catch(() => null);
  return NextResponse.json({ ok: true, id: i.id, status: i.status });
}
