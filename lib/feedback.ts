import "server-only";
import { supabase } from "./db";

/*
 * Обратная связь от бота: ответы людей (bot_inbox) и действия после рассылок (funnel_events, funnel = "bot").
 * Показываем в админке «📥 Отклики».
 */

export async function saveInbox(row: { chat_id: number; name: string; username: string | null; master_id: string | null; text: string }) {
  await supabase()?.from("bot_inbox").insert({ ...row, text: row.text.slice(0, 4000) });
}

/** Действие в боте: включил/выключил заявки, /free, /pause, отписка от новостей… */
export async function botAction(chatId: number, a: string) {
  await supabase()?.from("funnel_events").insert({ visitor: `tg:${chatId}`, sid: "bot", ev: "click", funnel: "bot", props: { a } });
}

export type InboxRow = { id: number; created_at: string; chat_id: number; name: string; username: string | null; master_id: string | null; text: string; direction?: "in" | "out" };

/** Наше сообщение человеку (из админки или ответом в Telegram) — чтобы в админке была видна вся переписка. */
export async function saveOutbox(row: { chat_id: number; master_id: string | null; text: string }) {
  await supabase()?.from("bot_inbox").insert({ ...row, name: "NomerOk", username: null, direction: "out", text: row.text.slice(0, 4000) });
}

/** Переписка с одним человеком: от старых к новым. */
export async function threadOf(chatId: number, limit = 200): Promise<InboxRow[]> {
  const sb = supabase();
  if (!sb) return [];
  const r = await sb.from("bot_inbox").select("*").eq("chat_id", chatId).order("created_at", { ascending: false }).limit(limit);
  return ((r.data ?? []) as InboxRow[]).reverse();
}

// До этого момента наши ответы не сохранялись — по старым диалогам не знаем, ответили ли мы, и «ждёт ответа» не ставим
const TRACK_FROM = "2026-12-16T08:30:00Z";

export type Dialog = { chat_id: number; last: InboxRow; name: string; username: string | null; master_id: string | null; waiting: boolean; count: number };

/** Последние диалоги: по одному на человека, свежие сверху. waiting — последним написал человек, мы ещё не ответили. */
export async function recentDialogs(limit = 80): Promise<Dialog[]> {
  const sb = supabase();
  if (!sb) return [];
  const r = await sb.from("bot_inbox").select("*").order("created_at", { ascending: false }).limit(2000);
  const by = new Map<number, Dialog>();
  for (const x of (r.data ?? []) as InboxRow[]) {
    const d = by.get(x.chat_id);
    if (!d) {
      by.set(x.chat_id, { chat_id: x.chat_id, last: x, name: x.direction === "out" ? "" : x.name, username: x.direction === "out" ? null : x.username, master_id: x.master_id, waiting: x.direction !== "out" && x.created_at >= TRACK_FROM, count: 1 });
      continue;
    }
    d.count++;
    if (!d.name && x.direction !== "out") {
      d.name = x.name;
      d.username = x.username;
    }
    if (!d.master_id && x.master_id) d.master_id = x.master_id;
  }
  return [...by.values()].slice(0, limit);
}

export async function feedbackSince(days: number): Promise<{ inbox: InboxRow[]; actions: Record<string, number> }> {
  const sb = supabase();
  if (!sb) return { inbox: [], actions: {} };
  const since = new Date(Date.now() - days * 86400_000).toISOString();
  const [a, b] = await Promise.all([
    sb.from("bot_inbox").select("*").neq("direction", "out").gte("created_at", since).order("created_at", { ascending: false }).limit(300),
    sb.from("funnel_events").select("visitor, props").eq("funnel", "bot").gte("created_at", since).limit(10000),
  ]);
  // считаем людей, а не нажатия: один человек, нажавший дважды, — один
  const seen = new Map<string, Set<string>>();
  for (const r of (b.data ?? []) as { visitor: string; props: { a?: string } | null }[]) {
    const k = r.props?.a;
    if (!k) continue;
    if (!seen.has(k)) seen.set(k, new Set());
    seen.get(k)!.add(r.visitor);
  }
  const actions: Record<string, number> = {};
  for (const [k, v] of seen) actions[k] = v.size;
  return { inbox: (a.data ?? []) as InboxRow[], actions };
}
