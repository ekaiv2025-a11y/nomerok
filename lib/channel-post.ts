import "server-only";
import { journalArticles } from "./journal";
import { supabase } from "./db";
import { escapeHtml, tg } from "./telegram";
import { SITE_URL, TG_CHANNEL } from "./site";

/*
 * Автопостинг в канал NomerOk: новые статьи журнала (не новости) — не больше 2 в день, каждая один раз.
 * Бот должен быть администратором канала с правом публиковать. Канал задаётся TG_CHANNEL (lib/site.ts).
 */
const SINCE = "2026-12-01"; // старые статьи в канал не выкладываем — только новые
const PER_DAY = 2;
const ENABLED = false; // на паузе: решаем, что публиковать в @nomerok_ge

export async function runChannelPosts(): Promise<number> {
  const sb = supabase();
  if (!ENABLED || !TG_CHANNEL || !sb) return 0;
  const list = (await journalArticles().catch(() => [])).filter((a) => a.rubric !== "news" && a.date >= SINCE).sort((a, b) => a.date.localeCompare(b.date));
  let posted = 0;
  for (const a of list) {
    if (posted >= PER_DAY) break;
    const key = `chpost:${a.slug}`;
    if ((await sb.from("_nm_once").select("key").eq("key", key).maybeSingle()).data) continue;
    const url = `${SITE_URL}/ru/guide/${a.slug}`;
    const caption = `<b>${escapeHtml(a.h1)}</b>\n\n${escapeHtml(a.description).slice(0, 700)}\n\n👉 <a href="${url}">Читать на NomerOk</a>`;
    const photo = a.cover ? (a.cover.startsWith("http") ? a.cover : `${SITE_URL}${a.cover}`) : null;
    const markup = { inline_keyboard: [[{ text: "📖 Читать статью", url }], [{ text: "🔎 Найти специалиста", url: `${SITE_URL}/ru/request` }]] };
    const r = photo
      ? await tg("sendPhoto", { chat_id: `@${TG_CHANNEL}`, photo, caption, parse_mode: "HTML", reply_markup: markup })
      : await tg("sendMessage", { chat_id: `@${TG_CHANNEL}`, text: caption, parse_mode: "HTML", reply_markup: markup });
    if (!r) break; // нет прав в канале или ошибка — попробуем завтра
    await sb.from("_nm_once").insert({ key });
    posted++;
  }
  return posted;
}
