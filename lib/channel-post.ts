import "server-only";
import { curOf, money } from "./money";
import { journalArticles } from "./journal";
import { adminListMasters, supabase } from "./db";
import { escapeHtml, tg } from "./telegram";
import { SITE_URL, TG_CHANNEL } from "./site";
import { categoryLabel } from "./categories";
import { cityIn } from "./cities";
import { REMINDERS } from "./reminders";
import { seoCategoryIds } from "./seo-categories";

/*
 * Канал NomerOk (@TG_CHANNEL). Бот сам публикует рубрики, 2–3 поста в неделю:
 *  — понедельник: новые специалисты за неделю (если они есть);
 *  — четверг: «Сколько стоит» — цены из таблицы одной статьи;
 *  — сезонное: в день напоминания по дому (кондиционер, котёл…), раз в год;
 *  — второй вторник месяца: опрос.
 * Новости о функциях публикует админ из «Рассылки» (postToChannel).
 * Пишем только если @TG_CHANNEL — именно канал и бот в нём админ.
 */

type Btn = { text: string; url: string };
const esc = (s: string) => escapeHtml(s.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1"));

async function once(key: string): Promise<boolean> {
  const sb = supabase();
  if (!sb) return false;
  return !(await sb.from("_nm_once").select("key").eq("key", key).maybeSingle()).data;
}
const mark = (key: string) => supabase()?.from("_nm_once").insert({ key });

let channelOk: boolean | null = null;
async function isChannel(): Promise<boolean> {
  if (!TG_CHANNEL) return false;
  if (channelOk == null) channelOk = (await tg<{ type: string }>("getChat", { chat_id: `@${TG_CHANNEL}` }))?.type === "channel";
  return channelOk;
}

/** Опубликовать пост в канале (текст или картинка с подписью). true — получилось. */
export async function postToChannel(html: string, buttons: Btn[][] = [], photo?: string | null): Promise<boolean> {
  if (!(await isChannel())) return false;
  const reply_markup = buttons.length ? { inline_keyboard: buttons } : undefined;
  const chat_id = `@${TG_CHANNEL}`;
  const r = photo
    ? await tg("sendPhoto", { chat_id, photo, caption: html.slice(0, 1024), parse_mode: "HTML", reply_markup })
    : await tg("sendMessage", { chat_id, text: html, parse_mode: "HTML", reply_markup, link_preview_options: { is_disabled: true } });
  return !!r;
}

/** Запомнить, когда анкету опубликовали впервые (для «Новые специалисты недели»). */
export async function rememberPublished(masterId: string) {
  await supabase()?.from("_nm_once").insert({ key: `pub:${masterId}` });
}

// —— понедельник: новые специалисты ——
async function newMastersPost(week: string): Promise<boolean> {
  const sb = supabase();
  const key = `chnew:${week}`;
  if (!sb || !(await once(key))) return false;
  const since = new Date(Date.now() - 7 * 86400_000).toISOString();
  const q = await sb.from("_nm_once").select("key").like("key", "pub:%").gte("done_at", since).limit(200);
  const ids = new Set((q.data ?? []).map((x: { key: string }) => x.key.slice(4)));
  // новые = впервые опубликованы за неделю или добавлены за неделю
  const list = (await adminListMasters()).filter((m) => (ids.has(m.id) || m.created_at >= since) && m.status === "published" && !m.archived_at && !m.slug.startsWith("demo-") && !m.imported_at);
  if (!list.length) return false;
  const lines = list.slice(0, 15).map((m) => {
    const price = m.price_from ? ` · от ${money(m.price_from, curOf(m))}` : "";
    return `• <a href="${SITE_URL}/ru/master/${m.slug}">${esc(m.name)}</a> — ${esc(categoryLabel(m.category, "ru").toLowerCase())} ${cityIn(m.city ?? "batumi", "ru")}${price}`;
  });
  const more = list.length > 15 ? `\n…и ещё ${list.length - 15}` : "";
  const html = `🆕 <b>Новые специалисты на NomerOk за неделю</b>\n\n${lines.join("\n")}${more}\n\nКонтакты — на странице специалиста, пишите напрямую.`;
  const ok = await postToChannel(html, [[{ text: "🔎 Все специалисты", url: `${SITE_URL}/ru` }], [{ text: "➕ Разместить свою анкету", url: `${SITE_URL}/ru/join` }]]);
  if (ok) await mark(key);
  return ok;
}

// —— четверг: «Сколько стоит» ——
async function pricePost(): Promise<boolean> {
  const pages = new Set(seoCategoryIds());
  const arts = (await journalArticles().catch(() => [])).filter((a) => a.city === "batumi" || a.city === "tbilisi").sort((a, b) => b.date.localeCompare(a.date));
  for (const a of arts) {
    const t = a.body.find((b) => "table" in b);
    if (!t || !("table" in t) || t.table.rows.length < 2) continue;
    const key = `chprice:${a.slug}`;
    if (!(await once(key))) continue;
    const checked = t.table.caption?.match(/[Пп]роверено\s+(\d{1,2}\s+[а-яё]+\s+\d{4})/)?.[1];
    const rows = t.table.rows.slice(0, 7).map((r) => `• ${esc(r[0]).slice(0, 70)} — <b>${esc(r[1] ?? "").slice(0, 40)}</b>`);
    const topic = a.h1.split(/[:—]/)[0].trim();
    const note = checked ? `Цены из открытых прайсов, проверено ${checked}.` : "Цены из открытых прайсов.";
    const html = `💰 <b>Сколько стоит: ${esc(topic)}</b>\n\n${rows.join("\n")}\n\n${note} Точную сумму уточняйте у исполнителя.`;
    const url = `${SITE_URL}/ru/guide/${a.slug}`;
    const cat = a.body.map((b) => ("cta" in b ? b.cat : null)).find(Boolean) ?? a.cats?.[0] ?? null;
    const catUrl = cat ? (a.city === "batumi" && pages.has(cat) ? `${SITE_URL}/ru/services/${cat}` : `${SITE_URL}/ru?city=${a.city}&cat=${cat}#masters`) : `${SITE_URL}/ru/request`;
    const photo = a.cover ? (a.cover.startsWith("http") ? a.cover : `${SITE_URL}${a.cover}`) : null;
    const ok = await postToChannel(html, [[{ text: "📖 Все цены и советы", url }], [{ text: "🔎 Найти специалиста", url: catUrl }]], photo);
    if (ok) await mark(key);
    return ok;
  }
  return false;
}

// —— сезонное по дому ——
async function seasonPost(now: Date): Promise<boolean> {
  const y = now.getUTCFullYear();
  for (const r of REMINDERS) {
    if (r.month !== now.getUTCMonth() + 1 || now.getUTCDate() < r.day) continue;
    const key = `chseason:${r.id}:${y}`;
    if (!(await once(key))) continue;
    const html = `${r.emoji} <b>${esc(r.title.ru)}</b>\n\n${esc(r.text.ru)}`;
    const buttons: Btn[][] = [
      [{ text: "🔎 Найти мастера", url: `${SITE_URL}/ru?cat=${r.cat}#masters` }],
      [{ text: "🔔 Напоминать мне каждый год", url: `${SITE_URL}/api/tg-start?p=rem_${r.id}` }],
      ...(r.guide ? [[{ text: "📖 Подробнее", url: `${SITE_URL}/ru/guide/${r.guide}` }]] : []),
    ];
    const ok = await postToChannel(html, buttons);
    if (ok) await mark(key);
    return ok;
  }
  return false;
}

// —— опрос раз в месяц ——
type Poll = { id: string; month?: number; q: string; o: string[] };
export const POLLS: Poll[] = [
  { id: "heating", month: 12, q: "Чем вы отапливаете квартиру зимой?", o: ["Газовый котёл", "Кондиционер", "Электрообогреватель", "Другое"] },
  { id: "repair-plan", month: 1, q: "Планируете ремонт в этом году?", o: ["Мелкий, по мелочи", "Косметический", "Капитальный", "Не планирую"] },
  { id: "find", month: 2, q: "Как вы обычно ищете мастера?", o: ["Спрашиваю в чате дома", "Советуют знакомые", "Ищу в интернете", "В группах Telegram и Facebook"] },
  { id: "windows", month: 3, q: "Кто моет окна у вас дома?", o: ["Сами", "Заказываем клининг", "Обычно не моем"] },
  { id: "aircon", month: 4, q: "Сколько вы платили за чистку кондиционера (один блок)?", o: ["До 50 ₾", "50–80 ₾", "80–120 ₾", "Больше 120 ₾", "Ещё не чистили"] },
  { id: "choose", q: "Что для вас главное при выборе мастера?", o: ["Цена", "Отзывы", "Как быстро приедет", "Говорит на моём языке"] },
  { id: "lang", q: "На каком языке вам удобнее говорить с мастером?", o: ["Русский", "Грузинский", "Английский", "Неважно"] },
  { id: "cleaning", q: "Как часто вы заказываете уборку?", o: ["Каждую неделю", "Раз в месяц", "Перед праздниками", "Убираем сами"] },
];

async function pollPost(now: Date): Promise<boolean> {
  const month = `${now.getUTCFullYear()}-${now.getUTCMonth() + 1}`;
  if (!(await once(`chpollm:${month}`)) || !(await isChannel())) return false;
  const left: Poll[] = [];
  for (const p of POLLS) if (await once(`chpoll:${p.id}`)) left.push(p);
  const p = left.find((x) => x.month === now.getUTCMonth() + 1) ?? left.find((x) => !x.month);
  if (!p) return false;
  const r = await tg("sendPoll", { chat_id: `@${TG_CHANNEL}`, question: p.q, options: p.o.map((text) => ({ text })), is_anonymous: true });
  if (!r) return false;
  await mark(`chpoll:${p.id}`);
  await mark(`chpollm:${month}`);
  return true;
}

/** Ежедневный крон (11:00 по Тбилиси): публикует то, что положено по расписанию на сегодня. */
export async function runChannelPosts(now = new Date()): Promise<number> {
  if (!supabase() || !(await isChannel())) return 0;
  const day = now.getUTCDay(); // крон в 07:00 UTC — тот же день, что в Тбилиси
  const week = new Date(now.getTime() - ((day + 6) % 7) * 86400_000).toISOString().slice(0, 10);
  let n = 0;
  if (await seasonPost(now).catch(() => false)) n++;
  if (day === 1 && (await newMastersPost(week).catch(() => false))) n++;
  if (day === 4 && (await pricePost().catch(() => false))) n++;
  if (day === 2 && now.getUTCDate() >= 8 && now.getUTCDate() <= 14 && (await pollPost(now).catch(() => false))) n++;
  return n;
}
