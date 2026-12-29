import "server-only";
import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "crypto";
import { accountNumOf, isAccountChat, accountChatId } from "./accounts";
import type { BoardItem } from "./board";
import { boardOfOwner } from "./board-db";
import { dbMode, readLocal, supabase, writeLocal } from "./db";

/* Профиль на доске: имя, фото, подтверждённый телефон, пароль, куда присылать сообщения, отзывы. */

export type BoardProfile = {
  chat_id: number;
  /** публичный код продавца: адрес его страницы, Telegram-id наружу не отдаём */
  key: string;
  name: string;
  seller_type: "private" | "company";
  photo: string | null;
  phone: string | null;
  phone_verified_at: string | null;
  pass_hash: string | null;
  fails: number;
  locked_until: string | null;
  /** Telegram для уведомлений, если вход не через Telegram */
  notify_chat_id: number | null;
  lang: string;
  created_at: string;
  updated_at: string;
};

export type ReviewOutcome = "deal" | "nodeal" | "talk";
export type BoardReview = {
  id: string;
  seller_chat_id: number;
  author_chat_id: number;
  author_name: string | null;
  item_id: string | null;
  item_title: string | null;
  stars: number;
  outcome: ReviewOutcome;
  text: string | null;
  reply: string | null;
  status: "pending" | "published" | "rejected";
  created_at: string;
};
/** То, что видно всем. */
export type PublicReview = Pick<BoardReview, "id" | "author_name" | "item_title" | "stars" | "outcome" | "text" | "reply" | "created_at">;
export const publicReview = ({ id, author_name, item_title, stars, outcome, text, reply, created_at }: BoardReview): PublicReview => ({ id, author_name, item_title, stars, outcome, text, reply, created_at });

type L = { board_profiles?: BoardProfile[]; board_reviews?: BoardReview[]; board_items?: BoardItem[] };
const local = async () => (await readLocal()) as unknown as L;
const now = () => new Date().toISOString();

async function oneBy(field: "chat_id" | "phone" | "key", value: string | number): Promise<BoardProfile | null> {
  const sb = supabase();
  if (sb) {
    const r = await sb.from("board_profiles").select("*").eq(field, value).maybeSingle();
    return r.error ? null : ((r.data as BoardProfile) ?? null);
  }
  if (dbMode() === "none") return null;
  return ((await local()).board_profiles ?? []).find((p) => p[field] === value) ?? null;
}
export const profileOf = (chatId: number) => oneBy("chat_id", chatId);
export const profileByPhone = (phone: string) => oneBy("phone", phone);
export const profileByKey = async (key: string) => (/^[0-9a-f]{12}$/.test(key) ? oneBy("key", key) : null);

/** Создать или изменить профиль. Имя, телефон и тип продавца сразу меняются во всех его объявлениях. */
export async function saveProfile(chatId: number, patch: Partial<Omit<BoardProfile, "chat_id" | "key" | "created_at">>): Promise<BoardProfile> {
  const old = await profileOf(chatId);
  const sb = supabase();
  let row: BoardProfile;
  if (old) {
    row = { ...old, ...patch, updated_at: now() };
    if (sb) {
      const r = await sb.from("board_profiles").update({ ...patch, updated_at: row.updated_at }).eq("chat_id", chatId);
      if (r.error) throw new Error(r.error.message);
    }
  } else {
    row = {
      chat_id: chatId,
      key: (await boardOfOwner(chatId).catch(() => []))[0]?.seller_key ?? randomBytes(6).toString("hex"),
      name: "",
      seller_type: "private",
      photo: null,
      phone: null,
      phone_verified_at: null,
      pass_hash: null,
      fails: 0,
      locked_until: null,
      notify_chat_id: null,
      lang: "ru",
      created_at: now(),
      updated_at: now(),
      ...patch,
    };
    if (sb) {
      const r = await sb.from("board_profiles").insert(row);
      if (r.error) throw new Error(r.error.message);
    }
  }
  const items: Partial<BoardItem> = {
    ...(patch.name !== undefined ? { contact_name: patch.name } : {}),
    ...(patch.phone !== undefined ? { contact_phone: patch.phone } : {}),
    // первый подтверждённый номер: до него объявления выходили «только сообщения» — теперь можно и звонить
    ...(patch.phone && !old?.phone ? { contact_mode: "both" as const } : {}),
    ...(patch.seller_type !== undefined ? { seller_type: patch.seller_type } : {}),
  };
  if (sb) {
    if (Object.keys(items).length) await sb.from("board_items").update(items).eq("owner_chat_id", chatId);
    return row;
  }
  const d = await local();
  if (patch.phone && (d.board_profiles ?? []).some((p) => p.phone === patch.phone && p.chat_id !== chatId)) throw new Error("phone taken");
  d.board_profiles = [...(d.board_profiles ?? []).filter((p) => p.chat_id !== chatId), row];
  d.board_items = (d.board_items ?? []).map((i) => (i.owner_chat_id === chatId ? { ...i, ...items } : i));
  await writeLocal(d as never);
  return row;
}

