import "server-only";
import { detectIntent } from "./search-intent";
import { cityInText, cityIn, isCity } from "./cities";
import { categoryPlural } from "./categories";
import { seoCategoryIds } from "./seo-categories";
import { supabase } from "./db";
import { escapeHtml, notifyAdmin, tg } from "./telegram";
import { SITE_URL } from "./site";
import type { Locale } from "./i18n/config";

/*
 * Бот NomerOk в чатах домов и ЖК (только если админ чата сам добавил бота).
 * Когда в чате спрашивают «посоветуйте сантехника», бот отвечает одной ссылкой на раздел и кнопкой заявки.
 * Чтобы не надоедать: одна тема — не чаще раза в 6 часов, не больше 6 ответов в день на чат;
 * админ чата выключает ответы командой /nomerok_off.
 */

type Chat = { id: number; type: string; title?: string };
type User = { id: number; is_bot?: boolean; username?: string; first_name?: string };
export type GroupMessage = { message_id: number; chat: Chat; from?: User; text?: string; caption?: string; forward_origin?: unknown; forward_from?: unknown; via_bot?: unknown; is_automatic_forward?: boolean; sender_chat?: unknown };

const ASK = /посоветуйте|подскажите|порекомендуйте|кто знает|кто может|у кого есть|есть ли у кого|ищу |ищем |нужен |нужна |нужно |нужны |требуется|где найти|где можно|дайте контакт|поделитесь контакт|ვინ იცის|მჭირდება|ვეძებ|მირჩიეთ|recommend|looking for|need a |anyone know|can someone suggest/i;
// объявления самих мастеров и реклама — не отвечаем
const OFFER = /предлагаю|предлагаем|выполню|выполняем|делаем|услуги от|звоните|пишите в лс|обращайтесь|скидк|акция|прайс|наш[аи]? компани|ვთავაზობ|we offer|our services/i;
const LINKY = /https?:\/\/|t\.me\/|www\.|@[a-z0-9_]{4,}/i;

const lng = (t: string): Locale => (/[Ⴀ-ჿ]/.test(t) ? "ka" : /[а-яё]/i.test(t) ? "ru" : "en");

async function once(key: string): Promise<boolean> {
  const sb = supabase();
  if (!sb) return false;
  const r = await sb.from("_nm_once").insert({ key });
  return !r.error;
}
async function has(key: string): Promise<boolean> {
  const sb = supabase();
  if (!sb) return true;
  return !!(await sb.from("_nm_once").select("key").eq("key", key).maybeSingle()).data;
}
async function countPrefix(prefix: string): Promise<number> {
  const sb = supabase();
  if (!sb) return 99;
  return (await sb.from("_nm_once").select("key", { count: "exact", head: true }).like("key", `${prefix}%`)).count ?? 0;
}

const T = {
  ru: {
    hello: "👋 Привет! Я бот каталога специалистов NomerOk.ge.\n\nКогда в чате спрашивают «посоветуйте сантехника, электрика, уборку…», я отвечаю одной ссылкой на специалистов с ценами, фото работ и отзывами. Рекламу не пишу, на одну тему отвечаю не чаще раза в несколько часов.\n\nЧтобы я видел вопросы, сделайте меня <b>администратором</b> чата — права давать не нужно.\nВыключить ответы: /nomerok_off · включить: /nomerok_on (только админы чата).",
    reply: (what: string) => `🔎 ${what} на NomerOk — с ценами, фото работ и отзывами. Можно выбрать самому или оставить заявку — свободные специалисты напишут сами.`,
    see: "🔎 Посмотреть специалистов", req: "📝 Оставить заявку", off: "🔕 Готово: больше не отвечаю в этом чате. Включить снова: /nomerok_on", on: "✅ Включено: буду подсказывать специалистов, когда о них спрашивают.", notAdmin: "Это может сделать только администратор чата.",
  },
  en: {
    hello: "👋 Hi! I'm the NomerOk.ge specialists catalog bot.\n\nWhen someone here asks “can anyone recommend a plumber, electrician, cleaner…”, I reply with one link to specialists with prices, photos and reviews. No ads, and no more than once every few hours per topic.\n\nTo see questions, make me a chat <b>admin</b> — no permissions needed.\nTurn off: /nomerok_off · turn on: /nomerok_on (chat admins only).",
    reply: (what: string) => `🔎 ${what} on NomerOk — with prices, work photos and reviews. Pick one yourself or leave a request — available specialists will message you.`,
    see: "🔎 See specialists", req: "📝 Leave a request", off: "🔕 Done: I won't reply in this chat. Turn on again: /nomerok_on", on: "✅ On: I'll suggest specialists when people ask.", notAdmin: "Only chat admins can do this.",
  },
  ka: {
    hello: "👋 გამარჯობა! მე ვარ NomerOk.ge-ს სპეციალისტების კატალოგის ბოტი.\n\nროცა ჩატში კითხულობენ „ვინ იცის კარგი სანტექნიკოსი, ელექტრიკოსი…“, ვპასუხობ ერთი ბმულით სპეციალისტებზე ფასებით, ფოტოებით და შეფასებებით. რეკლამას არ ვწერ.\n\nკითხვები რომ დავინახო, გამხადეთ ჩატის <b>ადმინისტრატორი</b> — უფლებები საჭირო არ არის.\nგამორთვა: /nomerok_off · ჩართვა: /nomerok_on (მხოლოდ ადმინები).",
    reply: (what: string) => `🔎 ${what} NomerOk-ზე — ფასებით, ნამუშევრების ფოტოებით და შეფასებებით. აირჩიეთ თავად ან დატოვეთ განაცხადი.`,
    see: "🔎 სპეციალისტები", req: "📝 განაცხადის დატოვება", off: "🔕 გამოვრთე: ამ ჩატში აღარ ვპასუხობ. ჩართვა: /nomerok_on", on: "✅ ჩართულია.", notAdmin: "ამის გაკეთება მხოლოდ ჩატის ადმინისტრატორს შეუძლია.",
  },
} as const;

