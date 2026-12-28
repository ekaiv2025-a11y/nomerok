import "server-only";
import { randomBytes, randomUUID } from "crypto";
import { dbMode, readLocal, supabase, writeLocal } from "./db";
import { BOARD_CATS, BOARD_DAYS, BOARD_INDEX_MIN, BOARD_OPEN, BOARD_PAGE, BUMP_DAYS, matchesFilter, queryStems, type BoardFilter, type BoardItem, type BoardStatus } from "./board";

/* Доска объявлений: хранение (миграция 0075). */
export type BoardChat = {
  id: string;
  code: string;
  item_id: string;
  buyer_chat_id: number;
  seller_chat_id: number;
  buyer_name: string | null;
  seller_name: string | null;
  last_text: string | null;
  last_at: string;
  buyer_unread: number;
  seller_unread: number;
  created_at: string;
};
export type BoardMessage = { id: number; chat_id: string; side: "buyer" | "seller"; text: string; created_at: string };
export type BoardAlert = { id: string; chat_id: number; query: BoardFilter; label: string; created_at: string };
type L = { board_items?: BoardItem[]; board_chats?: BoardChat[]; board_messages?: BoardMessage[]; board_alerts?: BoardAlert[] };
const local = async () => (dbMode() === "none" ? ({} as L) : ((await readLocal()) as unknown as L));
const save = async (d: L) => writeLocal(d as never);
const now = () => new Date().toISOString();
const UUID = /^[0-9a-f]{8}-[0-9a-f-]{27}$/;

const norm = (x: BoardItem): BoardItem => ({ ...x, price: x.price == null ? null : Number(x.price), price_gel: x.price_gel == null ? null : Number(x.price_gel), old_price: x.old_price == null ? null : Number(x.old_price), attrs: x.attrs ?? {}, photos: x.photos ?? [] });

/* ---------- лента ---------- */

export async function listBoard(f: BoardFilter, limit = BOARD_PAGE): Promise<{ items: BoardItem[]; total: number }> {
  const page = Math.max(1, f.page ?? 1);
  const from = (page - 1) * limit;
  const sb = supabase();
  if (sb) {
    let q = sb.from("board_items").select("*", { count: "exact" }).eq("status", "published");
    if (f.cat) q = q.eq("cat", f.cat);
    if (f.sub) q = q.eq("sub", f.sub);
    if (f.city) q = q.eq("city", f.city);
    if (f.free) q = q.eq("price_kind", "free");
    if (f.min) q = q.gte("price_gel", f.min);
    if (f.max) q = q.or(`price_gel.lte.${f.max},price_kind.eq.free`);
    if (f.cond) q = q.eq("condition", f.cond);
    if (f.seller) q = q.eq("seller_type", f.seller);
    if (f.photo) q = q.neq("photos", "{}");
    if (f.ship) q = q.eq("ship", true);
    if (f.yearMin) q = q.gte("year", f.yearMin);
    if (f.yearMax) q = q.lte("year", f.yearMax);
    if (f.mileageMax) q = q.lte("mileage", f.mileageMax);
    if (f.attrs && Object.keys(f.attrs).length) q = q.contains("attrs", f.attrs);
    // слова ищем в заголовке и описании; «е» ищет и «ё» (знак _ — любая буква). В стеме только буквы и цифры
    for (const w of f.q ? queryStems(f.q) : []) {
      const p = w.replace(/е/g, "_");
      q = q.or(`title.ilike.*${p}*,description.ilike.*${p}*`);
    }
    if (f.sort) q = q.order("price_gel", { ascending: f.sort === "cheap", nullsFirst: false });
    const r = await q.order("rank_at", { ascending: false }).range(from, from + limit - 1);
    if (r.error) {
      if (!/range/i.test(r.error.message)) console.error("[board list]", r.error.message);
      return { items: [], total: 0 };
    }
    return { items: (r.data as BoardItem[]).map(norm), total: r.count ?? 0 };
  }
  const all = ((await local()).board_items ?? []).filter((i) => i.status === "published" && matchesFilter(i, f));
  all.sort((a, b) => (f.sort ? (f.sort === "cheap" ? 1 : -1) * ((a.price_gel ?? (f.sort === "cheap" ? 1e15 : -1)) - (b.price_gel ?? (f.sort === "cheap" ? 1e15 : -1))) : 0) || b.rank_at.localeCompare(a.rank_at));
  return { items: all.slice(from, from + limit), total: all.length };
}