/** Ошибки пароля считаем в базе: 10 подряд — пауза 15 минут. */
export async function passwordFail(p: BoardProfile): Promise<void> {
  const fails = p.fails + 1;
  await saveProfile(p.chat_id, fails >= 10 ? { fails: 0, locked_until: new Date(Date.now() + 15 * 60_000).toISOString() } : { fails });
}
export const isLocked = (p: BoardProfile) => !!p.locked_until && Date.parse(p.locked_until) > Date.now();

/* ---------- куда присылать сообщения ---------- */

/** Чат для уведомлений: подключённый Telegram, иначе сам ключ (Telegram или почта аккаунта). */
export async function notifyTarget(chatId: number): Promise<number> {
  if (chatId > 0) return chatId;
  return Number((await profileOf(chatId).catch(() => null))?.notify_chat_id ?? chatId);
}

/** Все профили, чьи сообщения приходят в этот Telegram: свой и подключённые. */
export async function identitiesOf(tgId: number): Promise<number[]> {
  const sb = supabase();
  if (sb) {
    const r = await sb.from("board_profiles").select("chat_id").eq("notify_chat_id", tgId).limit(20);
    return [tgId, ...(r.error ? [] : (r.data as { chat_id: number }[]).map((x) => Number(x.chat_id)))];
  }
  if (dbMode() === "none") return [tgId];
  return [tgId, ...((await local()).board_profiles ?? []).filter((p) => p.notify_chat_id === tgId).map((p) => p.chat_id)];
}

/* Ссылка «Подключить Telegram»: t.me/бот?start=bn_… Подпись и срок (сутки) — прямо в ней. */
const linkSig = (body: string) => createHmac("sha256", `nomerok-board-link|${process.env.SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.ADMIN_PASSWORD || "nomerok-dev"}`).update(body).digest("hex").slice(0, 24);
export function notifyLinkPayload(chatId: number): string | null {
  if (!isAccountChat(chatId)) return null;
  const body = `${accountNumOf(chatId).toString(36)}_${Math.floor(Date.now() / 1000 + 86400).toString(36)}`;
  return `bn_${body}_${linkSig(body)}`;
}
export function readNotifyLink(payload: string): number | null {
  const m = payload.match(/^bn_([0-9a-z]+)_([0-9a-z]+)_([0-9a-f]{24})$/);
  if (!m) return null;
  const good = linkSig(`${m[1]}_${m[2]}`);
  if (!timingSafeEqual(Buffer.from(good), Buffer.from(m[3])) || parseInt(m[2], 36) < Date.now() / 1000) return null;
  return accountChatId(parseInt(m[1], 36));
}

/* ---------- отзывы ---------- */

