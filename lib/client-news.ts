import "server-only";
import { adminListMasters, supabase } from "./db";
import { sendTo } from "./telegram";

/*
 * Новости NomerOk клиентам в Telegram (админка → «Рассылка»).
 * Клиенты — все, кто пользовался ботом как клиент: заявки, отзывы, избранное, напоминания, «сообщить о новых», объявления.
 * Специалистам эта рассылка не уходит (у них своя). Под каждым сообщением — «🔕 Не присылать новости».
 */

const OFF = "newsoff:";

export async function setNewsOptout(chatId: number, off: boolean) {
  const sb = supabase();
  if (!sb) return;
  if (off) await sb.from("_nm_once").insert({ key: `${OFF}${chatId}` });
  else await sb.from("_nm_once").delete().eq("key", `${OFF}${chatId}`);
}

export async function clientAudience(): Promise<number[]> {
  const sb = supabase();
  if (!sb) return [];
  const pick = async (table: string, col: string): Promise<number[]> => {
    const r = await sb.from(table).select(col).not(col, "is", null).limit(10000);
    return r.error ? [] : (r.data as unknown as Record<string, number | string | null>[]).map((x) => Number(x[col]));
  };
  const lists = await Promise.all([
    pick("requests", "client_tg_chat_id"),
    pick("reviews", "author_chat_id"),
    pick("client_favs", "chat_id"),
    pick("client_reminders", "chat_id"),
    pick("category_alerts", "chat_id"),
    pick("listings", "owner_chat_id"),
  ]);
  const masters = new Set((await adminListMasters()).map((m) => Number(m.tg_chat_id)).filter(Boolean));
  const off = await sb.from("_nm_once").select("key").like("key", `${OFF}%`).limit(10000);
  const offSet = new Set((off.data ?? []).map((x: { key: string }) => Number(x.key.slice(OFF.length))));
  const all = new Set<number>();
  // только личные чаты Telegram (положительные id); вход по почте — не сюда
  for (const l of lists) for (const c of l) if (c > 0 && !masters.has(c) && !offSet.has(c)) all.add(c);
  return [...all].sort((a, b) => a - b);
}

const BTN = [[{ text: "🔕 Не присылать новости", callback_data: "nws:0" }]];

/** Отправить порцию: с from-го, не больше batch. next — с какого продолжать (null — всем отправлено). */
export async function broadcastClientNews(html: string, from: number, batch = 150): Promise<{ sent: number; failed: number; total: number; next: number | null }> {
  const list = await clientAudience();
  const part = list.slice(from, from + batch);
  let sent = 0;
  let failed = 0;
  for (const chat of part) {
    const ok = await sendTo(chat, html, BTN).catch(() => null);
    if (ok) sent++;
    else failed++;
    await new Promise((r) => setTimeout(r, 60)); // не больше ~15 сообщений в секунду
  }
  const next = from + batch < list.length ? from + batch : null;
  return { sent, failed, total: list.length, next };
}
