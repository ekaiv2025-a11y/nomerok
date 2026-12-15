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

export type InboxRow = { id: number; created_at: string; chat_id: number; name: string; username: string | null; master_id: string | null; text: string };

export async function feedbackSince(days: number): Promise<{ inbox: InboxRow[]; actions: Record<string, number> }> {
  const sb = supabase();
  if (!sb) return { inbox: [], actions: {} };
  const since = new Date(Date.now() - days * 86400_000).toISOString();
  const [a, b] = await Promise.all([
    sb.from("bot_inbox").select("*").gte("created_at", since).order("created_at", { ascending: false }).limit(300),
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