export async function reviewsOf(sellerChatId: number, all = false): Promise<BoardReview[]> {
  const sb = supabase();
  if (sb) {
    let q = sb.from("board_reviews").select("*").eq("seller_chat_id", sellerChatId);
    if (!all) q = q.eq("status", "published");
    const r = await q.order("created_at", { ascending: false }).limit(500);
    return r.error ? [] : (r.data as BoardReview[]);
  }
  if (dbMode() === "none") return [];
  return ((await local()).board_reviews ?? []).filter((r) => r.seller_chat_id === sellerChatId && (all || r.status === "published")).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export type Rating = { avg: number; count: number };
export const ratingOf = (list: Pick<BoardReview, "stars">[]): Rating | null => (list.length ? { avg: Math.round((list.reduce((n, r) => n + r.stars, 0) / list.length) * 10) / 10, count: list.length } : null);

/** Оценки продавцов для списка: код продавца → средняя и число отзывов. */
export async function ratingsByKey(keys: string[]): Promise<Record<string, Rating>> {
  const uniq = [...new Set(keys)].filter((k) => /^[0-9a-f]{12}$/.test(k));
  const sb = supabase();
  if (!uniq.length || !sb) return {};
  const p = await sb.from("board_profiles").select("key,chat_id").in("key", uniq);
  if (p.error || !p.data.length) return {};
  const r = await sb.from("board_reviews").select("seller_chat_id,stars").eq("status", "published").in("seller_chat_id", p.data.map((x) => x.chat_id));
  if (r.error) return {};
  const out: Record<string, Rating> = {};
  for (const x of p.data) {
    const rating = ratingOf(r.data.filter((y) => y.seller_chat_id === x.chat_id));
    if (rating) out[x.key] = rating;
  }
  return out;
}

export async function getReview(id: string): Promise<BoardReview | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const sb = supabase();
  if (sb) {
    const r = await sb.from("board_reviews").select("*").eq("id", id).maybeSingle();
    return r.error ? null : ((r.data as BoardReview) ?? null);
  }
  return ((await local()).board_reviews ?? []).find((r) => r.id === id) ?? null;
}

/** Отзыв этого автора по этому объявлению (второй раз не принимаем). */
export async function myReview(authorChatId: number, itemId: string): Promise<BoardReview | null> {
  const sb = supabase();
  if (sb) {
    const r = await sb.from("board_reviews").select("*").eq("author_chat_id", authorChatId).eq("item_id", itemId).maybeSingle();
    return r.error ? null : ((r.data as BoardReview) ?? null);
  }
  return ((await local()).board_reviews ?? []).find((r) => r.author_chat_id === authorChatId && r.item_id === itemId) ?? null;
}

export async function addReview(data: Omit<BoardReview, "id" | "created_at" | "reply" | "status">): Promise<BoardReview | null> {
  const row: BoardReview = { ...data, id: randomUUID(), reply: null, status: "pending", created_at: now() };
  const sb = supabase();
  if (sb) {
    const r = await sb.from("board_reviews").insert(row);
    return r.error ? null : row;
  }
  const d = await local();
  if ((d.board_reviews ?? []).some((r) => r.author_chat_id === row.author_chat_id && r.item_id === row.item_id)) return null;
  d.board_reviews = [...(d.board_reviews ?? []), row];
  await writeLocal(d as never);
  return row;
}

export async function updateReview(id: string, patch: Partial<Pick<BoardReview, "reply" | "status">>): Promise<void> {
  const sb = supabase();
  if (sb) return void (await sb.from("board_reviews").update(patch).eq("id", id));
  const d = await local();
  d.board_reviews = (d.board_reviews ?? []).map((r) => (r.id === id ? { ...r, ...patch } : r));
  await writeLocal(d as never);
}

export async function adminReviews(status?: BoardReview["status"]): Promise<BoardReview[]> {
  const sb = supabase();
  if (sb) {
    let q = sb.from("board_reviews").select("*");
    if (status) q = q.eq("status", status);
    const r = await q.order("created_at", { ascending: false }).limit(200);
    return r.error ? [] : (r.data as BoardReview[]);
  }
  if (dbMode() === "none") return [];
  return ((await local()).board_reviews ?? []).filter((r) => !status || r.status === status).sort((a, b) => b.created_at.localeCompare(a.created_at));
}