/** Сколько объявлений в каждой рубрике: «transport», «transport/cars». */
export async function boardCounts(city?: string): Promise<Record<string, number>> {
  const sb = supabase();
  let rows: { cat: string; sub: string; n: number }[];
  if (sb) {
    const r = await sb.rpc("board_counts", { c: city || null });
    rows = r.error ? [] : (r.data as typeof rows);
  } else rows = ((await local()).board_items ?? []).filter((i) => i.status === "published" && (!city || i.city === city)).map((i) => ({ cat: i.cat, sub: i.sub, n: 1 }));
  const out: Record<string, number> = {};
  for (const x of rows) {
    out[x.cat] = (out[x.cat] ?? 0) + Number(x.n);
    out[`${x.cat}/${x.sub}`] = (out[`${x.cat}/${x.sub}`] ?? 0) + Number(x.n);
  }
  return out;
}

export async function getBoardItem(id: string): Promise<BoardItem | null> {
  if (!UUID.test(id)) return null;
  const sb = supabase();
  if (sb) {
    const r = await sb.from("board_items").select("*").eq("id", id).maybeSingle();
    return r.error || !r.data ? null : norm(r.data as BoardItem);
  }
  return ((await local()).board_items ?? []).find((i) => i.id === id) ?? null;
}

export async function boardItemsByIds(ids: string[]): Promise<BoardItem[]> {
  const list = ids.filter((x) => UUID.test(x)).slice(0, 100);
  if (!list.length) return [];
  const sb = supabase();
  let rows: BoardItem[];
  if (sb) {
    const r = await sb.from("board_items").select("*").in("id", list);
    rows = r.error ? [] : (r.data as BoardItem[]).map(norm);
  } else rows = ((await local()).board_items ?? []).filter((i) => list.includes(i.id));
  return rows.sort((a, b) => list.indexOf(a.id) - list.indexOf(b.id));
}