/** Бота добавили в группу или удалили из неё. */
export async function onGroupMembership(u: { chat: Chat; from: User; new_chat_member: { status: string } }) {
  const st = u.new_chat_member.status;
  const title = escapeHtml(u.chat.title ?? String(u.chat.id));
  const who = u.from.username ? `@${escapeHtml(u.from.username)}` : escapeHtml(u.from.first_name ?? String(u.from.id));
  if (st === "left" || st === "kicked") {
    await notifyAdmin(`🤖 Бота убрали из чата «${title}» (${who})`, { silent: true }).catch(() => null);
    return;
  }
  if (st === "member" || st === "administrator") {
    // приветствие — один раз на чат
    if (await once(`grphello:${u.chat.id}`)) {
      const l = lng(u.chat.title ?? "") === "ka" ? "ka" : "ru";
      await tg("sendMessage", { chat_id: u.chat.id, text: T[l].hello, parse_mode: "HTML", disable_web_page_preview: true });
      await notifyAdmin(`🤖 Бота добавили в чат «${title}» — добавил ${who}${st === "administrator" ? ", сразу админом" : " (пока не админ — вопросы не видит)"}`).catch(() => null);
    }
  }
}

async function isChatAdmin(chatId: number, userId: number): Promise<boolean> {
  const r = await tg<{ status: string }>("getChatMember", { chat_id: chatId, user_id: userId });
  return r?.status === "creator" || r?.status === "administrator";
}

/** Сообщение в группе: команды вкл/выкл и ответ на «посоветуйте мастера». */
export async function onGroupMessage(msg: GroupMessage) {
  const text = (msg.text ?? msg.caption ?? "").trim();
  const from = msg.from;
  // посты канала, которые Telegram сам пересылает в группу обсуждения, и сообщения от имени каналов — не трогаем
  if (!text || !from || from.is_bot || msg.is_automatic_forward || msg.sender_chat || from.id === 777000) return;
  const chatId = msg.chat.id;
  const cmd = text.split(/\s+/)[0].toLowerCase().replace(/@.*$/, "");
  if (cmd === "/nomerok_off" || cmd === "/nomerok_on") {
    const l = lng(text);
    if (!(await isChatAdmin(chatId, from.id))) return void (await tg("sendMessage", { chat_id: chatId, text: T[l].notAdmin, reply_to_message_id: msg.message_id }));
    const sb = supabase();
    if (cmd === "/nomerok_off") await sb?.from("_nm_once").insert({ key: `grpoff:${chatId}` });
    else await sb?.from("_nm_once").delete().eq("key", `grpoff:${chatId}`);
    return void (await tg("sendMessage", { chat_id: chatId, text: cmd === "/nomerok_off" ? T[l].off : T[l].on, reply_to_message_id: msg.message_id }));
  }
  if (text.startsWith("/")) return;
  if (msg.forward_origin || msg.forward_from || msg.via_bot) return;
  if (text.length < 8 || text.length > 400 || !ASK.test(text) || OFFER.test(text) || LINKY.test(text)) return;
  const cat = detectIntent(text)[0]?.cat;
  if (!cat || cat === "other") return;
  if (await has(`grpoff:${chatId}`)) return;

  // не чаще раза в 6 часов на одну тему и не больше 6 ответов в день на чат
  const day = new Date().toISOString().slice(0, 10);
  if ((await countPrefix(`grpday:${chatId}:${day}:`)) >= 6) return;
  if (!(await once(`grpcat:${chatId}:${cat}:${Math.floor(Date.now() / (6 * 3600_000))}`))) return;
  await once(`grpday:${chatId}:${day}:${msg.message_id}`);

  const l = lng(text);
  const cityRaw = cityInText(text) ?? cityInText(msg.chat.title ?? "");
  const city = cityRaw && isCity(cityRaw) ? cityRaw : null;
  const what = `${categoryPlural(cat, l)}${city ? ` ${cityIn(city, l)}` : ""}`;
  const see = city && city !== "batumi" ? `${SITE_URL}/${l}?city=${city}&cat=${cat}#masters` : seoCategoryIds().includes(cat) ? `${SITE_URL}/${l}/services/${cat}${city ? `?city=${city}` : ""}` : `${SITE_URL}/${l}?cat=${cat}#masters`;
  const req = `${SITE_URL}/${l}/request?category=${cat}${city ? `&city=${city}` : ""}`;
  await tg("sendMessage", {
    chat_id: chatId,
    text: T[l].reply(what),
    reply_to_message_id: msg.message_id,
    disable_notification: true,
    disable_web_page_preview: true,
    reply_markup: { inline_keyboard: [[{ text: T[l].see, url: see }], [{ text: T[l].req, url: req }]] },
  });
}