export async function boardOfOwner(chatId: number): Promise<BoardItem[]> {
  const sb = supabase();
  if (sb) {
    const r = await sb.from("board_items").select("*").eq("owner_chat_id", chatId).order("created_at", { ascending: false }).limit(300);
    return r.error ? [] : (r.data as BoardItem[]).map(norm);
  }
  return ((await local()).board_items ?? []).filter((i) => i.owner_chat_id === chatId).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function boardOfSeller(key: string): Promise<BoardItem[]> {
  if (!/^[0-9a-f]{12}$/.test(key)) return [];
  const sb = supabase();
  if (sb) {
    const r = await sb.from("board_items").select("*").eq("seller_key", key).eq("status", "published").order("rank_at", { ascending: false }).limit(200);
    return r.error ? [] : (r.data as BoardItem[]).map(norm);
  }
  return ((await local()).board_items ?? []).filter((i) => i.seller_key === key && i.status === "published").sort((a, b) => b.rank_at.localeCompare(a.rank_at));
}

/* ---------- запись ---------- */

export type BoardDraft = Omit<BoardItem, "id" | "seller_key" | "reports" | "views" | "contacts" | "rank_at" | "published_at" | "expires_at" | "expire_warned_at" | "created_at" | "updated_at" | "close_reason" | "old_price" | "demo">;

export async function createBoardItem(data: BoardDraft, key?: string): Promise<BoardItem> {
  const t = now();
  // код продавца один на все его объявления
  const seller_key = key ?? (await boardOfOwner(data.owner_chat_id))[0]?.seller_key ?? randomBytes(6).toString("hex");
  const row: BoardItem = { ...data, id: randomUUID(), seller_key, old_price: null, close_reason: null, reports: 0, views: 0, contacts: 0, rank_at: t, published_at: null, expires_at: null, expire_warned_at: null, created_at: t, updated_at: t };
  const sb = supabase();
  if (sb) {
    const r = await sb.from("board_items").insert(row).select("*").single();
    if (r.error) throw new Error(r.error.message);
    return norm(r.data as BoardItem);
  }
  const d = await local();
  d.board_items = [row, ...(d.board_items ?? [])];
  await save(d);
  return row;
}

export async function updateBoardItem(id: string, patch: Partial<BoardItem>): Promise<void> {
  const p = { ...patch, updated_at: now() };
  const sb = supabase();
  if (sb) {
    const r = await sb.from("board_items").update(p).eq("id", id);
    if (r.error) throw new Error(r.error.message);
    return;
  }
  const d = await local();
  d.board_items = (d.board_items ?? []).map((i) => (i.id === id ? { ...i, ...p } : i));
  await save(d);
}

/** Поля при выходе на сайт: новый срок, место в ленте — как у свежего. */
export const publishPatch = (first: boolean): Partial<BoardItem> => ({
  status: "published" as BoardStatus,
  close_reason: null,
  expire_warned_at: null,
  expires_at: new Date(Date.now() + BOARD_DAYS * 86400_000).toISOString(),
  ...(first ? { published_at: now(), rank_at: now() } : {}),
});

export async function deleteBoardItem(id: string): Promise<void> {
  const sb = supabase();
  if (sb) {
    await sb.from("board_items").delete().eq("id", id);
    return;
  }
  const d = await local();
  d.board_items = (d.board_items ?? []).filter((i) => i.id !== id);
  const chats = (d.board_chats ?? []).filter((c) => c.item_id === id).map((c) => c.id);
  d.board_chats = (d.board_chats ?? []).filter((c) => c.item_id !== id);
  d.board_messages = (d.board_messages ?? []).filter((m) => !chats.includes(m.chat_id));
  await save(d);
}

export const nextBump = (i: BoardItem) => Date.parse(i.rank_at) + BUMP_DAYS * 86400_000;
/** Поднять в ленте бесплатно — раз в 7 дней. */
export async function bumpBoardItem(i: BoardItem): Promise<boolean> {
  if (i.status !== "published" || Date.now() < nextBump(i)) return false;
  await updateBoardItem(i.id, { rank_at: now() });
  return true;
}

export async function countBoard(id: string, field: "views" | "contacts"): Promise<void> {
  const sb = supabase();
  if (sb) {
    await sb.rpc("board_bump", { iid: id, field });
    return;
  }
  const d = await local();
  d.board_items = (d.board_items ?? []).map((i) => (i.id === id ? { ...i, [field]: i[field] + 1 } : i));
  await save(d);
}

export async function adminBoard(status?: string): Promise<BoardItem[]> {
  const sb = supabase();
  if (sb) {
    let q = sb.from("board_items").select("*");
    if (status) q = q.eq("status", status);
    const r = await q.order("created_at", { ascending: false }).limit(300);
    return r.error ? [] : (r.data as BoardItem[]).map(norm);
  }
  return ((await local()).board_items ?? []).filter((i) => !status || i.status === status);
}

/** Истёк срок → архив; за 3 дня до конца — предупредить один раз. */
export async function boardToExpire(): Promise<{ expired: BoardItem[]; soon: BoardItem[] }> {
  const soonAt = new Date(Date.now() + 3 * 86400_000).toISOString();
  const sb = supabase();
  let pub: BoardItem[];
  if (sb) {
    const r = await sb.from("board_items").select("*").eq("status", "published").lt("expires_at", soonAt).limit(500);
    pub = r.error ? [] : (r.data as BoardItem[]).map(norm);
  } else pub = ((await local()).board_items ?? []).filter((i) => i.status === "published" && (i.expires_at ?? "9") < soonAt);
  const over = (i: BoardItem) => !!i.expires_at && Date.parse(i.expires_at) < Date.now();
  return { expired: pub.filter(over), soon: pub.filter((i) => !over(i) && !i.expire_warned_at) };
}

/* ---------- переписка ---------- */

export async function openChat(item: BoardItem, buyer: { chatId: number; name: string }): Promise<BoardChat> {
  const sb = supabase();
  const row: BoardChat = { id: randomUUID(), code: randomBytes(5).toString("hex"), item_id: item.id, buyer_chat_id: buyer.chatId, seller_chat_id: item.owner_chat_id, buyer_name: buyer.name || null, seller_name: item.contact_name, last_text: null, last_at: now(), buyer_unread: 0, seller_unread: 0, created_at: now() };
  if (sb) {
    const find = () => sb.from("board_chats").select("*").eq("item_id", item.id).eq("buyer_chat_id", buyer.chatId).maybeSingle();
    const old = await find();
    if (old.data) return old.data as BoardChat;
    const r = await sb.from("board_chats").insert(row).select("*").single();
    if (!r.error) return r.data as BoardChat;
    // два нажатия подряд: чат уже создан соседним запросом
    const again = await find();
    if (again.data) return again.data as BoardChat;
    throw new Error(r.error.message);
  }
  const d = await local();
  const old = (d.board_chats ?? []).find((c) => c.item_id === item.id && c.buyer_chat_id === buyer.chatId);
  if (old) return old;
  d.board_chats = [row, ...(d.board_chats ?? [])];
  await save(d);
  return row;
}

export async function getChat(key: { id: string } | { code: string }): Promise<BoardChat | null> {
  const [col, val] = "id" in key ? (["id", key.id] as const) : (["code", key.code] as const);
  if (col === "id" ? !UUID.test(val) : !/^[0-9a-f]{10}$/.test(val)) return null;
  const sb = supabase();
  if (sb) {
    const r = await sb.from("board_chats").select("*").eq(col, val).maybeSingle();
    return r.error ? null : ((r.data as BoardChat) ?? null);
  }
  return ((await local()).board_chats ?? []).find((c) => c[col] === val) ?? null;
}

/** Чаты человека, где уже есть сообщения. */
export async function chatsOf(chatId: number): Promise<BoardChat[]> {
  const sb = supabase();
  if (sb) {
    const r = await sb.from("board_chats").select("*").or(`buyer_chat_id.eq.${Math.trunc(chatId)},seller_chat_id.eq.${Math.trunc(chatId)}`).not("last_text", "is", null).order("last_at", { ascending: false }).limit(200);
    return r.error ? [] : (r.data as BoardChat[]);
  }
  return ((await local()).board_chats ?? []).filter((c) => c.last_text && (c.buyer_chat_id === chatId || c.seller_chat_id === chatId)).sort((a, b) => b.last_at.localeCompare(a.last_at));
}

export async function messagesOf(chatId: string): Promise<BoardMessage[]> {
  const sb = supabase();
  if (sb) {
    // последние 300, показываем по порядку
    const r = await sb.from("board_messages").select("*").eq("chat_id", chatId).order("id", { ascending: false }).limit(300);
    return r.error ? [] : (r.data as BoardMessage[]).reverse();
  }
  return ((await local()).board_messages ?? []).filter((m) => m.chat_id === chatId).sort((a, b) => a.id - b.id);
}

export async function addMessage(c: BoardChat, side: "buyer" | "seller", text: string): Promise<void> {
  const t = now();
  const patch = { last_text: text.slice(0, 200), last_at: t, ...(side === "buyer" ? { seller_unread: c.seller_unread + 1 } : { buyer_unread: c.buyer_unread + 1 }) };
  const sb = supabase();
  if (sb) {
    const r = await sb.from("board_messages").insert({ chat_id: c.id, side, text });
    if (r.error) throw new Error(r.error.message);
    await sb.from("board_chats").update(patch).eq("id", c.id);
    return;
  }
  const d = await local();
  const id = Math.max(0, ...(d.board_messages ?? []).map((m) => m.id)) + 1;
  d.board_messages = [...(d.board_messages ?? []), { id, chat_id: c.id, side, text, created_at: t }];
  d.board_chats = (d.board_chats ?? []).map((x) => (x.id === c.id ? { ...x, ...patch } : x));
  await save(d);
}

export async function markRead(c: BoardChat, side: "buyer" | "seller"): Promise<void> {
  if (!(side === "buyer" ? c.buyer_unread : c.seller_unread)) return;
  const patch = side === "buyer" ? { buyer_unread: 0 } : { seller_unread: 0 };
  const sb = supabase();
  if (sb) {
    await sb.from("board_chats").update(patch).eq("id", c.id);
    return;
  }
  const d = await local();
  d.board_chats = (d.board_chats ?? []).map((x) => (x.id === c.id ? { ...x, ...patch } : x));
  await save(d);
}

/* ---------- сохранённые поиски ---------- */

export async function boardAlerts(chatId?: number): Promise<BoardAlert[]> {
  const sb = supabase();
  if (sb) {
    let q = sb.from("board_alerts").select("*");
    if (chatId != null) q = q.eq("chat_id", chatId);
    const r = await q.order("created_at", { ascending: false }).limit(5000);
    return r.error ? [] : (r.data as BoardAlert[]);
  }
  return ((await local()).board_alerts ?? []).filter((a) => chatId == null || a.chat_id === chatId);
}

export async function saveBoardAlert(chatId: number, query: BoardFilter, label: string): Promise<"ok" | "exists" | "limit"> {
  const mine = await boardAlerts(chatId);
  if (mine.some((a) => a.label === label)) return "exists";
  if (mine.length >= 20) return "limit";
  const row: BoardAlert = { id: randomUUID(), chat_id: chatId, query, label, created_at: now() };
  const sb = supabase();
  if (sb) {
    const r = await sb.from("board_alerts").insert(row);
    if (r.error) throw new Error(r.error.message);
    return "ok";
  }
  const d = await local();
  d.board_alerts = [row, ...(d.board_alerts ?? [])];
  await save(d);
  return "ok";
}

export async function deleteBoardAlert(chatId: number, id: string): Promise<void> {
  if (!UUID.test(id)) return;
  const sb = supabase();
  if (sb) {
    await sb.from("board_alerts").delete().eq("id", id).eq("chat_id", chatId);
    return;
  }
  const d = await local();
  d.board_alerts = (d.board_alerts ?? []).filter((a) => !(a.id === id && a.chat_id === chatId));
  await save(d);
}

/** Доска наполнилась настолько, что её можно отдавать в поиск. */
export async function boardIndexable(): Promise<boolean> {
  if (!BOARD_OPEN) return false;
  const n = await boardCounts().catch(() => ({}) as Record<string, number>);
  return BOARD_CATS.reduce((x, c) => x + (n[c.id] ?? 0), 0) >= BOARD_INDEX_MIN;
}
