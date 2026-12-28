import "server-only";
import { curOf, money } from "./money";
import { cityLabel } from "./cities";
import { isFakePhone } from "./validation";
import {
  canGetRequests,
  revealContacts,
  addResponse,
  adminGetMaster,
  adminUpdateMaster,
  countResponses,
  createLoginToken,
  getMasterByLinkToken,
  getMastersByChatId,
  findMasterByPhone,
  findMasterByUsername,
  uploadPhoto,
  getRequest,
  getRequestByLinkToken,
  hasResponse,
  listMastersForRequests,
  updateRequest,
  adminListResponses,
  adminListMasters,
  touchActive,
  listPublishedMasters,
  supabase,
  MISSED_DIRECT_LIMIT,
} from "./db";
import { daysFromToday, formatDay, isAwayNow, servesCategory, todayTbilisi } from "./availability";
import { hasReviewFrom, listRequestsForDirectCheck, listRequestsForFollowup, listStaleWithoutTg } from "./reviews-db";
import { isBlockedPhone, spamReasons } from "./spam";
import { reviewToken } from "./signed";
import { clientLoginToken } from "./client-auth";
import { sub } from "./sub-text";
import { cleanSlots, freeDay, is247, slotLabel, todayTbilisiStr } from "./slots";
import { isUrgent } from "./request-hints";
import type { Review } from "./types";
import { botDict } from "./i18n/bot";
import { categoryLabel, categoryPlural } from "./categories";
import { seoCategoryIds } from "./seo-categories";
import { catalogCount } from "./gaps";
import { formatPhone, normalizePhone, normalizeTelegram, telegramLink } from "./phone";
import { profileSteps } from "./profile";
import { getDict } from "./i18n";
import { SITE_NAME, SITE_URL } from "./site";
import { downloadTelegramFile, escapeHtml, notifyAdmin, sendTo, telegramChatId, tg, webhookSecret, replyHint } from "./telegram";
import { makeJoinToken } from "./join-token";
import { INVITE_TEXT, INVITE_UI, inviteLink, inviteShareUrl } from "./invite";
import { mediaGroup } from "./request-media";
import type { ClientRequest, Master, MasterStatus } from "./types";

/** Сколько специалистов могут откликнуться на одну общую заявку. */
export const MAX_RESPONSES = 3;

const esc = escapeHtml;

function siteUrl(): string {
  return SITE_URL;
}

/* ---------- рассылка заявки специалистам ---------- */

/** Отправляет заявку подходящим специалистам в Telegram. Возвращает, скольким отправлено. */
export async function distributeRequest(r: ClientRequest, exclude: Set<string> = new Set()): Promise<number> {
  let targets: Master[] = [];
  if (r.master_id) {
    const m = await adminGetMaster(r.master_id);
    if (m && m.status === "published" && m.tg_chat_id && canGetRequests(m)) targets = [m];
  } else {
    targets = await listMastersForRequests(r.category, r.city ?? "batumi");
  }
  targets = targets.filter((m) => !exclude.has(m.id));
  // Срочная заявка («нужно сегодня»): первыми получают те, у кого сегодня есть свободное время
  const urgent = isUrgent(r);
  // затем — те, кто работает круглосуточно
  const prio = (m: { slots?: unknown; work_hours?: string | null }) => (freeDay(cleanSlots(m.slots as never)) === "today" ? 2 : 0) + (is247(m.work_hours) ? 1 : 0);
  if (urgent) targets = [...targets].sort((a, b) => prio(b) - prio(a));
  let sent = 0;
  for (const m of targets) {
    const b = botDict(m.lang);
    const base = r.master_id
      ? b.directRequest(descWithBuilding(r), esc(r.when_text))
      : b.newRequest(esc(categoryLabel(r.category, m.lang)), descWithBuilding(r), esc(r.when_text));
    const text = urgent ? `${URGENT_T[m.lang] ?? URGENT_T.ru}\n${base}` : base;
    if (r.photos?.length) await sendRequestMedia(m.tg_chat_id!, r.photos);
    const ok = await sendTo(m.tg_chat_id!, text, [[{ text: b.btnTake, callback_data: `take:${r.id}` }], [{ text: SPAM_BTN[m.lang] ?? SPAM_BTN.ru, callback_data: `spam:${r.id}` }]]);
    if (ok) sent++;
  }
  if (sent > 0) await updateRequest(r.id, { sent_count: (exclude.size ? r.sent_count ?? 0 : 0) + sent, status: "sent" });
  return sent;
}

/** Фото и видео заявки: альбомом, если файлов несколько. Видео, которое Telegram не взял по ссылке, — отправляем ссылкой. */
export async function sendRequestMedia(chat: number, urls: string[]) {
  const media = mediaGroup(urls);
  if (!media.length) return;
  const one = media[0];
  const ok =
    media.length === 1
      ? await tg(one.type === "video" ? "sendVideo" : "sendPhoto", { chat_id: chat, [one.type]: one.media, ...(one.type === "video" ? { supports_streaming: true } : {}) }).catch(() => null)
      : await tg("sendMediaGroup", { chat_id: chat, media }).catch(() => null);
  if (ok) return;
  const photos = media.filter((x) => x.type === "photo");
  if (photos.length > 1) await tg("sendMediaGroup", { chat_id: chat, media: photos }).catch(() => null);
  else if (photos.length === 1) await tg("sendPhoto", { chat_id: chat, photo: photos[0].media }).catch(() => null);
  const vids = media.filter((x) => x.type === "video");
  if (vids.length) await sendTo(chat, vids.map((v) => `🎥 Видео к заявке: ${v.media}`).join("\n")).catch(() => null);
}

const URGENT_T: Record<string, string> = { ru: "🔥 <b>Срочно — нужно сегодня</b>", en: "🔥 <b>Urgent — needed today</b>", ka: "🔥 <b>სასწრაფოა — დღესვე</b>" };

/** Админ выбрал конкретных специалистов: отправляем им заявку (любой раздел). Возвращает имена, кому ушло. */
export async function sendRequestToChosen(r: ClientRequest, ms: Master[]): Promise<string[]> {
  const done: string[] = [];
  for (const m of ms) {
    if (!m.tg_chat_id) continue;
    const b = botDict(m.lang);
    if (r.photos?.length) await sendRequestMedia(m.tg_chat_id!, r.photos);
    const text = b.newRequest(esc(categoryLabel(r.category, m.lang)), descWithBuilding(r), esc(r.when_text));
    const ok = await sendTo(m.tg_chat_id, text, [[{ text: b.btnTake, callback_data: `take:${r.id}:a` }]]).catch(() => null);
    if (ok) done.push(m.name.split(" ")[0]);
  }
  if (done.length) await updateRequest(r.id, { sent_count: (r.sent_count ?? 0) + done.length, ...(r.status === "new" ? { status: "sent" as const } : {}) });
  return done;
}

/* ---------- уведомления специалисту о модерации ---------- */

function stepsText(m: Master): string {
  const b = botDict(m.lang);
  const { missing } = profileSteps(m);
  if (!missing.length) return b.approvedAllDone;
  return `${b.stepsIntro}\n${missing.map((s, i) => `${i + 1}. ${b.steps[s]}`).join("\n")}`;
}

async function cabinetButton(m: Master) {
  const token = await createLoginToken(m.id);
  return { text: botDict(m.lang).btnCabinet, url: `${siteUrl()}/api/cabinet/login?t=${token}&lang=${m.lang}` };
}

/** Спрашиваем специалиста, хочет ли он получать общие заявки (по умолчанию — нет). */
/** Кто мог бы взять заявку, но не подписан на рассылку (Telegram подключён, номер подтверждён). */
export async function unsubscribedFor(r: ClientRequest): Promise<Master[]> {
  const all = await adminListMasters();
  return all.filter(
    (m) => m.status === "published" && m.tg_chat_id && !m.notify_requests && canGetRequests(m) && servesCategory(m, r.category) && (m.city ?? "batumi") === (r.city ?? "batumi") && !isAwayNow(m) && !m.archived_at,
  );
}

const OFFER: Record<string, (cat: string, desc: string) => string> = {
  ru: (c, d) => `📩 <b>Есть заявка по вашему направлению</b> (${c})\n\n${d}\n\nВы не подписаны на заявки, поэтому присылаем один раз. Нажмите «Взять заявку», чтобы получить контакты клиента. Чтобы получать такие заявки сразу — включите подписку.`,
  en: (c, d) => `📩 <b>A request in your field</b> (${c})\n\n${d}\n\nYou're not subscribed to requests, so we're sending this once. Tap “Take request” to get the client's contacts, or subscribe to get such requests right away.`,
  ka: (c, d) => `📩 <b>განაცხადი თქვენი მიმართულებით</b> (${c})\n\n${d}\n\nგამოწერილი არ გაქვთ, ამიტომ ერთხელ გიგზავნით.`,
};

/** Админка: предложить заявку тем, кто подходит, но не подписан (один раз, с кнопками «Взять» и «Получать заявки»). */
export async function offerToUnsubscribed(r: ClientRequest): Promise<number> {
  let sent = 0;
  for (const m of await unsubscribedFor(r)) {
    const b = botDict(m.lang);
    const ok = await sendTo(m.tg_chat_id!, (OFFER[m.lang] ?? OFFER.ru)(esc(categoryLabel(r.category, m.lang)), esc(r.description)), [
      [{ text: b.btnTake, callback_data: `take:${r.id}` }],
      [{ text: sub(m.lang).btnOn, callback_data: "sub:1" }],
    ]).catch(() => null);
    if (ok) sent++;
  }
  if (sent) await updateRequest(r.id, { sent_count: (r.sent_count ?? 0) + sent }).catch(() => {});
  return sent;
}

export async function askSubscribe(m: Master) {
  if (!m.tg_chat_id) return;
  const s = sub(m.lang);
  await sendTo(m.tg_chat_id, `${s.ask}\n\n${m.notify_requests ? s.isOn : s.isOff}`, [
    [{ text: s.btnOn, callback_data: "sub:1" }, { text: s.btnOff, callback_data: "sub:0" }],
  ]);
}

async function onSubscribe(cb: TgCallback, on: boolean) {
  await tg("answerCallbackQuery", { callback_query_id: cb.id });
  const masters = await getMastersByChatId(cb.from.id);
  if (!masters.length) return;
  for (const m of masters) await adminUpdateMaster(m.id, { notify_requests: on });
  if (cb.message) await tg("editMessageReplyMarkup", { chat_id: cb.from.id, message_id: cb.message.message_id, reply_markup: { inline_keyboard: [] } });
  await notifyAdmin(`${on ? "🔔" : "🔕"} <b>${esc(masters[0].name)}</b> ${on ? "подписался(ась) на заявки" : "отписался(ась) от заявок"}`, { silent: true });
  return sendTo(cb.from.id, on ? sub(masters[0].lang).on : sub(masters[0].lang).off);
}

const OKNA: Record<string, { ask: string; today: string; tomorrow: string; clear: string; done: (l: string) => string; cleared: string; daily?: string; dailyDone?: string }> = {
  ru: { ask: "🟢 <b>Есть свободное время?</b>\nОтметьте — на вашей карточке появится «Есть время сегодня», клиенты смогут выбрать только свободных, а срочные заявки («нужно сегодня») придут вам в первую очередь. Отметка сама исчезает на следующий день. Точное время можно указать в кабинете.", today: "🟢 Сегодня", tomorrow: "Завтра", clear: "Убрать отметку", done: (l) => `✅ Отмечено: есть время ${l}. Клиенты видят это на сайте.`, cleared: "🧹 Отметка убрана.", daily: "♾ Каждый день", dailyDone: "✅ Готово: «Есть время сегодня» теперь стоит на вашей карточке каждый день. Убрать — /free → «Убрать отметку»." },
  en: { ask: "🟢 <b>Free time?</b>\nMark it — your card will show “Free today”, clients can filter free specialists, and urgent requests come to you first. The mark disappears the next day.", today: "🟢 Today", tomorrow: "Tomorrow", clear: "Remove mark", done: (l) => `✅ Marked: free ${l}.`, cleared: "🧹 Mark removed.", daily: "♾ Every day", dailyDone: "✅ Done: “Free today” now shows on your card every day. To remove: /free → “Remove mark”." },
  ka: { ask: "🗓 <b>თავისუფალი დრო</b>", today: "დღეს თავისუფალი ვარ", tomorrow: "ხვალ თავისუფალი ვარ", clear: "გასუფთავება", done: (l) => `✅ მონიშნულია: ${l}.`, cleared: "🧹 გასუფთავდა." },
};

// «Есть время сегодня/завтра»: /free, кнопка в недельной сводке и кабинет
async function askSlots(m: Master) {
  if (!m.tg_chat_id) return;
  const o = OKNA[m.lang] ?? OKNA.ru;
  await sendTo(m.tg_chat_id, o.ask, [
    [{ text: o.today, callback_data: "slot:0" }, { text: o.tomorrow, callback_data: "slot:1" }],
    ...(o.daily ? [[{ text: o.daily, callback_data: "slot:daily" }]] : []),
    [{ text: o.clear, callback_data: "slot:clear" }],
    [await cabinetButton(m)],
  ]);
}

async function onSlot(cb: TgCallback, arg: string) {
  await tg("answerCallbackQuery", { callback_query_id: cb.id });
  const masters = await getMastersByChatId(cb.from.id);
  const m = masters[0];
  if (!m) return;
  const o = OKNA[m.lang] ?? OKNA.ru;
  if (arg === "clear") {
    for (const x of masters) await adminUpdateMaster(x.id, { slots: [] });
    return sendTo(cb.from.id, o.cleared);
  }
  if (arg === "daily") {
    for (const x of masters) await adminUpdateMaster(x.id, { slots: cleanSlots([{ d: "daily", t: "" }, ...(x.slots ?? [])]), last_active_at: new Date().toISOString() });
    return sendTo(cb.from.id, o.dailyDone ?? OKNA.ru.dailyDone!);
  }
  const d = new Date(Date.parse(todayTbilisiStr()) + Number(arg) * 86400000).toISOString().slice(0, 10);
  for (const x of masters) await adminUpdateMaster(x.id, { slots: cleanSlots([...(x.slots ?? []), { d, t: "" }]), last_active_at: new Date().toISOString() });
  return sendTo(cb.from.id, o.done(slotLabel({ d, t: "" }, (["ru", "en", "ka"].includes(m.lang) ? m.lang : "ru") as "ru")));
}

export async function notifyMasterStatus(m: Master, status: MasterStatus): Promise<void> {
  // подписчики «Сообщить, когда появится специалист» в этом разделе
  if (status === "published") await import("./category-alerts").then((x) => x.notifyCategoryAlerts(m)).catch((e) => console.error("[alerts]", e));
  if (status === "published") await import("./channel-post").then((x) => x.rememberPublished(m.id)).catch(() => {});
  if (!m.tg_chat_id) return;
  const b = botDict(m.lang);
  if (status === "published") {
    const url = `${siteUrl()}/${m.lang}/master/${m.slug}`;
    await sendTo(m.tg_chat_id, `${b.approved(url)}\n\n${stepsText(m)}`, [[await cabinetButton(m)], [inviteButton(m.lang)]]);
    if (!m.notify_requests) await askSubscribe(m);
  } else if (status === "rejected") {
    await sendTo(m.tg_chat_id, b.rejected);
  } else if (status === "hidden") {
    await sendTo(m.tg_chat_id, b.hidden);
  }
}

/** Админка → «Рассылка»: одно сообщение всем специалистам с подключённым ботом (с кнопкой входа в кабинет). */
export async function broadcastToMasters(html: string, opts: { onlyPublished: boolean; cabinet: boolean; subscribe?: boolean; invite?: boolean }): Promise<{ sent: number; failed: number }> {
  const all = await adminListMasters();
  let sent = 0;
  let failed = 0;
  for (const m of all) {
    if (!m.tg_chat_id || m.archived_at || (opts.onlyPublished && m.status !== "published")) continue;
    if (m.slug.startsWith("demo-")) continue;
    const rows = [
      ...(opts.subscribe ? [[{ text: sub(m.lang).btnOn, callback_data: "sub:1" }, { text: sub(m.lang).btnOff, callback_data: "sub:0" }]] : []),
      ...(opts.cabinet ? [[await cabinetButton(m)]] : []),
      ...(opts.invite ? [[inviteButton(m.lang)]] : []),
    ];
    const ok = await sendTo(m.tg_chat_id, html, rows.length ? rows : undefined).catch(() => null);
    if (ok) sent++;
    else failed++;
    await new Promise((r) => setTimeout(r, 60)); // не больше ~15 сообщений в секунду
  }
  return { sent, failed };
}

/**
 * Рассылка карточек для сторис: каждому опубликованному специалисту — его картинка 1080×1920
 * и текст ({ссылка} заменяется на его ссылку). Порциями: from — с какого по счёту, batch — сколько.
 */
export async function broadcastCards(html: string, from: number, batch = 20): Promise<{ sent: number; failed: number; total: number; next: number | null }> {
  const list = (await adminListMasters())
    .filter((m) => m.tg_chat_id && !m.archived_at && m.status === "published" && !m.slug.startsWith("demo-"))
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  let sent = 0;
  let failed = 0;
  const site = siteUrl();
  for (const m of list.slice(from, from + batch)) {
    const link = m.short ? `${site.replace(/^https?:\/\//, "")}/${m.short}` : `${site.replace(/^https?:\/\//, "")}/${m.lang}/master/${m.slug}`;
    const v = Date.parse(m.updated_at ?? m.created_at) || 0;
    const photo = `${site}/api/card/${m.slug}?s=${m.photo_url ? "photo" : "green"}&lang=${m.lang}&v=${v}`;
    const caption = html.replaceAll("{ссылка}", link).slice(0, 1024);
    const token = await createLoginToken(m.id);
    const btn = { text: botDict(m.lang).btnCabinet, url: `${site}/api/cabinet/login?t=${token}&lang=${m.lang}&tab=promo` };
    const ok = await tg("sendPhoto", { chat_id: m.tg_chat_id, photo, caption, parse_mode: "HTML", reply_markup: { inline_keyboard: [[btn]] } }).catch(() => null);
    if (ok) sent++;
    else failed++;
    await new Promise((r) => setTimeout(r, 80));
  }
  const next = from + batch < list.length ? from + batch : null;
  return { sent, failed, total: list.length, next };
}

/** Админка → «Попросить исправить номер»: сообщение с кнопкой входа в кабинет. */
export async function askFixPhone(m: Master): Promise<boolean> {
  if (!m.tg_chat_id) return false;
  const res = await sendTo(m.tg_chat_id, botDict(m.lang).fixPhone(formatPhone(m.phone)), [[await cabinetButton(m)]]).catch(() => null);
  return !!res;
}

export async function sendCabinetLink(m: Master): Promise<void> {
  if (!m.tg_chat_id) return;
  await sendTo(m.tg_chat_id, `${botDict(m.lang).cabinetLink}\n\n${stepsText(m)}`, [[await cabinetButton(m)]]);
}

/* ---------- обработка сообщений от Telegram ---------- */

type TgUser = { id: number; first_name?: string; last_name?: string; username?: string; language_code?: string };
type TgMessage = {
  message_id: number;
  chat: { id: number; type: string };
  from?: TgUser;
  text?: string;
  contact?: { phone_number: string; user_id?: number };
  reply_to_message?: { text?: string };
  photo?: { file_id: string; width: number; height: number }[];
  caption?: string;
  media_group_id?: string;
  sender_chat?: { id: number; title?: string; username?: string; type: string };
};
type TgChat = { id: number; type: string; title?: string; username?: string };
type TgMemberUpdate = { chat: TgChat; from: TgUser; new_chat_member: { status: string; user: TgUser } };
type TgCallback = { id: string; from: TgUser; data?: string; message?: TgMessage };
export type TgUpdate = {
  update_id: number;
  message?: TgMessage;
  callback_query?: TgCallback;
  channel_post?: TgMessage & { chat: TgChat };
  edited_channel_post?: TgMessage & { chat: TgChat };
  my_chat_member?: TgMemberUpdate;
  inline_query?: { id: string; from: TgUser; query: string; offset?: string };
};

const ALLOWED_UPDATES = ["message", "callback_query", "channel_post", "edited_channel_post", "my_chat_member", "inline_query"];

function guessLang(u?: TgUser): string {
  const l = (u?.language_code ?? "").slice(0, 2);
  return l === "ka" ? "ka" : l === "en" ? "en" : "ru";
}

const removeKeyboard = { reply_markup: { remove_keyboard: true } };

const MY_BTN: Record<string, string> = { ru: "📋 Мои заявки на сайте", en: "📋 My requests", ka: "📋 ჩემი განაცხადები" };
const MY_TEXT: Record<string, string> = {
  ru: "📋 Ваши заявки, отклики специалистов и избранное — по кнопке ниже. Ссылка действует 30 минут.",
  en: "📋 Your requests, responses and saved specialists — tap the button below. The link works for 30 minutes.",
  ka: "📋 თქვენი განაცხადები და შენახული სპეციალისტები — დააჭირეთ ღილაკს. ბმული 30 წუთი მოქმედებს.",
};
function myLoginUrl(chatId: number, lang: string, name = "") {
  return `${siteUrl()}/api/my/login?t=${clientLoginToken(chatId, name)}&lang=${lang}`;
}
async function sendMyLink(chatId: number, lang: string, from?: TgUser) {
  const name = [from?.first_name, from?.last_name].filter(Boolean).join(" ");
  return sendTo(chatId, MY_TEXT[lang] ?? MY_TEXT.ru, [[{ text: MY_BTN[lang] ?? MY_BTN.ru, url: myLoginUrl(chatId, lang, name) }]]);
}

async function welcome(chatId: number, lang: string) {
  const b = botDict(lang);
  await sendTo(chatId, b.welcome(SITE_NAME), [
    [{ text: b.btnFind, url: `${siteUrl()}/${lang}` }],
    [{ text: MY_BTN[lang] ?? MY_BTN.ru, url: myLoginUrl(chatId, lang) }],
    [{ text: "🔔 " + (({ ru: "Напоминания по дому", en: "Home reminders", ka: "შეხსენებები" } as Record<string, string | undefined>)[lang] ?? "Напоминания по дому"), url: `${siteUrl()}/${lang}/napominaniya` }],
    [{ text: b.btnJoin, url: `${siteUrl()}/${lang}/join` }],
  ]);
}

/** Напомнить специалисту подтвердить номер (Telegram подключён, но «Поделиться номером» не нажал). */
export async function remindVerify(m: Master): Promise<boolean> {
  if (!m.tg_chat_id) return false;
  const r = await askContact(m, m.tg_chat_id).catch(() => null);
  return !!r;
}

async function askContact(m: Master, chatId: number) {
  const b = botDict(m.lang);
  return tg("sendMessage", {
    chat_id: chatId,
    text: b.askContact(esc(m.name), formatPhone(m.phone)),
    parse_mode: "HTML",
    reply_markup: { keyboard: [[{ text: b.btnShareContact, request_contact: true }]], resize_keyboard: true, one_time_keyboard: true },
  });
}

const FB_LINKED: Record<string, string> = {
  ru: "✅ Готово! Ваше сообщение у нас. Ответ NomerOk придёт сюда, в этот чат.",
  en: "✅ Done! We have your message. NomerOk's reply will arrive here, in this chat.",
  ka: "✅ მზადაა! თქვენი შეტყობინება მივიღეთ. NomerOk-ის პასუხი აქ, ამ ჩატში მოვა.",
};

async function onStart(msg: TgMessage, payload: string) {
  const chatId = msg.chat.id;
  const from = msg.from;

  // «Сохранить контакты в Telegram» со страницы анкеты: t.me/бот?start=sv_<id без дефисов>
  if (payload.startsWith("sv_")) return void (await sendSavedCard(chatId, payload.slice(3), guessLang(from)));
  // «Сообщить, когда появится специалист»: t.me/бот?start=ca_psychologist_tbilisi
  if (payload.startsWith("ca_")) {
    const { parseAlert, subscribeAlert } = await import("./category-alerts");
    const a = parseAlert(payload.slice(3));
    const c = a ? await subscribeAlert(chatId, a.cat, a.city, guessLang(from)) : null;
    if (c) return void (await sendTo(chatId, c.text, c.buttons));
  }
  // Сезонное напоминание с сайта: t.me/бот?start=rem_aircon
  if (payload.startsWith("rem_")) {
    const { reminderConfirm, subscribeReminder } = await import("./reminders");
    const lang = guessLang(from);
    const c = reminderConfirm(payload.slice(4), lang);
    if (c && (await subscribeReminder(chatId, payload.slice(4), lang))) return void (await sendTo(chatId, c.text, c.buttons));
  }

  // Специалист пришёл по ссылке из анкеты: t.me/бот?start=m_КОД
  if (payload.startsWith("m_")) {
    const m = await getMasterByLinkToken(payload.slice(2));
    if (!m) return sendTo(chatId, botDict(guessLang(from)).linkInvalid);
    await adminUpdateMaster(m.id, { tg_chat_id: chatId, tg_username: from?.username ?? null });
    if (m.phone_verified_at) {
      await sendTo(chatId, botDict(m.lang).alreadyVerified);
      return sendCabinetLink({ ...m, tg_chat_id: chatId });
    }
    return askContact(m, chatId);
  }

  // Подписка «сообщать о новых квартирах»: t.me/бот?start=al_КОД (кнопка на странице ЖК или новостроек)
  if (payload.startsWith("al_")) {
    const { alertByToken, updateAlert, activeAlerts } = await import("./realty-extras-db");
    const { alertText } = await import("./realty-daily");
    const a = await alertByToken(payload.slice(3));
    if (!a) return sendTo(chatId, "Ссылка устарела — нажмите «🔔 Сообщать о новых квартирах» на сайте ещё раз.");
    if ((await activeAlerts(chatId)).length >= 10) return sendTo(chatId, "У вас уже 10 подписок — отпишитесь от лишних командой /alerts.");
    await updateAlert(a.id, { chat_id: chatId, active: true, last_sent_at: new Date().toISOString() });
    const name = a.project ? (await import("./projects-all").then((m) => m.getProjectFull(a.project!)))?.p.name : undefined;
    return sendTo(chatId, `🔔 Готово! Раз в день пришлём новые квартиры: ${esc(alertText(a, name))}.

Все подписки и отписка — команда /alerts.`);
  }

  // Написал через форму «Написать нам» и подключил Telegram, чтобы получить ответ: t.me/бот?start=fb_КОД
  if (payload.startsWith("fb_")) {
    const lang = guessLang(from);
    const sb = supabase();
    const row = sb ? (await sb.from("_nm_once").select("key").like("key", `fb:${payload.slice(3).replace(/[^a-f0-9]/g, "")}|%`).maybeSingle()).data : null;
    const [, name, contact] = ((row as { key: string } | null)?.key ?? "").split("|");
    const who = [from?.first_name, from?.last_name].filter(Boolean).join(" ") + (from?.username ? ` @${from.username}` : "");
    await notifyAdmin(
      `🔗 <b>${esc(name || who || "—")}</b>${contact ? ` (${esc(contact)})` : ""} подключил(а) Telegram к сообщению с сайта.\nТеперь можно ответить: смахните это сообщение влево и напишите текст — бот перешлёт. #u${chatId}`,
    ).catch(() => null);
    return sendTo(chatId, FB_LINKED[lang] ?? FB_LINKED.ru);
  }

  // Клиент хочет получать отклики: t.me/бот?start=r_КОД
  if (payload.startsWith("r_")) {
    const r = await getRequestByLinkToken(payload.slice(2));
    if (!r) return sendTo(chatId, botDict(guessLang(from)).linkInvalid);
    await updateRequest(r.id, { client_tg_chat_id: chatId });
    const b = botDict(r.lang);
    // Заявка ждала подтверждения клиента — теперь рассылаем специалистам
    const { activatePending } = await import("./request-dispatch");
    const activated = await activatePending(r, chatId).catch((e) => (console.error("[activate]", e), false));
    if (activated) await sendTo(chatId, b.requestConfirmed).catch(() => null);
    return sendTo(chatId, b.clientLinked, [
      ...(r.status === "done" ? [] : [[{ text: b.btnClose, callback_data: `close:${r.id}` }]]),
      [{ text: MY_BTN[r.lang] ?? MY_BTN.ru, url: myLoginUrl(chatId, r.lang, r.name || [from?.first_name, from?.last_name].filter(Boolean).join(" ")) }],
    ]);
  }

  // «Оставить отзыв» со страницы места: t.me/бот?start=prv_ID
  if (payload.startsWith("prv_")) {
    const lang = guessLang(from);
    const { getPlace } = await import("./places-db");
    const p = await getPlace(payload.slice(4)).catch(() => null);
    if (!p || p.status !== "published") return sendTo(chatId, botDict(lang).reviewNotFound);
    if (p.owner_chat_id === chatId) return sendTo(chatId, botDict(lang).ownReview);
    const { placeReviewToken } = await import("./signed");
    const token = placeReviewToken({ p: p.id, c: chatId, n: [from?.first_name, from?.last_name].filter(Boolean).join(" ").slice(0, 60) });
    return sendTo(chatId, `⭐ Отзыв о месте «${esc(p.name)}»\n\nНажмите кнопку — откроется короткая форма: оценка и пара слов о том, как всё прошло.`, [
      [{ text: botDict(lang).btnReview, url: `${siteUrl()}/${lang}/places/review?t=${token}` }],
    ]);
  }

  // «Это моё заведение» со страницы места: t.me/бот?start=pl_ID
  if (payload.startsWith("pl_")) return onPlaceClaim(chatId, from, payload.slice(3));

  // Приглашение в команду организации: t.me/бот?start=o_КОД
  if (payload.startsWith("o_")) return onOrgInvite(chatId, from, payload.slice(2));

  // «Кабинет организации» с сайта: t.me/бот?start=org_ru
  if (payload.startsWith("org")) {
    const lang = ["ru", "en", "ka"].includes(payload.slice(4)) ? payload.slice(4) : guessLang(from);
    return sendOrgLogin(chatId, from, lang);
  }

  // «Мои заявки» на сайте: t.me/бот?start=my_ru → ссылка для входа
  if (payload.startsWith("my")) {
    const lang = ["ru", "en", "ka"].includes(payload.slice(3)) ? payload.slice(3) : guessLang(from);
    return sendMyLink(chatId, lang, from);
  }

  // Доска объявлений: код для входа по номеру — t.me/бот?start=code_ru
  if (/^code(_|$)/.test(payload)) return askCodeContact(chatId, from, payload.slice(5));

  // Доска объявлений: присылать сообщения покупателей в этот Telegram — t.me/бот?start=bn_…
  if (payload.startsWith("bn_")) {
    const { readNotifyLink, saveProfile } = await import("./board-profile");
    const who = readNotifyLink(payload);
    if (!who) return sendTo(chatId, "Ссылка устарела. Откройте настройки профиля на доске и нажмите «Подключить Telegram» ещё раз.");
    await saveProfile(who, { notify_chat_id: chatId });
    return sendTo(chatId, "✅ Готово! Сообщения по вашим объявлениям будут приходить сюда. Отвечать можно прямо здесь: смахните сообщение влево и напишите текст.");
  }

  // «Оставить отзыв» со страницы специалиста: t.me/бот?start=rv_ID
  if (payload.startsWith("rv_")) return sendReviewLink(chatId, from, payload.slice(3), null);

  // «Заполнить анкету через Telegram» с сайта: t.me/бот?start=j_ru
  if (payload.startsWith("j_")) {
    const lang = ["ru", "en", "ka"].includes(payload.slice(2)) ? payload.slice(2) : guessLang(from);
    const b = botDict(lang);
    return tg("sendMessage", {
      chat_id: chatId,
      text: b.joinAsk,
      parse_mode: "HTML",
      reply_markup: { keyboard: [[{ text: b.btnShareContact, request_contact: true }]], resize_keyboard: true, one_time_keyboard: true },
    });
  }

  const masters = await getMastersByChatId(chatId);
  if (masters[0]) return sendCabinetLink(masters[0]);
  // «Войти через Telegram» с сайта: анкета к этому Telegram не привязана — найдём её по номеру
  if (payload === "login") return askLoginContact(chatId, guessLang(from));
  return welcome(chatId, guessLang(from));
}

const CODE_TXT = {
  ru: {
    ask: "Чтобы получить код для входа на доску объявлений, нажмите кнопку внизу 👇\n\nТак Telegram подтвердит, что номер действительно ваш.",
    code: (c: string, p: string) => `Код для номера ${p}:\n\n<code>${c}</code>\n\nВведите его на сайте в течение 15 минут. На сайте должен быть указан этот же номер.\n\n⚠️ Никому не сообщайте код, даже если просят от имени NomerOk.`,
    many: "Слишком много кодов за час. Попробуйте чуть позже.",
  },
  en: {
    ask: "To get a sign-in code for the classifieds board, tap the button below 👇\n\nThis way Telegram confirms the number is really yours.",
    code: (c: string, p: string) => `Code for ${p}:\n\n<code>${c}</code>\n\nEnter it on the site within 15 minutes. The site must show this same number.\n\n⚠️ Don't share the code with anyone, even if they say they are from NomerOk.`,
    many: "Too many codes this hour. Please try again later.",
  },
  ka: {
    ask: "განცხადებების დაფაზე შესვლის კოდის მისაღებად დააჭირეთ ღილაკს ქვემოთ 👇\n\nასე Telegram დაადასტურებს, რომ ნომერი თქვენია.",
    code: (c: string, p: string) => `კოდი ნომრისთვის ${p}:\n\n<code>${c}</code>\n\nშეიყვანეთ საიტზე 15 წუთის განმავლობაში. საიტზე იგივე ნომერი უნდა იყოს მითითებული.\n\n⚠️ კოდი არავის გაუზიაროთ.`,
    many: "ძალიან ბევრი კოდი ერთ საათში. სცადეთ მოგვიანებით.",
  },
};
const codeTxt = (l: string) => CODE_TXT[l === "en" || l === "ka" ? l : "ru"];

/** Доска: просим поделиться номером, в ответ пришлём код. */
async function askCodeContact(chatId: number, from: TgUser | undefined, langHint: string) {
  const lang = ["ru", "en", "ka"].includes(langHint) ? langHint : guessLang(from);
  await import("./phone-auth").then((m) => m.askPhone(chatId, lang));
  return tg("sendMessage", {
    chat_id: chatId,
    text: codeTxt(lang).ask,
    parse_mode: "HTML",
    reply_markup: { keyboard: [[{ text: botDict(lang).btnShareContact, request_contact: true }]], resize_keyboard: true, one_time_keyboard: true },
  });
}

/** Доска: человек поделился своим номером после «получить код». true — обработали. */
async function onCodeContact(msg: TgMessage): Promise<boolean> {
  const c = msg.contact!;
  // номер подтверждён, только если Telegram говорит, что это контакт самого отправителя
  if (!msg.from || c.user_id !== msg.from.id || msg.chat.id !== msg.from.id) return false;
  const { takePhoneAsk, telKey } = await import("./phone-auth");
  const lang = await takePhoneAsk(msg.chat.id).catch(() => null);
  if (!lang) return false;
  const phone = normalizePhone("+" + c.phone_number.replace(/^\+/, ""));
  if (!phone) return false;
  const { issueCode } = await import("./auth-codes");
  const code = await issueCode(telKey(phone), { tg_id: msg.from.id, tg_name: (msg.from.first_name ?? "").slice(0, 60) });
  await sendTo(msg.chat.id, code ? codeTxt(lang).code(code, formatPhone(phone)) : codeTxt(lang).many, undefined, removeKeyboard);
  return true;
}

/** Просим поделиться номером, чтобы найти анкету и впустить в кабинет. */
async function askLoginContact(chatId: number, lang: string) {
  const b = botDict(lang);
  return tg("sendMessage", {
    chat_id: chatId,
    text: b.loginAsk,
    parse_mode: "HTML",
    reply_markup: { keyboard: [[{ text: b.btnShareContact, request_contact: true }]], resize_keyboard: true, one_time_keyboard: true },
  });
}

/** Присылает ссылку на форму отзыва (человек подтверждён своим Telegram). */
async function sendReviewLink(chatId: number, from: TgUser | undefined, masterId: string, requestId: string | null, langHint?: string, nameHint?: string) {
  const lang = langHint ?? guessLang(from);
  const b = botDict(lang);
  const m = /^[0-9a-f-]{36}$/i.test(masterId) ? await adminGetMaster(masterId).catch(() => null) : null;
  if (!m || m.status !== "published") return sendTo(chatId, b.reviewNotFound);
  if (m.tg_chat_id === chatId) return sendTo(chatId, b.ownReview);
  if (await hasReviewFrom(m.id, chatId).catch(() => false)) return sendTo(chatId, b.alreadyReviewed);
  const token = reviewToken({ m: m.id, c: chatId, n: (nameHint || [from?.first_name, from?.last_name].filter(Boolean).join(" ")).slice(0, 60), r: requestId });
  return sendTo(chatId, requestId ? b.reviewInvite(esc(m.name)) : b.reviewStart(esc(m.name)), [
    [{ text: b.btnReview, url: `${siteUrl()}/${lang}/review?t=${token}` }],
  ]);
}

/** Номер получен, анкеты ещё нет — отдаём ссылку на анкету с подставленными данными. */
async function onJoinContact(msg: TgMessage, phone: string) {
  const chatId = msg.chat.id;
  const from = msg.from;
  const lang = guessLang(from);
  const b = botDict(lang);
  let photoFileId: string | null = null;
  if (from) {
    const photos = await tg<{ photos: { file_id: string; width: number }[][] }>("getUserProfilePhotos", { user_id: from.id, limit: 1 });
    const sizes = photos?.photos?.[0];
    if (sizes?.length) photoFileId = [...sizes].sort((a, b2) => b2.width - a.width).find((x) => x.width <= 800)?.file_id ?? sizes[sizes.length - 1].file_id;
  }
  const token = makeJoinToken({
    chatId,
    phone,
    username: normalizeTelegram(from?.username),
    name: [from?.first_name, from?.last_name].filter(Boolean).join(" ").slice(0, 80),
    photoFileId,
  });
  await sendTo(chatId, b.verified, undefined, removeKeyboard);
  await sendTo(chatId, b.joinReady, [[{ text: b.btnJoinContinue, url: `${siteUrl()}/${lang}/join?t=${token}` }]]);
  const { joinStarted } = await import("./join-starts");
  await joinStarted(chatId, phone, [from?.first_name, from?.last_name].filter(Boolean).join(" ").slice(0, 80), lang).catch(() => null);
}

/** Напомнить тем, кто начал регистрацию в боте, но не отправил анкету (раз, через 3+ часа). */
async function remindUnfinishedJoins(): Promise<number> {
  const { joinsToRemind, joinMark } = await import("./join-starts");
  const list = await joinsToRemind().catch(() => []);
  let n = 0;
  for (const j of list) {
    if ((await getMastersByChatId(j.chat_id).catch(() => [])).length) {
      await joinMark(j.chat_id, "done_at");
      continue;
    }
    const lang = ["ru", "en", "ka"].includes(j.lang) ? j.lang : "ru";
    const token = makeJoinToken({ chatId: j.chat_id, phone: j.phone ?? "", username: null, name: j.name ?? "", photoFileId: null });
    const text =
      lang === "ru"
        ? "👋 Вы начали регистрацию на NomerOk, но анкета ещё не отправлена.\n\nЭто 3 минуты: имя, направление и пара слов об услугах — и клиенты смогут вас найти, а заявки начнут приходить сюда, в Telegram.\n\nЕсли что-то не получилось — просто напишите сюда, поможем."
        : lang === "ka"
          ? "👋 თქვენ დაიწყეთ რეგისტრაცია NomerOk-ზე, მაგრამ ანკეტა ჯერ არ არის გაგზავნილი. თუ რამე ვერ გამოვიდა — მოგვწერეთ აქ."
          : "👋 You started signing up on NomerOk but haven't sent your profile yet. It takes 3 minutes. If something went wrong, just write here.";
    const ok = await sendTo(j.chat_id, text, [[{ text: botDict(lang).btnJoinContinue, url: `${siteUrl()}/${lang}/join?t=${token}` }]]).catch(() => null);
    await joinMark(j.chat_id, "reminded_at");
    if (ok) n++;
  }
  if (n) await notifyAdmin(`🔔 Напомнили ${n} чел. закончить регистрацию (начали в боте, анкету не отправили)`, { silent: true });
  return n;
}

/* ---------- «Это моё заведение»: подтверждение владельца места ---------- */

const PLACE_TXT = {
  ask: (name: string) =>
    `🏢 Подтверждение владельца: <b>${name}</b>\n\nНажмите кнопку <b>«📱 Поделиться номером»</b> внизу. Если номер совпадёт с телефоном заведения на сайте — подтвердим сразу.`,
  ok: (name: string) =>
    `✅ Готово! Вы подтвердили, что «${name}» — ваше заведение.\n\n📷 Пришлите сюда фото заведения (интерьер, вход, блюда, работы) — они сразу появятся в карточке на сайте, до 12 штук.\nЧтобы изменить часы работы, меню или другие данные — просто напишите сюда.`,
  manual: (name: string) =>
    `Спасибо! Номер не совпал с телефоном «${name}» на сайте, поэтому проверим вручную — обычно в течение дня.\n\nМожете сразу написать сюда, кто вы (владелец, управляющий) и как с вами связаться.`,
  already: "✅ Это заведение уже подтверждено. Если хотите что-то изменить — напишите сюда.",
  cabinet: "🏢 В кабинете организации можно изменить описание и контакты, собрать команду специалистов и получать заявки от клиентов.",
  gone: "Не нашли это место. Возможно, ссылка устарела — откройте карточку на сайте ещё раз.",
};

/* ---------- организации: кабинет и команда ---------- */

/** Ссылка входа в кабинет организации (действует час). */
export async function sendOrgLogin(chatId: number, from?: TgUser, lang = "ru") {
  const { placesOwnedBy } = await import("./places-db");
  const { orgLoginToken } = await import("./org-auth");
  const mine = await placesOwnedBy(chatId).catch(() => []);
  const name = [from?.first_name, from?.last_name].filter(Boolean).join(" ") || mine[0]?.owner_name || "";
  const url = `${siteUrl()}/api/org/login?lang=${lang}&t=${orgLoginToken(chatId, name)}`;
  const text = mine.length
    ? `${PLACE_TXT.cabinet}\n\nВаши организации: ${mine.map((p) => `«${esc(p.name)}»`).join(", ")}.\n<i>Ссылка действует 1 час.</i>`
    : "🏢 Кабинет организации: найдите свою организацию в «Местах» или добавьте новую, затем соберите команду специалистов.\n<i>Ссылка действует 1 час.</i>";
  return sendTo(chatId, text, [[{ text: "🏢 Открыть кабинет организации", url }]]);
}

/** Приглашение в команду: t.me/бот?start=o_КОД */
async function onOrgInvite(chatId: number, from: TgUser | undefined, code: string) {
  const lang = guessLang(from);
  const { placeByInvite, addMember } = await import("./org-db");
  const p = await placeByInvite(code).catch(() => null);
  if (!p) return sendTo(chatId, "Ссылка-приглашение устарела. Попросите организацию прислать новую.");
  const masters = await getMastersByChatId(chatId);
  if (masters.length) {
    const ok = await addMember(p.id, masters[0].id, "active", "invite");
    if (!ok) return sendTo(chatId, "Вы уже состоите в трёх организациях — это максимум. Выйти из одной можно в кабинете специалиста.");
    if (p.owner_chat_id) await sendTo(p.owner_chat_id, `✅ <b>${esc(masters[0].name)}</b> присоединился(ась) к команде «${esc(p.name)}».\n${siteUrl()}/ru/master/${masters[0].slug}`).catch(() => null);
    return sendTo(chatId, `✅ Вы в команде «${esc(p.name)}». Ваша анкета теперь видна на странице организации, а в анкете появилась строка «Работает в: ${esc(p.name)}».`, [[{ text: "Страница организации", url: `${siteUrl()}/${lang}/places/${p.slug}` }]]);
  }
  // Анкеты ещё нет — сначала регистрация, после неё сразу добавим в команду
  const { joinSetOrg } = await import("./join-starts");
  await joinSetOrg(chatId, p.id, lang).catch(() => null);
  const b = botDict(lang);
  return tg("sendMessage", {
    chat_id: chatId,
    text: `🏢 Вас пригласили в команду «${esc(p.name)}» на NomerOk.\n\nСначала создайте свою анкету специалиста — это около 3 минут. Сразу после этого вы появитесь в команде.\n\n${b.joinAsk}`,
    parse_mode: "HTML",
    reply_markup: { keyboard: [[{ text: b.btnShareContact, request_contact: true }]], resize_keyboard: true, one_time_keyboard: true },
  });
}

/** Специалист попросился в организацию — спрашиваем владельца. */
export async function askOrgApproval(placeId: string, m: Master): Promise<boolean> {
  const { getPlace } = await import("./places-db");
  const p = await getPlace(placeId).catch(() => null);
  if (!p?.owner_chat_id) return false;
  await sendTo(
    p.owner_chat_id,
    `🙋 <b>${esc(m.name)}</b> (${esc(categoryLabel(m.category, "ru"))}) пишет, что работает в «${esc(p.name)}», и просит добавить в команду.\n${siteUrl()}/ru/master/${m.slug}`,
    [[{ text: "✅ Добавить в команду", callback_data: `om:a:${p.id}:${m.id}` }, { text: "Нет", callback_data: `om:d:${p.id}:${m.id}` }]],
  );
  return true;
}

async function onOrgDecision(cb: TgCallback, data: string) {
  const [, act, placeId, masterId] = data.split(":");
  await tg("answerCallbackQuery", { callback_query_id: cb.id });
  const { getPlace } = await import("./places-db");
  const { addMember, removeMember } = await import("./org-db");
  const p = await getPlace(placeId).catch(() => null);
  if (!p || p.owner_chat_id !== cb.from.id) return;
  const m = await adminGetMaster(masterId);
  if (!m) return;
  const chat = cb.message?.chat.id ?? cb.from.id;
  if (act === "a") {
    await addMember(p.id, m.id, "active", "self");
    await sendTo(chat, `✅ ${esc(m.name)} — в команде «${esc(p.name)}».`);
    if (m.tg_chat_id) await sendTo(m.tg_chat_id, `✅ «${esc(p.name)}» подтвердили, что вы в команде. В анкете появилась строка «Работает в».`).catch(() => null);
  } else {
    await removeMember(p.id, m.id);
    await sendTo(chat, `Хорошо, ${esc(m.name)} не добавлен(а) в команду.`);
  }
  if (cb.message) await tg("editMessageReplyMarkup", { chat_id: chat, message_id: cb.message.message_id, reply_markup: { inline_keyboard: [] } }).catch(() => null);
}

async function onPlaceClaim(chatId: number, from: TgUser | undefined, placeId: string) {
  const { getPlace, updatePlace } = await import("./places-db");
  const p = await getPlace(placeId).catch(() => null);
  if (!p) return sendTo(chatId, PLACE_TXT.gone);
  if (p.owner_verified_at && p.owner_chat_id === chatId) return sendTo(chatId, PLACE_TXT.already);
  await updatePlace(p.id, { claim_chat_id: chatId, claim_at: new Date().toISOString() });
  return tg("sendMessage", {
    chat_id: chatId,
    text: PLACE_TXT.ask(esc(p.name)),
    parse_mode: "HTML",
    reply_markup: { keyboard: [[{ text: botDict(guessLang(from)).btnShareContact, request_contact: true }]], resize_keyboard: true, one_time_keyboard: true },
  });
}

/** Номер, которым поделились, — для подтверждения места. true, если обработали. */
async function onPlaceContact(msg: TgMessage): Promise<boolean> {
  const chatId = msg.chat.id;
  const { placeClaimedBy, updatePlace } = await import("./places-db");
  const p = await placeClaimedBy(chatId).catch(() => null);
  if (!p) return false;
  const c = msg.contact!;
  const tail = (x: string) => x.replace(/\D/g, "").slice(-9);
  const phone = normalizePhone("+" + c.phone_number.replace(/^\+/, "")) ?? c.phone_number;
  const who = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(" ") + (msg.from?.username ? ` @${msg.from.username}` : "");
  const same = (p.phones ?? []).some((x) => tail(x) === tail(phone));
  const admin = `${siteUrl()}/admin/places/${encodeURIComponent(p.id)}`;
  if (same) {
    await updatePlace(p.id, { owner_chat_id: chatId, owner_name: who.slice(0, 80), owner_verified_at: new Date().toISOString() });
    await sendTo(chatId, PLACE_TXT.ok(esc(p.name)), undefined, removeKeyboard);
    await sendOrgLogin(chatId, msg.from);
    await notifyAdmin(`🏢 <b>${esc(p.name)}</b>: владелец подтверждён автоматически — номер ${esc(formatPhone(phone))} совпал с номером места.\n${esc(who)}\n${admin}`);
  } else {
    await sendTo(chatId, PLACE_TXT.manual(esc(p.name)), undefined, removeKeyboard);
    await notifyAdmin(
      `🏢 <b>${esc(p.name)}</b>: заявка владельца, но номер ${esc(formatPhone(phone))} не совпал с номером места (${esc((p.phones ?? []).map(formatPhone).join(", ") || "нет номера")}).\n${esc(who)}\nПроверьте вручную: ${admin}\n<i>↩️ Ответить человеку — смахните это сообщение влево. #u${chatId}</i>`,
    );
  }
  return true;
}

/** Владелец подтверждённого места прислал фото — добавляем в карточку места. */
async function onOwnerPhoto(msg: TgMessage): Promise<boolean> {
  const { placesOwnedBy, updatePlace } = await import("./places-db");
  const places = await placesOwnedBy(msg.chat.id).catch(() => []);
  if (!places.length) return false;
  const p = places[0];
  const have = p.photos ?? [];
  if (have.length >= 12) {
    await sendTo(msg.chat.id, `В карточке «${esc(p.name)}» уже 12 фото — это максимум. Напишите, какие убрать, и пришлите новые.`);
    return true;
  }
  const size = [...msg.photo!].sort((a, b) => b.width - a.width).find((x) => x.width <= 1600) ?? msg.photo![msg.photo!.length - 1];
  const f = await downloadTelegramFile(size.file_id).catch(() => null);
  if (!f) {
    await sendTo(msg.chat.id, "Не получилось загрузить фото — попробуйте ещё раз.");
    return true;
  }
  const url = await uploadPhoto(`place-${p.id}`, new Blob([f.data], { type: f.type || "image/jpeg" }), f.type === "image/png" ? "png" : "jpg").catch(() => null);
  if (!url) {
    await sendTo(msg.chat.id, "Не получилось сохранить фото — попробуйте ещё раз.");
    return true;
  }
  await updatePlace(p.id, { photos: [...have, url] });
  await sendTo(msg.chat.id, `📷 Фото добавлено в карточку «${esc(p.name)}» (${have.length + 1} из 12). Можно прислать ещё.\n${siteUrl()}/ru/places/${p.slug}`);
  await notifyAdmin(`📷 Владелец «${esc(p.name)}» добавил фото (${have.length + 1}).\n${siteUrl()}/admin/places/${encodeURIComponent(p.id)}`, { silent: true });
  return true;
}

async function onContact(msg: TgMessage) {
  const chatId = msg.chat.id;
  const lang = guessLang(msg.from);
  const c = msg.contact!;
  if (c.user_id && msg.from && c.user_id !== msg.from.id) return sendTo(chatId, botDict(lang).notOwnContact);
  if (await onCodeContact(msg)) return;
  if (await onPlaceContact(msg)) return;

  const masters = await getMastersByChatId(chatId);
  const m = masters.find((x) => !x.phone_verified_at) ?? masters[0];
  if (!m) {
    const phone = normalizePhone("+" + c.phone_number.replace(/^\+/, ""));
    if (!phone || (c.user_id && msg.from && c.user_id !== msg.from.id)) return sendTo(chatId, botDict(lang).noPendingProfile, undefined, removeKeyboard);
    // Анкета с этим номером уже есть (новый Telegram-аккаунт, переустановили, привязка слетела) — привязываем и впускаем
    const found = (await findMasterByPhone(phone).catch(() => null)) ?? (await findMasterByUsername(msg.from?.username).catch(() => null));
    if (found) {
      const patch: Partial<Master> = { tg_chat_id: chatId, tg_username: msg.from?.username ?? null };
      if (!found.phone_verified_at) patch.phone_verified_at = new Date().toISOString();
      await adminUpdateMaster(found.id, patch);
      await sendTo(chatId, botDict(found.lang).loginFound(esc(found.name)), undefined, removeKeyboard);
      await sendCabinetLink({ ...found, ...patch } as Master);
      await notifyAdmin(`🔑 <b>${esc(found.name)}</b> восстановил(а) вход: Telegram заново привязан по номеру ${esc(formatPhone(phone))}\n${siteUrl()}/admin/masters/${found.id}`, { silent: true });
      return;
    }
    await onJoinContact(msg, phone);
    const who = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(" ");
    await notifyAdmin(
      `🆕 ${esc(who || "—")}${msg.from?.username ? ` @${esc(msg.from.username)}` : ""} начал(а) регистрацию: поделился номером ${esc(formatPhone(phone))}, бот прислал ссылку на анкету. Если откроет анкету — придёт «👀», если отправит — «Новая анкета». Не отправит за 3 часа — бот сам напомнит.\n<i>Ответить человеку — смахните влево. #u${chatId}</i>`,
      { silent: true },
    );
    return;
  }
  const b = botDict(m.lang);
  if (m.phone_verified_at) return sendTo(chatId, b.alreadyVerified, undefined, removeKeyboard);

  const tgPhone = normalizePhone("+" + c.phone_number.replace(/^\+/, ""));
  const same = tgPhone && tgPhone.replace(/\D/g, "") === m.phone.replace(/\D/g, "");
  if (!same) {
    // Частый случай: Telegram на старом (украинском, российском…) номере, а работает человек с грузинским.
    // Не тупик: спрашиваем, какой номер показывать клиентам. Заявки будут приходить в любом случае.
    const tgDigits = (tgPhone ?? "").replace(/\D/g, "");
    await sendTo(chatId, b.mismatch(formatPhone(tgPhone ?? c.phone_number), formatPhone(m.phone)), undefined, removeKeyboard);
    return sendTo(chatId, b.whichPhone, [
      [{ text: b.btnKeepForm(formatPhone(m.phone)), callback_data: `ph:keep` }],
      ...(tgDigits ? [[{ text: b.btnUseTg(formatPhone(tgPhone!)), callback_data: `ph:tg:${tgDigits}` }]] : []),
    ]);
  }

  const patch: Partial<Master> = { phone_verified_at: new Date().toISOString() };
  const uname = normalizeTelegram(msg.from?.username);
  if (!m.telegram && uname) patch.telegram = uname;
  await adminUpdateMaster(m.id, patch);
  const next = m.status === "published" ? b.verifiedPublished : b.verifiedPending;
  await sendTo(chatId, `${b.verified}\n${next}`, undefined, removeKeyboard);
  await notifyAdmin(`✅ <b>${esc(m.name)}</b> подтвердил(а) номер через Telegram\n${siteUrl()}/admin/masters/${m.id}`);
}

/** Ответ на вопрос «какой номер показывать клиентам», когда номер Telegram не совпал с анкетой. */
async function onPhoneChoice(cb: TgCallback, data: string) {
  await tg("answerCallbackQuery", { callback_query_id: cb.id });
  const chatId = cb.from.id;
  const masters = await getMastersByChatId(chatId);
  const m = masters.find((x) => !x.phone_verified_at) ?? masters[0];
  if (!m) return;
  const b = botDict(m.lang);
  if (cb.message) await tg("editMessageReplyMarkup", { chat_id: chatId, message_id: cb.message.message_id, reply_markup: { inline_keyboard: [] } });
  if (m.phone_verified_at) return sendTo(chatId, b.alreadyVerified);
  const now = new Date().toISOString();
  const uname = normalizeTelegram(cb.from.username);
  const base: Partial<Master> = !m.telegram && uname ? { telegram: uname } : {};
  const next = m.status === "published" ? b.verifiedPublished : b.verifiedPending;
  if (data.startsWith("ph:tg:")) {
    const phone = normalizePhone("+" + data.slice(6));
    if (!phone) return;
    await adminUpdateMaster(m.id, { ...base, phone, phone_verified_at: now });
    await notifyAdmin(`✅ <b>${esc(m.name)}</b> подтвердил(а) Telegram и заменил(а) номер в анкете на ${esc(formatPhone(phone))}\n${siteUrl()}/admin/masters/${m.id}${replyHint(m.tg_chat_id, m.id)}`, { silent: true });
    return sendTo(chatId, `${b.verified}\n${next}`);
  }
  try {
    await adminUpdateMaster(m.id, { ...base, tg_verified_at: now });
  } catch {
    // таблица ещё без новой колонки — не оставляем человека без заявок
    await adminUpdateMaster(m.id, { ...base, phone_verified_at: now });
  }
  await notifyAdmin(`ℹ️ <b>${esc(m.name)}</b> подключил(а) Telegram (номер в Telegram другой), в анкете оставил(а) ${esc(formatPhone(m.phone))}. Заявки получает, отметки «Номер подтверждён» нет.\n${siteUrl()}/admin/masters/${m.id}${replyHint(m.tg_chat_id, m.id)}`, { silent: true });
  return sendTo(chatId, `${b.keptForm(formatPhone(m.phone))}\n${next}`);
}

/** Отклик специалиста на заявку (из бота или с сайта). Возвращает ошибку или null. */
export async function takeRequest(m: Master, r: ClientRequest, opts: { notifyInTelegram: boolean; adminPick?: boolean }): Promise<"gone" | "notAllowed" | "already" | "full" | null> {
  if (r.status === "spam" || r.status === "done") return "gone";
  // adminPick: заявку прислал лично админ — раздел и лимит откликов не проверяем
  const ok = opts.adminPick
    ? m.status !== "rejected"
    : m.status === "published" && canGetRequests(m) && (r.master_id ? m.id === r.master_id : servesCategory(m, r.category));
  if (!ok) return "notAllowed";
  if (await hasResponse(r.id, m.id)) return "already";
  if (!opts.adminPick && !r.master_id && (await countResponses(r.id)) >= MAX_RESPONSES) return "full";
  const res = await addResponse(r.id, m.id);
  if (!res.created) return "already";
  const b = botDict(m.lang);
  if (opts.notifyInTelegram && m.tg_chat_id) {
    await sendTo(m.tg_chat_id, b.takenMaster(esc(r.name || "—"), formatPhone(r.phone), esc(r.description)), [
      [{ text: b.btnTelegram, url: telegramLink(null, r.phone) }],
    ]).catch(() => null);
  }
  await updateRequest(r.id, { status: "taken" });
  if (m.missed_direct) await adminUpdateMaster(m.id, { missed_direct: 0 });
  // Клиенту — контакты откликнувшегося специалиста
  if (r.client_tg_chat_id) {
    const cb2 = botDict(r.lang);
    const tgText = m.telegram ? `@${m.telegram}` : "";
    const buttons = [[{ text: cb2.btnProfile, url: `${siteUrl()}/${r.lang}/master/${m.slug}` }]];
    buttons.push([{ text: cb2.btnTelegram, url: telegramLink(m.telegram, m.phone) }]);
    await sendTo(r.client_tg_chat_id, cb2.clientResponse(esc(m.name), esc(categoryLabel(m.category, r.lang)), formatPhone(m.phone), tgText), buttons).catch(() => null);
  }
  await notifyAdmin(
    `✋ <b>${esc(m.name)}</b> откликнулся(ась) на заявку «${esc(r.description.slice(0, 80))}» (${esc(r.name || "—")}, ${esc(formatPhone(r.phone))})${
      r.client_tg_chat_id ? "\nКлиент получил уведомление в Telegram." : ""
    }${opts.notifyInTelegram ? "" : "\n(отклик с сайта)"}`,
  );
  return null;
}

async function onTake(cb: TgCallback, data: string) {
  const [requestId, flag] = data.split(":");
  const adminPick = flag === "a";
  const chatId = cb.from.id;
  const answer = (text: string) => tg("answerCallbackQuery", { callback_query_id: cb.id, text, show_alert: true });
  const r = await getRequest(requestId);
  const masters = await getMastersByChatId(chatId);
  const m =
    (adminPick ? masters.find((x) => x.status !== "rejected") : null) ??
    masters.find((x) => x.status === "published" && canGetRequests(x) && (r?.master_id ? x.id === r.master_id : !!r && servesCategory(x, r.category))) ?? masters[0] ?? null;
  const b = botDict(m?.lang ?? guessLang(cb.from));
  if (!r || r.status === "spam") return answer(b.requestGone);
  if (!m) return answer(b.notAllowed);
  const err = await takeRequest(m, r, { notifyInTelegram: true, adminPick });
  if (err) return answer({ gone: b.requestGone, notAllowed: b.notAllowed, already: b.alreadyYours, full: b.requestFull }[err]);
  await tg("answerCallbackQuery", { callback_query_id: cb.id });
  if (cb.message) {
    await tg("editMessageReplyMarkup", {
      chat_id: chatId,
      message_id: cb.message.message_id,
      reply_markup: { inline_keyboard: [[{ text: b.takenButtonDone, callback_data: "noop" }]] },
    });
  }
}

/* ---------- ответы клиента: закрыть заявку, «удалось договориться?» ---------- */

async function respondersOf(requestId: string): Promise<Master[]> {
  const all = (await adminListResponses()).filter((x) => x.request_id === requestId).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const list: Master[] = [];
  for (const x of all) {
    const m = await adminGetMaster(x.master_id);
    if (m) list.push(m);
  }
  return list;
}

/* ---------- пауза: «в отпуске / не принимаю заявки» ---------- */

/** Администратор в Telegram: «✅ Одобрить и разослать» или «🚫 Спам» у новой заявки. */
async function onModerate(cb: TgCallback, act: string, id: string) {
  const answer = (text: string) => tg("answerCallbackQuery", { callback_query_id: cb.id, text, show_alert: true });
  const chat = telegramChatId();
  if (!chat || (String(cb.message?.chat.id) !== chat && String(cb.from.id) !== chat)) return answer("Это может сделать только администратор");
  const r = await getRequest(id).catch(() => null);
  if (!r) return answer("Заявка не найдена");
  const msgId = (cb.message as { message_id?: number } | undefined)?.message_id;
  const done = async (label: string) => {
    if (cb.message && msgId) await tg("editMessageReplyMarkup", { chat_id: cb.message.chat.id, message_id: msgId, reply_markup: { inline_keyboard: [[{ text: label, callback_data: "noop" }]] } }).catch(() => null);
  };
  if (act === "rj") {
    const { blockPhone } = await import("./spam");
    await updateRequest(r.id, { status: "spam" }).catch(() => null);
    await blockPhone(r.phone);
    await done("🚫 Спам — отправитель заблокирован");
    return answer("Отмечено как спам, номер заблокирован");
  }
  if (r.approved_at) {
    await done("✅ Уже одобрена");
    return answer("Уже одобрена");
  }
  const { approveRequest } = await import("./request-dispatch");
  const res = await approveRequest(r);
  await done(res.waiting ? "✅ Одобрена — уйдёт, когда клиент подтвердит" : `✅ Одобрена — отправлено: ${res.sent}`);
  return answer(res.waiting ? "Одобрено. Заявка уйдёт специалистам, как только клиент подтвердит Telegram или вход." : `Одобрено. Отправлено специалистам: ${res.sent}`);
}

/** Админ нажал «✅ Опубликовать» / «🗑 Отклонить» у нового объекта недвижимости. */
async function onListingModerate(cb: TgCallback, act: string, id: string) {
  const answer = (text: string) => tg("answerCallbackQuery", { callback_query_id: cb.id, text, show_alert: true });
  const chat = telegramChatId();
  if (!chat || (String(cb.message?.chat.id) !== chat && String(cb.from.id) !== chat)) return answer("Это может сделать только администратор");
  const { getListing, updateListing } = await import("./realty-db");
  const { tellPoster } = await import("./realty-moderation");
  const l = await getListing(id).catch(() => null);
  if (!l) return answer("Объявление не найдено");
  const msgId = (cb.message as { message_id?: number } | undefined)?.message_id;
  const done = async (label: string) => {
    if (cb.message && msgId) await tg("editMessageReplyMarkup", { chat_id: cb.message.chat.id, message_id: msgId, reply_markup: { inline_keyboard: [[{ text: label, callback_data: "noop" }]] } }).catch(() => null);
  };
  if (act === "lr") {
    await updateListing(l.id, { status: "draft" });
    await tellPoster(l, false);
    await done("🗑 Отклонено — автор может исправить");
    return answer("Отклонено, автору сообщили");
  }
  if (l.status === "published") {
    await done("✅ Уже опубликовано");
    return answer("Уже опубликовано");
  }
  await updateListing(l.id, { status: "published" });
  await tellPoster(l, true);
  await done("✅ Опубликовано");
  return answer("Опубликовано на сайте, автору сообщили");
}

/** Админ: отзыв о продавце на доске — опубликовать или отклонить. */
async function onBoardReview(cb: TgCallback, act: string, id: string) {
  const answer = (text: string) => tg("answerCallbackQuery", { callback_query_id: cb.id, text, show_alert: true });
  const chat = telegramChatId();
  if (!chat || (String(cb.message?.chat.id) !== chat && String(cb.from.id) !== chat)) return answer("Это может сделать только администратор");
  const { decideReview } = await import("./board-notify");
  const res = await decideReview(id, act === "bvp");
  const label = act === "bvp" ? "✅ Опубликован" : "🗑 Отклонён";
  const msgId = (cb.message as { message_id?: number } | undefined)?.message_id;
  if (cb.message && msgId) await tg("editMessageReplyMarkup", { chat_id: cb.message.chat.id, message_id: msgId, reply_markup: { inline_keyboard: [[{ text: label, callback_data: "noop" }]] } }).catch(() => null);
  return answer(res ? label : "Этот отзыв уже обработан");
}

/** Админ: доска объявлений — опубликовать, отклонить, скрыть. */
async function onBoardModerate(cb: TgCallback, act: string, id: string) {
  const answer = (text: string) => tg("answerCallbackQuery", { callback_query_id: cb.id, text, show_alert: true });
  const chat = telegramChatId();
  if (!chat || (String(cb.message?.chat.id) !== chat && String(cb.from.id) !== chat)) return answer("Это может сделать только администратор");
  const { getBoardItem, updateBoardItem } = await import("./board-db");
  const { publishItem, rejectItem } = await import("./board-notify");
  const i = await getBoardItem(id).catch(() => null);
  if (!i) return answer("Объявление не найдено: возможно, автор его удалил");
  const msgId = (cb.message as { message_id?: number } | undefined)?.message_id;
  const done = async (label: string) => {
    if (cb.message && msgId) await tg("editMessageReplyMarkup", { chat_id: cb.message.chat.id, message_id: msgId, reply_markup: { inline_keyboard: [[{ text: label, callback_data: "noop" }]] } }).catch(() => null);
  };
  if (act === "bh") {
    await updateBoardItem(i.id, { status: "hidden" });
    await done("🚫 Скрыто");
    return answer("Скрыто с сайта");
  }
  if (act === "br") {
    if (i.status !== "pending") return answer("Это объявление уже не на проверке");
    await rejectItem(i.id);
    await done("🗑 Отклонено — автор может исправить");
    return answer("Отклонено, автору сообщили");
  }
  const ok = await publishItem(i.id);
  await done(ok ? "✅ Опубликовано" : "✅ Уже опубликовано");
  return answer(ok ? "Опубликовано, автору сообщили" : "Уже опубликовано");
}

/** Админ: «✅ Опубликовать» / «🗑 Отклонить» у статьи специалиста из кабинета. */
async function onPostModerate(cb: TgCallback, act: string, id: string) {
  const answer = (text: string) => tg("answerCallbackQuery", { callback_query_id: cb.id, text, show_alert: true });
  const chat = telegramChatId();
  if (!chat || (String(cb.message?.chat.id) !== chat && String(cb.from.id) !== chat)) return answer("Это может сделать только администратор");
  const { getPost, savePost } = await import("./posts-db");
  const { tellAuthor } = await import("./post-moderation");
  const p = await getPost(id).catch(() => null);
  if (!p) return answer("Статья не найдена — возможно, её удалили");
  const m = p.author_master_id ? await adminGetMaster(p.author_master_id).catch(() => null) : null;
  const msgId = (cb.message as { message_id?: number } | undefined)?.message_id;
  const done = async (label: string) => {
    if (cb.message && msgId) await tg("editMessageReplyMarkup", { chat_id: cb.message.chat.id, message_id: msgId, reply_markup: { inline_keyboard: [[{ text: label, callback_data: "noop" }]] } }).catch(() => null);
  };
  if (act === "pr") {
    const saved = await savePost({ ...p, status: "rejected", reject_reason: p.reject_reason || "Статья не подошла для журнала. Можно исправить текст и отправить снова." });
    await tellAuthor(saved, m, false);
    await done("🗑 Отклонена — автору сообщили");
    return answer("Отклонено. Чтобы написать автору свою причину, откройте статью в админке");
  }
  if (p.status === "published") {
    await done("✅ Уже опубликована");
    return answer("Уже опубликована");
  }
  const saved = await savePost({ ...p, status: "published", reject_reason: null });
  await tellAuthor(saved, m, true);
  await done("✅ Опубликована");
  return answer("Статья опубликована, автору сообщили");
}

/** Админ: «✅ Применить правку» / «✖️ Отклонить» под правкой опубликованной статьи. */
async function onRevisionModerate(cb: TgCallback, act: string, id: string) {
  const answer = (text: string) => tg("answerCallbackQuery", { callback_query_id: cb.id, text, show_alert: true });
  const chat = telegramChatId();
  if (!chat || (String(cb.message?.chat.id) !== chat && String(cb.from.id) !== chat)) return answer("Это может сделать только администратор");
  const { getPost } = await import("./posts-db");
  const { applyRevision, declineRevision } = await import("./post-moderation");
  const p = await getPost(id).catch(() => null);
  const msgId = (cb.message as { message_id?: number } | undefined)?.message_id;
  const done = async (label: string) => {
    if (cb.message && msgId) await tg("editMessageReplyMarkup", { chat_id: cb.message.chat.id, message_id: msgId, reply_markup: { inline_keyboard: [[{ text: label, callback_data: "noop" }]] } }).catch(() => null);
  };
  if (!p) return answer("Статья не найдена — возможно, её удалили");
  if (!p.revision) {
    await done("Правки уже нет");
    return answer("Эту правку уже применили или отклонили");
  }
  const m = p.author_master_id ? await adminGetMaster(p.author_master_id).catch(() => null) : null;
  if (act === "pd") {
    await declineRevision(p, m);
    await done("✖️ Правка отклонена — автору сообщили");
    return answer("Отклонено. Чтобы написать автору причину, откройте статью в админке");
  }
  const saved = await applyRevision(p, m);
  const { revalidatePath } = await import("next/cache");
  revalidatePath(`/ru/guide/${saved.slug}`);
  revalidatePath("/ru/guide");
  await done("✅ Правка на сайте");
  return answer("Правка применена, автору сообщили");
}

/** Админ: «✅ Опубликовать» / «🗑 Отклонить» под комментарием к статье. */
async function onCommentModerate(cb: TgCallback, act: string, id: string) {
  const answer = (text: string) => tg("answerCallbackQuery", { callback_query_id: cb.id, text, show_alert: true });
  const chat = telegramChatId();
  if (!chat || (String(cb.message?.chat.id) !== chat && String(cb.from.id) !== chat)) return answer("Это может сделать только администратор");
  const { getComment, updateComment } = await import("./comments-db");
  const c = await getComment(id).catch(() => null);
  if (!c) return answer("Комментарий не найден — возможно, его уже удалили");
  const msgId = (cb.message as { message_id?: number } | undefined)?.message_id;
  const done = async (label: string) => {
    if (cb.message && msgId) await tg("editMessageReplyMarkup", { chat_id: cb.message.chat.id, message_id: msgId, reply_markup: { inline_keyboard: [[{ text: label, callback_data: "noop" }]] } }).catch(() => null);
  };
  if (act === "cr") {
    await updateComment(c.id, { status: "rejected" });
    await done("🗑 Отклонён");
    return answer("Комментарий отклонён");
  }
  await updateComment(c.id, { status: "published" });
  await done("✅ Опубликован");
  return answer("Комментарий опубликован на сайте");
}

/** Админ: «✅ Опубликовать» / «🗑 Отклонить» у ЖК из кабинета застройщика. */
async function onDevModerate(cb: TgCallback, act: string, id: string) {
  const answer = (text: string) => tg("answerCallbackQuery", { callback_query_id: cb.id, text, show_alert: true });
  const chat = telegramChatId();
  if (!chat || (String(cb.message?.chat.id) !== chat && String(cb.from.id) !== chat)) return answer("Это может сделать только администратор");
  const { getDevProject, updateDevProject } = await import("./dev-projects-db");
  const { tellDev } = await import("./dev-moderation");
  const d = await getDevProject(id).catch(() => null);
  if (!d) return answer("ЖК не найден");
  const msgId = (cb.message as { message_id?: number } | undefined)?.message_id;
  const done = async (label: string) => {
    if (cb.message && msgId) await tg("editMessageReplyMarkup", { chat_id: cb.message.chat.id, message_id: msgId, reply_markup: { inline_keyboard: [[{ text: label, callback_data: "noop" }]] } }).catch(() => null);
  };
  if (act === "dr") {
    await updateDevProject(d.id, { mod_status: "draft" });
    await tellDev(d, false);
    await done("🗑 Отклонено");
    return answer("Отклонено, застройщику сообщили");
  }
  await updateDevProject(d.id, { mod_status: "published" });
  const { revalidatePath } = await import("next/cache");
  revalidatePath(`/ru/novostroyki/${d.linked_slug ?? d.slug}`);
  revalidatePath("/ru/novostroyki");
  await tellDev(d, true);
  await done("✅ Опубликовано");
  return answer("ЖК опубликован, застройщику сообщили");
}

const SPAM_BTN: Record<string, string> = { ru: "🚫 Это спам", en: "🚫 Spam", ka: "🚫 სპამი" };
const SPAM_OK: Record<string, string> = {
  ru: "Спасибо! Отправитель заблокирован — его сообщения больше не дойдут ни до кого.",
  en: "Thanks! The sender is blocked — their messages won't reach anyone.",
  ka: "გმადლობთ! გამგზავნი დაბლოკილია.",
};

/** Специалист пометил заявку/сообщение как спам: блокируем номер, скрываем заявку, сообщаем админу. */
async function onSpamMark(cb: TgCallback, id: string) {
  await tg("answerCallbackQuery", { callback_query_id: cb.id });
  const r = await getRequest(id).catch(() => null);
  const ms = await getMastersByChatId(cb.from.id);
  if (!r || !ms[0]) return;
  const { blockPhone } = await import("./spam");
  await blockPhone(r.phone);
  await updateRequest(r.id, { status: "spam" }).catch(() => null);
  await sendTo(cb.from.id, SPAM_OK[ms[0].lang] ?? SPAM_OK.ru);
  await notifyAdmin(`🚫 <b>${esc(ms[0].name)}</b> пометил(а) как спам: «${esc(r.description.slice(0, 150))}»\nОтправитель ${esc(r.name || "—")}, ${esc(r.phone)} заблокирован.`).catch(() => null);
}

const DEL_RE = /(удал|снес|убер)[а-яё]*\s+(мой\s+|мою\s+|мо[её]\s+)?(профил|анкет|аккаунт|страниц)|delete\s+(my\s+)?(profile|account)|წაშალ/i;
const DEL_T = {
  ru: {
    ask: "Хотите убрать анкету с NomerOk?\n\n⏸ <b>Пауза</b> — анкета останется на сайте, но заявки приходить не будут. Вернуться можно в любой момент.\n🗑 <b>Удалить</b> — анкета сразу исчезнет с сайта. 30 дней её можно восстановить, потом удалим насовсем.",
    pause: "⏸ Поставить на паузу",
    del: "🗑 Удалить анкету",
    sure: (n: string) => `Точно удалить анкету «${n}»?`,
    yes: "Да, удалить",
    no: "Нет, оставить",
    kept: "Хорошо, анкета остаётся 👍",
  },
  en: {
    ask: "Do you want to remove your profile from NomerOk?\n\n⏸ <b>Pause</b> — the profile stays on the site but you get no requests. Come back any time.\n🗑 <b>Delete</b> — the profile disappears at once. You can restore it for 30 days, then it is deleted for good.",
    pause: "⏸ Pause",
    del: "🗑 Delete profile",
    sure: (n: string) => `Delete the profile “${n}”?`,
    yes: "Yes, delete",
    no: "No, keep it",
    kept: "OK, your profile stays 👍",
  },
  ka: {
    ask: "გსურთ ანკეტის მოხსნა NomerOk-დან?\n\n⏸ <b>პაუზა</b> — ანკეტა საიტზე დარჩება, მაგრამ განაცხადები არ მოგივათ.\n🗑 <b>წაშლა</b> — ანკეტა მაშინვე გაქრება. 30 დღის განმავლობაში შეგიძლიათ აღადგინოთ.",
    pause: "⏸ პაუზა",
    del: "🗑 ანკეტის წაშლა",
    sure: (n: string) => `ნამდვილად წავშალოთ ანკეტა „${n}“?`,
    yes: "დიახ, წაშლა",
    no: "არა, დავტოვოთ",
    kept: "კარგი, ანკეტა რჩება 👍",
  },
};

/** Специалист из бота: пауза или удаление анкеты (с подтверждением). */
async function onSelfDelete(cb: TgCallback, step: string) {
  await tg("answerCallbackQuery", { callback_query_id: cb.id });
  const masters = (await getMastersByChatId(cb.from.id)).filter((m) => m.archived_reason !== "deleted");
  if (!masters[0]) return;
  const lang = (["ru", "en", "ka"].includes(masters[0].lang ?? "") ? masters[0].lang : "ru") as "ru" | "en" | "ka";
  const t = DEL_T[lang];
  const b = botDict(masters[0].lang);
  if (step === "pause")
    return void (await sendTo(cb.from.id, b.pauseAsk, [
      [
        { text: b.btnWeek, callback_data: "away:7" },
        { text: b.btn2Weeks, callback_data: "away:14" },
      ],
      [
        { text: b.btnMonth, callback_data: "away:30" },
        { text: b.btnNoEnd, callback_data: "away:0" },
      ],
    ]));
  if (step === "ask")
    return void (await sendTo(cb.from.id, t.sure(esc(masters.map((m) => m.name).join(", "))), [
      [
        { text: t.yes, callback_data: "del:yes" },
        { text: t.no, callback_data: "del:no" },
      ],
    ]));
  if (step === "no") return void (await sendTo(cb.from.id, t.kept));
  if (step === "yes") {
    const { selfDeleteMaster } = await import("./master-delete");
    for (const m of masters) await selfDeleteMaster(m, "", "удалил(а) через бота");
  }
}

async function onAway(cb: TgCallback, days: number) {
  await tg("answerCallbackQuery", { callback_query_id: cb.id });
  const masters = await getMastersByChatId(cb.from.id);
  if (!masters[0]) return;
  const b = botDict(masters[0].lang);
  const until = days > 0 && days <= 366 ? daysFromToday(days) : null;
  for (const m of masters) await adminUpdateMaster(m.id, { is_away: true, away_until: until });
  if (cb.message) await tg("editMessageReplyMarkup", { chat_id: cb.from.id, message_id: cb.message.message_id, reply_markup: { inline_keyboard: [] } });
  await notifyAdmin(`⏸ <b>${esc(masters[0].name)}</b> поставил(а) паузу ${until ? `до ${until}` : "без срока"}`);
  return sendTo(cb.from.id, b.paused(until ? formatDay(until, masters[0].lang) : null));
}

/* ---------- активность и архив ---------- */

const DAY = 24 * 3600 * 1000;
async function onAlive(cb: TgCallback) {
  await tg("answerCallbackQuery", { callback_query_id: cb.id });
  const masters = await getMastersByChatId(cb.from.id);
  if (!masters[0]) return;
  if (cb.message) await tg("editMessageReplyMarkup", { chat_id: cb.from.id, message_id: cb.message.message_id, reply_markup: { inline_keyboard: [] } });
  return sendTo(cb.from.id, botDict(masters[0].lang).stillHereOk);
}

export async function unarchiveMaster(m: Master) {
  await adminUpdateMaster(m.id, {
    archived_at: null,
    archived_reason: null,
    missed_direct: 0,
    inactive_warned_at: null,
    last_active_at: new Date().toISOString(),
  });
}

async function onUnarchive(cb: TgCallback) {
  await tg("answerCallbackQuery", { callback_query_id: cb.id });
  const masters = (await getMastersByChatId(cb.from.id)).filter((m) => m.archived_at);
  if (!masters.length) {
    // анкету уже вернули — кнопка в старом сообщении просто подтверждает, что специалист на связи
    const [m] = await getMastersByChatId(cb.from.id);
    if (m) await sendTo(cb.from.id, botDict(m.lang).stillHereOk);
    return;
  }
  for (const m of masters) await unarchiveMaster(m);
  if (cb.message) await tg("editMessageReplyMarkup", { chat_id: cb.from.id, message_id: cb.message.message_id, reply_markup: { inline_keyboard: [] } });
  await notifyAdmin(`↩️ <b>${esc(masters[0].name)}</b> вернул(а) профиль из архива`);
  return sendTo(cb.from.id, botDict(masters[0].lang).unarchived);
}

/** Три личные заявки подряд без ответа: анкета остаётся, но в конце каталога и без кнопки «Написать через сайт». */
async function turnDirectOff(m: Master) {
  if (m.tg_chat_id) {
    const b = botDict(m.lang);
    await sendTo(m.tg_chat_id, b.directOff, [[{ text: b.btnStillHere, callback_data: "alive" }]]);
  }
  await notifyAdmin(
    `📵 <b>${esc(m.name)}</b>: ${MISSED_DIRECT_LIMIT} личные заявки подряд без ответа. Анкета на сайте, но в конце каталога и без кнопки «Написать через сайт»; телефон и Telegram видны. Стоит позвонить: ${esc(formatPhone(m.phone))}\n${siteUrl()}/admin/masters/${m.id}${replyHint(m.tg_chat_id, m.id)}`,
  );
}

/** Личная заявка сутки без ответа — передаём другим; после нескольких таких — turnDirectOff. */
async function checkDirectMisses(): Promise<number> {
  const now = Date.now();
  let n = 0;
  for (const r of await listRequestsForDirectCheck()) {
    if (!r.master_id || r.direct_checked_at || r.status !== "sent" || now - new Date(r.created_at).getTime() < DAY) continue;
    const m = await adminGetMaster(r.master_id);
    await updateRequest(r.id, { direct_checked_at: new Date().toISOString(), master_id: null });
    n++;
    if (m) {
      const missed = (m.missed_direct ?? 0) + 1;
      await adminUpdateMaster(m.id, { missed_direct: missed });
      if (m.tg_chat_id) await sendTo(m.tg_chat_id, botDict(m.lang).directMissedMaster);
      if (missed === MISSED_DIRECT_LIMIT && !m.archived_at) await turnDirectOff(m);
    }
    // Заявка становится общей и уходит другим специалистам направления
    const sent = await distributeRequest({ ...r, master_id: null }, new Set(m ? [m.id] : ["-"]));
    if (r.client_tg_chat_id && m) await sendTo(r.client_tg_chat_id, botDict(r.lang).directMissedClient(esc(m.name)));
    await notifyAdmin(`⏰ Личная заявка для <b>${esc(m?.name ?? "—")}</b> сутки без ответа — передана другим (${sent}).\n«${esc(r.description.slice(0, 80))}»`);
  }
  return n;
}

/*
 * Молчащие специалисты. В архив за тишину не убираем (решение владельца, 22.12.2026) — анкета опускается в каталоге:
 * 30 дней тишины → «Как у вас дела?» со статистикой и новостями сайта; +14 дней → напоминание;
 * +14 дней → последнее напоминание (дальше анкета в конце каталога, см. sunk в db.ts); +7 дней → администратору «стоит позвонить», один раз.
 * Любое действие специалиста (бот, кабинет, кнопка) обнуляет счётчик — см. touchActive.
 */
async function checkInactivity(): Promise<{ warned: number; toCall: number }> {
  const out = { warned: 0, toCall: 0 };
  const now = Date.now();
  await restoreAutoArchivedOnce().catch((e) => console.error("[restore-archived]", e));
  for (const m of await adminListMasters()) {
    if (m.status !== "published" || m.archived_at || isAwayNow(m) || !m.tg_chat_id || !m.last_active_at) continue;
    const idle = now - new Date(m.last_active_at).getTime();
    if (idle < 30 * DAY) continue;
    const b = botDict(m.lang);
    const stage = m.inactive_warned_at ? Math.max(1, m.inactive_nudges ?? 1) : 0;
    const since = m.inactive_warned_at ? now - new Date(m.inactive_warned_at).getTime() : Infinity;
    const buttons = async () => [[{ text: b.btnStillHere, callback_data: "alive" }], [await cabinetButton(m)]];
    const nudge = async (text: string, n: number) => {
      await sendTo(m.tg_chat_id!, text, await buttons());
      await adminUpdateMaster(m.id, { inactive_warned_at: new Date().toISOString(), inactive_nudges: n }).catch(() => adminUpdateMaster(m.id, { inactive_warned_at: new Date().toISOString() }));
      out.warned++;
    };
    if (stage === 0) {
      const { masterStats } = await import("./stats");
      const st = await masterStats(m.id, 30).catch(() => null);
      await nudge(b.howAreYou(esc(m.name.split(" ")[0]), st?.views ?? 0, st?.contacts ?? 0), 1);
    } else if (stage === 1 && since >= 14 * DAY) await nudge(b.howAreYou2, 2);
    else if (stage === 2 && since >= 14 * DAY) {
      await nudge(b.inactiveWarn, 3);
    } else if (stage === 3 && since >= 7 * DAY) {
      const saved = await adminUpdateMaster(m.id, { inactive_nudges: 4 }).then(() => true, () => false);
      if (saved) await notifyAdmin(`☎️ <b>${esc(m.name)}</b> молчит ${Math.round(idle / DAY)} дн. и не ответил(а) на 3 напоминания. Анкета на сайте, но в конце каталога. Стоит позвонить: ${esc(formatPhone(m.phone))}\nЕсли человек уехал или номер не работает — уберите анкету: ${siteUrl()}/admin/masters/${m.id}${replyHint(m.tg_chat_id, m.id)}`);
      out.toCall++;
    }
  }
  return out;
}

/** Один раз (22.12.2026): возвращаем всех, кого убрали в архив автоматически. Удалённые самими специалистами и дубли не трогаем. */
async function restoreAutoArchivedOnce() {
  const { supabase } = await import("./db");
  const sb = supabase();
  if (!sb) return;
  const key = "restore-auto-archived-2026-12";
  const seen = await sb.from("_nm_once").select("key").eq("key", key).maybeSingle();
  if (seen.error || seen.data) return;
  const back = (await adminListMasters()).filter((m) => m.archived_at && (m.archived_reason === "inactive" || m.archived_reason === "missed"));
  const names: string[] = [];
  for (const m of back) {
    // все напоминания они уже получили — заново не пишем (inactive_nudges: 4)
    const patch = { archived_at: null, archived_reason: null, ...(m.archived_reason === "inactive" ? { inactive_warned_at: m.inactive_warned_at ?? new Date().toISOString(), inactive_nudges: 4 } : {}) };
    await adminUpdateMaster(m.id, patch).then(() => names.push(m.name));
  }
  await sb.from("_nm_once").insert({ key });
  await notifyAdmin(names.length ? `↩️ Вернул из архива анкет: ${names.length} — ${names.map(esc).join(", ")}. Они в конце каталога, пока специалисты не отзовутся.` : "↩️ Проверил архив: анкет, убранных автоматически, там нет.");
}

/** По понедельникам — недельная сводка специалисту: просмотры, контакты, взятые заявки. */
const FILL_T = {
  ru: (p: number) => `📝 Анкета заполнена на ${p}%. Заполненные анкеты стоят в каталоге выше. Осталось:`,
  en: (p: number) => `📝 Your profile is ${p}% complete. Complete profiles rank higher in the catalog. Still missing:`,
  ka: (p: number) => `📝 პროფილი შევსებულია ${p}%-ით. სრული პროფილები კატალოგში უფრო მაღლაა. დარჩა:`,
};

async function sendWeeklyStats(force = false): Promise<number> {
  const weekday = new Date(todayTbilisi() + "T12:00:00Z").getUTCDay(); // 1 = понедельник
  if (weekday !== 1 && !force) return 0;
  const { masterStats } = await import("./stats");
  const { reviewStats } = await import("./reviews-db");
  const reviewsBy = await reviewStats().catch(() => new Map<string, { sum: number; n: number }>());
  let n = 0;
  for (const m of await adminListMasters()) {
    if (m.status !== "published" || m.archived_at || !m.tg_chat_id || !canGetRequests(m)) continue;
    if (m.stats_sent_at && Date.now() - new Date(m.stats_sent_at).getTime() < 6 * DAY) continue;
    const st = await masterStats(m.id, 7).catch(() => null);
    if (!st) continue;
    const b = botDict(m.lang);
    const { percent, missing } = profileSteps(m);
    const L = (["ru", "en", "ka"].includes(m.lang) ? m.lang : "ru") as "ru" | "en" | "ka";
    const stepNames = getDict(L).cabinet.steps as Record<string, string>;
    // Анкета заполнена не полностью — говорим, чего не хватает (по пунктам из кабинета), иначе — про фото и отзывы
    const tip =
      percent < 100 && missing.length
        ? `${FILL_T[L](percent)}\n${missing.slice(0, 3).map((x) => `• ${stepNames[x] ?? x}`).join("\n")}`
        : !(m.portfolio ?? []).length
          ? b.statsTipPhotos
          : !reviewsBy.get(m.id)
            ? b.statsTipReviews
            : b.statsTipDone;
    const o = OKNA[m.lang] ?? OKNA.ru;
    await sendTo(m.tg_chat_id, `${b.weeklyStats(st.views, st.contacts, st.taken)}\n\n${tip}`, [[{ text: o.today, callback_data: "slot:0" }, { text: o.tomorrow, callback_data: "slot:1" }], ...(await askReviewRow(m, !!reviewsBy.get(m.id))), [await cabinetButton(m)], [inviteButton(m.lang)]]);
    await adminUpdateMaster(m.id, { stats_sent_at: new Date().toISOString() });
    n++;
  }
  return n;
}

/** Отзывов ещё нет — под недельной сводкой кнопка с готовым сообщением для прошлых клиентов. */
async function askReviewRow(m: Master, has: boolean): Promise<{ text: string; url: string }[][]> {
  const { botUsername } = await import("./telegram");
  const bot = has ? null : await botUsername().catch(() => null);
  if (!bot) return [];
  const { askReviewShare, askReviewText } = await import("./ask-review");
  return [[{ text: askReviewText(m.lang).btn, url: askReviewShare(m.lang, `https://t.me/${bot}?start=rv_${m.id}`) }]];
}

/** Понедельник: сводка для админа — сколько людей пришло, откуда, что искали, сколько заявок и регистраций. */
async function sendAdminWeekly(force = false): Promise<boolean> {
  const weekday = new Date(todayTbilisi() + "T12:00:00Z").getUTCDay();
  if (weekday !== 1 && !force) return false;
  const { siteSummary } = await import("./site-stats");
  const { getStats } = await import("./stats-db");
  const { joinFunnel } = await import("./join-starts");
  const [site, st, prev, jf] = await Promise.all([siteSummary(7), getStats(7), getStats(14), joinFunnel(7)]);
  const sum = (k: "requests" | "signups" | "contacts" | "views") => st.days.reduce((a, d) => a + d[k], 0);
  const sumPrev = (k: "requests" | "signups" | "contacts" | "views") => prev.days.slice(0, 7).reduce((a, d) => a + d[k], 0);
  const delta = (a: number, b: number) => (b ? ` (${a >= b ? "+" : ""}${Math.round(((a - b) / b) * 100)}%)` : "");
  const src = site.sources.slice(0, 6).map((s) => `${esc(s.source)} — ${s.n}`).join(", ") || "—";
  // «никого не нашли» — только если нет никого по всей Грузии; если есть в другом городе — отдельной строкой
  const missing = site.searches.filter((s) => s.foundAll === 0).slice(0, 8).map((s) => `«${esc(s.q)}»${s.n > 1 ? ` ×${s.n}` : ""}`).join(", ");
  const otherCity = site.searches
    .filter((s) => s.found === 0 && s.foundAll > 0)
    .slice(0, 8)
    .map((s) => `«${esc(s.q)}»${s.cities.length ? ` (${s.cities.map((c) => cityLabel(c, "ru")).join(", ")})` : ""}`)
    .join(", ");
  const popular = site.searches.filter((s) => s.found > 0).slice(0, 6).map((s) => `«${esc(s.q)}»${s.n > 1 ? ` ×${s.n}` : ""}`).join(", ");
  const lines = [
    "📊 <b>Неделя на NomerOk</b>",
    "",
    `👥 Посетителей сайта: <b>${site.visitors}</b>`,
    `↪️ Откуда: ${src}`,
    `👀 Просмотров анкет: ${sum("views")}${delta(sum("views"), sumPrev("views"))}`,
    `📞 Открыли контакты: ${sum("contacts")}${delta(sum("contacts"), sumPrev("contacts"))}`,
    `📝 Заявок клиентов: ${sum("requests")}${delta(sum("requests"), sumPrev("requests"))}`,
    `🧑‍🔧 Регистрация через бота: начали ${jf.started}, открыли анкету ${jf.opened}, отправили ${jf.done}`,
    `✅ Новых анкет всего: ${sum("signups")}`,
  ];
  if (missing) lines.push("", `🔍 <b>Искали, но никого не нашли:</b> ${missing}`, "<i>— вот каких специалистов стоит позвать в первую очередь</i>");
  if (otherCity) lines.push("", `📍 <b>Не нашли в своём городе</b> (в других городах такие есть): ${otherCity}`);
  if (popular) lines.push("", `🔎 Чаще всего искали: ${popular}`);
  lines.push("", `Подробно: ${SITE_URL}/admin/stats`);
  await notifyAdmin(lines.join("\n"));
  return true;
}

/** Пауза закончилась — включаем заявки обратно и сообщаем специалисту. */
async function endExpiredPauses(): Promise<number> {
  const today = todayTbilisi();
  let n = 0;
  for (const m of await adminListMasters()) {
    if (m.is_away && m.away_until && m.away_until < today) {
      await adminUpdateMaster(m.id, { is_away: false, away_until: null });
      if (m.tg_chat_id) await sendTo(m.tg_chat_id, botDict(m.lang).autoResumed);
      n++;
    }
  }
  return n;
}

const RESENT_MARK = "[разослана повторно]";

async function onClientAnswer(cb: TgCallback, data: string) {
  const [kind, requestId, idx] = data.split(":");
  const r = await getRequest(requestId);
  await tg("answerCallbackQuery", { callback_query_id: cb.id });
  if (!r || r.client_tg_chat_id !== cb.from.id) return;
  const b = botDict(r.lang);
  const chatId = cb.from.id;
  const clearButtons = () =>
    cb.message && tg("editMessageReplyMarkup", { chat_id: chatId, message_id: cb.message.message_id, reply_markup: { inline_keyboard: [] } });
  const now = new Date().toISOString();
  const short = esc(r.description.slice(0, 60));

  if (kind === "close") {
    await clearButtons();
    if (r.status !== "done") {
      await updateRequest(r.id, { status: "done", outcome: r.outcome ?? "closed", outcome_at: r.outcome_at ?? now });
      await notifyAdmin(`🔒 Клиент закрыл заявку «${short}» (${esc(r.name || "—")})`);
    }
    return sendTo(chatId, b.closedOk);
  }
  if (kind === "later") {
    await clearButtons();
    return sendTo(chatId, b.laterOk);
  }
  if (kind === "nohelp") {
    await clearButtons();
    await updateRequest(r.id, { outcome: "none", outcome_at: now });
    await notifyAdmin(`😕 Клиенту не подошли откликнувшиеся специалисты по заявке «${short}» (${esc(r.name || "—")}, ${esc(formatPhone(r.phone))}). Клиенту предложено разослать заявку ещё раз.`);
    // Повторно разослать можно один раз — чтобы не засыпать специалистов одной и той же заявкой
    if ((r.admin_note ?? "").includes(RESENT_MARK)) return sendTo(chatId, b.resentNone, [[{ text: b.btnCatalog, url: `${siteUrl()}/${r.lang}` }]]);
    return sendTo(chatId, b.noHelpOk, [
      [{ text: b.btnResend, callback_data: `resend:${r.id}` }],
      [{ text: b.btnCatalog, url: `${siteUrl()}/${r.lang}` }],
      [{ text: b.btnClose, callback_data: `close:${r.id}` }],
    ]);
  }
  if (kind === "resend") {
    await clearButtons();
    if (r.status === "done") return sendTo(chatId, b.closedOk);
    if ((r.admin_note ?? "").includes(RESENT_MARK)) return sendTo(chatId, b.resentNone);
    const already = new Set((await adminListResponses()).filter((x) => x.request_id === r.id).map((x) => x.master_id));
    const sent = await distributeRequest(r, already.size ? already : new Set(["-"]));
    // Начинаем заново: через сутки снова спросим, удалось ли договориться
    await updateRequest(r.id, { outcome: null, outcome_at: null, followup_at: null, admin_note: `${r.admin_note ?? ""} ${RESENT_MARK}`.trim() });
    if (sent > 0) return sendTo(chatId, b.resentOk(sent));
    await notifyAdmin(`⚠️ Заявку «${short}» (${esc(r.name || "—")}, ${esc(formatPhone(r.phone))}) некому разослать повторно — найдите специалиста вручную.\n${siteUrl()}/admin`);
    return sendTo(chatId, b.resentNone);
  }
  if (kind === "deal") {
    const m = (await respondersOf(r.id))[Number(idx)];
    if (!m) return;
    await clearButtons();
    await updateRequest(r.id, { status: "in_work", outcome: "agreed", outcome_master_id: m.id, outcome_at: now });
    await notifyAdmin(`🤝 Клиент договорился с <b>${esc(m.name)}</b> по заявке «${short}»`);
    return sendTo(chatId, b.dealOk(esc(m.name)));
  }
}

/* ---------- ежедневные напоминания (запускает /api/cron/daily) ---------- */

const HOUR = 3600 * 1000;

export async function runFollowups() {
  const pausesEnded = await endExpiredPauses().catch(() => 0);
  const directMissed = await checkDirectMisses().catch((e) => (console.error("[direct]", e), 0));
  const inactivity = await checkInactivity().catch((e) => (console.error("[inactive]", e), { warned: 0, toCall: 0 }));
  const weeklyStats = await sendWeeklyStats().catch((e) => (console.error("[stats]", e), 0));
  const adminWeekly = await sendAdminWeekly().catch((e) => (console.error("[admin-weekly]", e), false));
  const joinReminders = await remindUnfinishedJoins().catch((e) => (console.error("[join-remind]", e), 0));
  const listingsArchived = await expireListings().catch((e) => (console.error("[listings]", e), 0));
  await ensureWebhookUpdates().catch(() => null);
  const out = { noResponse: 0, asked: 0, reviewInvites: 0, pausesEnded, directMissed, inactiveWarned: inactivity.warned, toCall: inactivity.toCall, weeklyStats, joinReminders, adminWeekly, listingsArchived };
  const now = Date.now();
  const list = await listRequestsForFollowup();
  for (const r of list) {
    const chatId = r.client_tg_chat_id;
    if (!chatId || (await skipFollowup(r))) continue;
    const b = botDict(r.lang);
    const age = now - new Date(r.created_at).getTime();
    const short = esc(r.description.slice(0, 60));

    // 1. Никто не взял заявку за сутки
    const justRedirected = r.direct_checked_at && now - new Date(r.direct_checked_at).getTime() < 20 * HOUR;
    if ((r.status === "new" || r.status === "sent") && !r.followup_at && age > 20 * HOUR && !justRedirected) {
      // Не оставляем клиента с ощущением «тут никого нет»: сразу даём 3–4 анкеты его направления и города
      const picks = r.master_id ? [] : await picksFor(r);
      const city = r.city ?? "batumi";
      const catUrl = seoCategoryIds().includes(r.category) ? `${siteUrl()}/${r.lang}/services/${r.category}${city !== "batumi" ? `?city=${city}` : ""}#masters` : `${siteUrl()}/${r.lang}${city !== "batumi" ? `?city=${city}` : ""}#masters`;
      const rows = picks.map((m) => [{ text: `👤 ${m.name}${m.rating ? ` · ★${m.rating.toFixed(1)}` : ""}`, url: `${siteUrl()}/${r.lang}/master/${m.slug}` }]);
      await sendTo(chatId, picks.length ? b.noResponsePicks(short) : b.noResponse(short), [
        ...rows,
        [{ text: picks.length ? b.btnAllIn(categoryPlural(r.category, r.lang)) : b.btnCatalog, url: picks.length ? catUrl : `${siteUrl()}/${r.lang}` }],
        [{ text: b.btnClose, callback_data: `close:${r.id}` }],
      ]);
      await updateRequest(r.id, { followup_at: new Date().toISOString() });
      await notifyAdmin(`⏰ Заявку «${short}» (${esc(r.name || "—")}, ${esc(formatPhone(r.phone))}) за сутки никто не взял — передайте вручную.${await gapNote(r)}\nКлиенту отправлено анкет: ${picks.length}.\n${siteUrl()}/admin`);
      out.noResponse++;
      continue;
    }

    // 2. Кто-то откликнулся — через сутки спрашиваем, удалось ли договориться
    if (r.status === "taken" && !r.followup_at && !r.outcome && age > 20 * HOUR) {
      const ms = await respondersOf(r.id);
      if (!ms.length) continue;
      const buttons = ms.slice(0, 3).map((m, i) => [{ text: b.btnDealWith(m.name.split(" ")[0]), callback_data: `deal:${r.id}:${i}` }]);
      buttons.push([{ text: b.btnLater, callback_data: `later:${r.id}` }], [{ text: b.btnNoHelp, callback_data: `nohelp:${r.id}` }]);
      await sendTo(chatId, b.followupAsk(short), buttons);
      await updateRequest(r.id, { followup_at: new Date().toISOString() });
      out.asked++;
      continue;
    }

    // 3. Договорились — через 2 дня просим отзыв
    if (r.outcome === "agreed" && r.outcome_master_id && !r.review_invited_at && r.outcome_at && now - new Date(r.outcome_at).getTime() > 44 * HOUR) {
      await sendReviewLink(chatId, undefined, r.outcome_master_id, r.id, r.lang, r.name);
      await updateRequest(r.id, { review_invited_at: new Date().toISOString(), status: "done" });
      out.reviewInvites++;
    }
  }
  // Клиенты без Telegram: им написать не можем — предупреждаем администратора, чтобы позвонил сам
  for (const r of await listStaleWithoutTg().catch(() => [])) {
    if (now - new Date(r.created_at).getTime() <= 20 * HOUR || (await skipFollowup(r))) continue;
    const short = esc(r.description.slice(0, 60));
    await notifyAdmin(`⏰ Заявку «${short}» за сутки никто не взял, а Telegram у клиента не подключён — позвоните ему сами: ${esc(r.name || "—")}, ${esc(formatPhone(r.phone))}.${await gapNote(r)}\n${siteUrl()}/admin`);
    await updateRequest(r.id, { followup_at: new Date().toISOString() });
    out.noResponse++;
  }
  return out;
}

/**
 * Заявки, по которым напоминать не нужно: спам (в том числе старый, пришедший до фильтра — помечаем его сейчас),
 * заблокированный номер, ещё не одобренная администратором или отклонённая заявка.
 */
async function skipFollowup(r: ClientRequest): Promise<boolean> {
  if (r.status === "spam") return true;
  if ("approved_at" in r && !r.approved_at) return true;
  if (spamReasons(r.description, r.name ?? "").length || (await isBlockedPhone(r.phone).catch(() => false))) {
    await updateRequest(r.id, { status: "spam" }).catch(() => null);
    return true;
  }
  return false;
}

/** До 4 анкет направления и города заявки (порядок как в каталоге: бонусы, потом случайно). */
async function picksFor(r: ClientRequest) {
  const city = r.city ?? "batumi";
  const all = await listPublishedMasters().catch(() => []);
  return all.filter((m) => !m.demo && (m.city ?? "batumi") === city && servesCategory(m, r.category)).slice(0, 4);
}

/** Строка для администратора: сколько специалистов есть по направлению заявки. */
async function gapNote(r: ClientRequest): Promise<string> {
  const city = r.city ?? "batumi";
  const [all, recv] = await Promise.all([listPublishedMasters().catch(() => []), listMastersForRequests(r.category, city).catch(() => [])]);
  const n = catalogCount(all, r.category, city);
  const head = `\n${esc(categoryLabel(r.category, "ru"))}: в каталоге ${n}, получают заявки ${recv.length}.`;
  return recv.length === 0 ? `${head}\n🕳 Специалистов, получающих такие заявки, нет — пригласите: ${siteUrl()}/admin/gaps` : head;
}

/** Отзыв опубликован — сообщаем специалисту и автору. */
export async function notifyReviewPublished(rv: Review) {
  const m = await adminGetMaster(rv.master_id);
  if (m?.tg_chat_id) {
    const b = botDict(m.lang);
    await sendTo(m.tg_chat_id, b.reviewPublishedMaster("★".repeat(rv.rating) + "☆".repeat(5 - rv.rating)), [
      [await cabinetButton(m)],
    ]);
  }
  if (m) await sendTo(rv.author_chat_id, botDict(m.lang).reviewPublishedClient(esc(m.name)));
}

async function onText(msg: TgMessage) {
  const chatId = msg.chat.id;
  const text = (msg.text ?? "").trim();

  // Ответ (Reply) на сообщение по объявлению с доски — в переписку покупателя с продавцом
  if (msg.reply_to_message?.text && text) {
    const said = await import("./board-notify").then((b) => b.replyFromTelegram(chatId, msg.reply_to_message!.text!, text)).catch(() => null);
    if (said) return void (await sendTo(chatId, said));
  }

  // Админ ответил (Reply) на «Сообщение боту» — пересылаем ответ этому человеку
  const replyTo = msg.reply_to_message?.text?.match(/#u(-?\d+)/);
  if (replyTo && text && String(chatId) === telegramChatId()) {
    const to = Number(replyTo[1]);
    const { sendAdminMessage } = await import("./admin-message");
    const ok = await sendAdminMessage(to, text, (await getMastersByChatId(to).catch(() => []))[0]?.id ?? null, "Ответ от NomerOk");
    return void (await sendTo(chatId, ok ? "✓ Ответ отправлен" : "⚠️ Не удалось отправить: возможно, человек остановил бота"));
  }
  // Админ ответил на уведомление, где нет Telegram человека (сообщение с сайта, заявка без Telegram) — переслать некуда
  if (msg.reply_to_message && text && String(chatId) === telegramChatId()) {
    const src = msg.reply_to_message.text ?? "";
    const contact = src.match(/(?:Связь|Клиент|Контакт|Телефон):\s*([^\n]+)/)?.[1]?.trim();
    return void (await sendTo(
      chatId,
      `⚠️ Этот ответ никуда не ушёл: у этого человека нет Telegram, связанного с ботом, поэтому бот не может ему написать.${contact ? `\n\nНапишите или позвоните ему сами: <b>${esc(contact)}</b>` : ""}`,
    ));
  }
  const masters = await getMastersByChatId(chatId);
  const lang = masters[0]?.lang ?? guessLang(msg.from);
  const b = botDict(lang);

  if (text === "/cabinet" || text.startsWith("/cabinet@")) {
    if (masters[0]) return sendCabinetLink(masters[0]);
    return askLoginContact(chatId, lang);
  }
  if (text === "/help" || text.startsWith("/help@")) return sendTo(chatId, b.help);
  // «Удалить профиль» — предлагаем паузу или удаление с подтверждением (без ручной работы админа)
  if (masters.some((m) => m.archived_reason !== "deleted") && (text === "/delete" || DEL_RE.test(text))) {
    const t = DEL_T[(["ru", "en", "ka"].includes(lang) ? lang : "ru") as "ru" | "en" | "ka"];
    return sendTo(chatId, t.ask, [[{ text: t.pause, callback_data: "del:pause" }], [{ text: t.del, callback_data: "del:ask" }]]);
  }
  if (text === "/alerts" || text.startsWith("/alerts@")) {
    const { activeAlerts } = await import("./realty-extras-db");
    const { alertText } = await import("./realty-daily");
    const list = await activeAlerts(chatId);
    if (!list.length) return sendTo(chatId, "Подписок на новые квартиры нет. Подписаться можно на странице любого ЖК или в разделе «Новостройки» — кнопка «🔔 Сообщать о новых квартирах».");
    return sendTo(chatId, `🔔 Ваши подписки на новые квартиры (${list.length}):`, list.map((a) => [{ text: `✖ ${alertText(a).slice(0, 50)}`, callback_data: `alx:${a.id}` }]));
  }
  if (text === "/free" || text.startsWith("/free@")) {
    await import("./feedback").then((f) => f.botAction(chatId, "free")).catch(() => null);
    if (!masters[0]) return sendTo(chatId, b.notSpecialistShort);
    return askSlots(masters[0]);
  }
  if (text === "/pause" || text.startsWith("/pause@")) {
    await import("./feedback").then((f) => f.botAction(chatId, "pause")).catch(() => null);
    if (!masters[0]) return sendTo(chatId, b.notSpecialistShort);
    return sendTo(chatId, b.pauseAsk, [
      [
        { text: b.btnWeek, callback_data: "away:7" },
        { text: b.btn2Weeks, callback_data: "away:14" },
      ],
      [
        { text: b.btnMonth, callback_data: "away:30" },
        { text: b.btnNoEnd, callback_data: "away:0" },
      ],
    ]);
  }
  if (text === "/resume" || text.startsWith("/resume@")) {
    await import("./feedback").then((f) => f.botAction(chatId, "resume")).catch(() => null);
    if (!masters[0]) return sendTo(chatId, b.notSpecialistShort);
    for (const m of masters) await adminUpdateMaster(m.id, { is_away: false, away_until: null });
    await notifyAdmin(`▶️ <b>${esc(masters[0].name)}</b> снова принимает заявки`);
    return sendTo(chatId, b.resumed);
  }

  // Человек вставил ссылку t.me/бот?start=… текстом, а не нажал её — понимаем и так
  const pasted = text.match(/[?&]start=([mr]_[a-f0-9]{16,})/i);
  if (pasted) return onStart(msg, pasted[1]);

  // Человек набрал номер телефона текстом вместо кнопки «Поделиться номером» — подсказываем
  const looksLikePhone = !/\p{L}/u.test(text) && (text.match(/\d/g) ?? []).length >= 9;
  if (looksLikePhone && !masters[0]) {
    await tg("sendMessage", {
      chat_id: chatId,
      text: b.typedPhone,
      parse_mode: "HTML",
      reply_markup: { keyboard: [[{ text: b.btnShareContact, request_contact: true }]], resize_keyboard: true, one_time_keyboard: true },
    });
    const who0 = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(" ");
    const tag0 = msg.from?.username ? ` @${msg.from.username}` : "";
    await notifyAdmin(`📱 ${esc(who0 || "—")}${esc(tag0)} ввёл(а) номер текстом вместо кнопки — бот подсказал нажать «Поделиться номером»:\n\n${esc(text)}`);
    return;
  }

  // Любое другое сообщение — пересылаем владельцу сайта
  const who = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(" ");
  const tag = msg.from?.username ? ` @${msg.from.username}` : "";
  const spec = masters[0] ? ` (специалист: ${masters[0].name})` : "";
  await import("./feedback").then((f) => f.saveInbox({ chat_id: chatId, name: who, username: msg.from?.username ?? null, master_id: masters[0]?.id ?? null, text })).catch(() => null);
  await notifyAdmin(`💬 <b>Сообщение боту</b> от ${esc(who || "—")}${esc(tag)}${esc(spec)}:\n\n${esc(text)}\n\n<i>↩️ Чтобы ответить — смахните это сообщение влево (или «Ответить») и напишите текст: бот перешлёт его человеку. Вся переписка: ${siteUrl()}/admin/messages?chat=${chatId} #u${chatId}</i>`);
  await sendTo(chatId, b.forwarded);
}

let menuChecked = false;
/** Один раз после выкладки ставим кнопку меню (кабинет в Telegram), не дожидаясь ежедневной задачи. */
async function menuButtonOnce() {
  if (menuChecked) return;
  menuChecked = true;
  const sb = supabase();
  if (!sb) return;
  const r = await sb.from("_nm_once").insert({ key: "bot-setup-v4" });
  if (r.error) return;
  await setCommands().catch(() => null); // + /zayavki в списке команд
  await ensureMenuButton(process.env.NEXT_PUBLIC_SITE_URL || "https://nomerok.ge").catch(() => null);
  await ensureWebhookUpdates().catch(() => null); // + поиск через @бота (inline_query)
  await setBotDescriptions().catch(() => null);
}

/** Описание бота: что видит человек до нажатия «Старт» и в профиле бота. */
async function setBotDescriptions() {
  const D = {
    ru: { d: "NomerOk.ge — специалисты по всей Грузии: мастера, репетиторы, врачи, юристы и другие.\n\n• Заявки и ответы специалистов\n• Кабинет специалиста\n• Контакты мастеров — сохраняются в чате\n• Сезонные напоминания по дому\n• Поиск в любом чате: напишите @бота и, например, «сантехник Батуми»", s: "Специалисты по всей Грузии: заявки, контакты, напоминания. nomerok.ge" },
    en: { d: "NomerOk.ge — specialists all over Georgia: tradespeople, tutors, doctors, lawyers and more.\n\n• Requests and replies from specialists\n• Specialist dashboard\n• Saved contacts in the chat\n• Seasonal home reminders\n• Search in any chat: type the bot's @name and e.g. “plumber Batumi”", s: "Specialists all over Georgia: requests, contacts, reminders. nomerok.ge" },
    ka: { d: "NomerOk.ge — სპეციალისტები მთელ საქართველოში.\n\n• განაცხადები და სპეციალისტების პასუხები\n• სპეციალისტის კაბინეტი\n• სეზონური შეხსენებები", s: "სპეციალისტები მთელ საქართველოში. nomerok.ge" },
  } as const;
  for (const l of ["ru", "en", "ka"] as const) {
    const lc = l === "ru" ? {} : { language_code: l };
    await tg("setMyDescription", { description: D[l].d, ...lc });
    await tg("setMyShortDescription", { short_description: D[l].s, ...lc });
  }
}

/** Поиск через @бота в любом чате: «сантехник Батуми» → карточки специалистов, которые можно отправить собеседнику. */
async function onInlineQuery(q: { id: string; from: TgUser; query: string }) {
  const { detectIntent } = await import("./search-intent");
  const { cityInText, cityIn } = await import("./cities");
  const { fuzzyHas, norm, words } = await import("./fuzzy");
  const { servesCategory } = await import("./availability");
  const l = guessLang(q.from) as "ru" | "en" | "ka";
  const text = q.query.trim().slice(0, 80);
  const site = siteUrl();
  const T = {
    ru: { hint: "Напишите, кто нужен и где", hintD: "Например: сантехник Батуми, логопед Тбилиси", from: "от", open: "👤 Анкета и контакты", all: (w: string) => `Все ${w} на NomerOk`, allD: "Фото работ, цены, отзывы", btn: "🔎 Открыть NomerOk", rev: "отз.", link: "Анкета, фото работ и контакты на NomerOk" },
    en: { hint: "Type who you need and where", hintD: "E.g. plumber Batumi, speech therapist Tbilisi", from: "from", open: "👤 Profile and contacts", all: (w: string) => `All ${w} on NomerOk`, allD: "Work photos, prices, reviews", btn: "🔎 Open NomerOk", rev: "reviews", link: "Profile, work photos and contacts on NomerOk" },
    ka: { hint: "დაწერეთ, ვინ გჭირდებათ და სად", hintD: "მაგ.: სანტექნიკოსი ბათუმი", from: "", open: "👤 ანკეტა და კონტაქტები", all: (w: string) => `ყველა ${w} NomerOk-ზე`, allD: "ფოტოები, ფასები, შეფასებები", btn: "🔎 NomerOk-ის გახსნა", rev: "შეფ.", link: "ანკეტა, ფოტოები და კონტაქტები NomerOk-ზე" },
  }[l];
  type R = Record<string, unknown>;
  const results: R[] = [];
  const article = (id: string, title: string, description: string, html: string, url: string, thumb?: string | null): R => ({
    type: "article",
    id: id.slice(0, 60),
    title,
    description,
    ...(thumb ? { thumbnail_url: thumb } : {}),
    input_message_content: { message_text: html, parse_mode: "HTML", link_preview_options: { url, prefer_small_media: true } },
    reply_markup: { inline_keyboard: [[{ text: T.open, url }]] },
  });
  if (text.length < 2) {
    results.push(article("hint", T.hint, T.hintD, `🔎 <a href="${site}/${l}">NomerOk.ge</a> — ${T.allD.toLowerCase()}`, `${site}/${l}`));
  } else {
    const cat = detectIntent(text)[0]?.cat ?? null;
    const city = cityInText(text);
    const all = (await listPublishedMasters().catch(() => [])).filter((m) => !m.demo && !m.away);
    const qw = norm(text).split(/\s+/).filter((w) => w.length >= 3);
    const hits = all
      .filter((m) => (!city || (m.city ?? "batumi") === city) && (cat ? servesCategory(m, cat) : qw.length > 0 && qw.every((w) => { const hay = norm(`${m.name} ${m.services}`); return fuzzyHas(hay, words(hay), w); })))
      .slice(0, 12);
    for (const m of hits) {
      const url = `${site}/${l}/master/${m.slug}`;
      const cityName = cityLabel(m.city ?? "batumi", l);
      const price = m.price_from != null ? `${T.from} ${money(m.price_from, curOf(m))}` : "";
      const rating = m.rating != null && m.reviews > 0 ? `★ ${m.rating.toFixed(1)} · ${m.reviews} ${T.rev}` : "";
      const desc = [cityName, price, rating].filter(Boolean).join(" · ");
      results.push(
        article(m.id, `${m.name} — ${categoryLabel(m.category, l)}`, desc, `👤 <b>${esc(m.name)}</b> — ${esc(categoryLabel(m.category, l))}\n${esc(desc)}\n\n<a href="${url}">${T.link}</a>`, url, m.photo_url),
      );
    }
    if (cat) {
      const w = `${categoryPlural(cat, l).toLowerCase()}${city ? ` ${cityIn(city, l)}` : ""}`;
      const url = city && city !== "batumi" ? `${site}/${l}?city=${city}&cat=${cat}#masters` : `${site}/${l}?cat=${cat}${city ? `&city=${city}` : ""}#masters`;
      results.push(article(`all-${cat}-${city ?? "x"}`, T.all(w), T.allD, `🔎 <b>${esc(T.all(w))}</b>\n${esc(T.allD)}: <a href="${url}">${url.replace(/^https?:\/\//, "")}</a>`, url));
    }
  }
  await tg("answerInlineQuery", { inline_query_id: q.id, results, cache_time: 300, button: { text: T.btn, start_parameter: "inline" } });
}

export async function handleUpdate(u: TgUpdate): Promise<void> {
  await menuButtonOnce().catch(() => null);
  if (u.inline_query) return void (await onInlineQuery(u.inline_query).catch((e) => console.error("[inline]", e)));
  if (u.my_chat_member && (u.my_chat_member.chat.type === "group" || u.my_chat_member.chat.type === "supergroup")) {
    const { onGroupMembership } = await import("./group-bot");
    return void (await onGroupMembership(u.my_chat_member).catch((e) => console.error("[group]", e)));
  }
  if (u.my_chat_member) return void (await onBotMembership(u.my_chat_member).catch((e) => console.error("[channel]", e)));
  if (u.channel_post) return void (await onChannelPost(u.channel_post, false).catch((e) => console.error("[channel]", e)));
  if (u.edited_channel_post) return void (await onChannelPost(u.edited_channel_post, true).catch((e) => console.error("[channel]", e)));
  // Любое действие специалиста в боте = он на связи
  const fromId = u.callback_query?.from.id ?? u.message?.from?.id;
  if (fromId) {
    const mine = await getMastersByChatId(fromId).catch(() => []);
    if (mine.length) await touchActive(mine);
  }
  if (u.callback_query) {
    const data = u.callback_query.data ?? "";
    if (data.startsWith("take:")) return void (await onTake(u.callback_query, data.slice(5)));
    if (data === "alive") return void (await onAlive(u.callback_query));
    if (data.startsWith("slot:")) return void (await onSlot(u.callback_query, data.slice(5)));
    if (data === "sub:1" || data === "sub:0") {
      await import("./feedback").then((f) => f.botAction(u.callback_query!.from.id, data === "sub:1" ? "sub_on" : "sub_off")).catch(() => null);
      return void (await onSubscribe(u.callback_query, data === "sub:1"));
    }
    if (data.startsWith("ph:")) return void (await onPhoneChoice(u.callback_query, data));
    if (data === "unarchive") return void (await onUnarchive(u.callback_query));
    if (data.startsWith("del:")) return void (await onSelfDelete(u.callback_query, data.slice(4)));
    if (data.startsWith("spam:")) return void (await onSpamMark(u.callback_query, data.slice(5)));
    if (data.startsWith("ap:") || data.startsWith("rj:")) return void (await onModerate(u.callback_query, data.slice(0, 2), data.slice(3)));
    if (/^bv[pr]:/.test(data)) return void (await onBoardReview(u.callback_query, data.slice(0, 3), data.slice(4)));
    if (/^b[phr]:/.test(data)) return void (await onBoardModerate(u.callback_query, data.slice(0, 2), data.slice(3)));
    if (data.startsWith("bax:")) {
      const cb = u.callback_query;
      const { identitiesOf } = await import("./board-profile");
      const { deleteBoardAlert } = await import("./board-db");
      for (const who of await identitiesOf(cb.from.id)) await deleteBoardAlert(who, data.slice(4));
      return void (await tg("answerCallbackQuery", { callback_query_id: cb.id, text: "Хорошо, больше не присылаем" }));
    }
    if (data.startsWith("lp:") || data.startsWith("lr:")) return void (await onListingModerate(u.callback_query, data.slice(0, 2), data.slice(3)));
    if (data.startsWith("dp:") || data.startsWith("dr:")) return void (await onDevModerate(u.callback_query, data.slice(0, 2), data.slice(3)));
    if (data.startsWith("cp:") || data.startsWith("cr:")) return void (await onCommentModerate(u.callback_query, data.slice(0, 2), data.slice(3)));
    if (data.startsWith("pp:") || data.startsWith("pr:")) return void (await onPostModerate(u.callback_query, data.slice(0, 2), data.slice(3)));
    if (data.startsWith("pa:") || data.startsWith("pd:")) return void (await onRevisionModerate(u.callback_query, data.slice(0, 2), data.slice(3)));
    if (data.startsWith("cax:")) {
      const { alertTexts, unsubscribeAlert } = await import("./category-alerts");
      const cb = u.callback_query;
      await unsubscribeAlert(cb.from.id, data.slice(4));
      await tg("answerCallbackQuery", { callback_query_id: cb.id, text: alertTexts(guessLang(cb.from)).offDone });
      const msgId = (cb.message as { message_id?: number } | undefined)?.message_id;
      if (cb.message && msgId) await tg("editMessageReplyMarkup", { chat_id: cb.message.chat.id, message_id: msgId, reply_markup: { inline_keyboard: [] } }).catch(() => null);
      return;
    }
    if (data.startsWith("nws:")) {
      const cb = u.callback_query;
      const { setNewsOptout } = await import("./client-news");
      await setNewsOptout(cb.from.id, data === "nws:0");
      await import("./feedback").then((f) => f.botAction(cb.from.id, data === "nws:0" ? "news_off" : "news_on")).catch(() => null);
      await tg("answerCallbackQuery", { callback_query_id: cb.id, text: data === "nws:0" ? "🔕 Больше не присылаем новости NomerOk" : "🔔 Снова будем присылать новости" });
      const msgId = (cb.message as { message_id?: number } | undefined)?.message_id;
      if (cb.message && msgId) await tg("editMessageReplyMarkup", { chat_id: cb.message.chat.id, message_id: msgId, reply_markup: { inline_keyboard: [] } }).catch(() => null);
      return;
    }
    if (data.startsWith("rmx:")) {
      const { reminderTexts, unsubscribeReminder } = await import("./reminders");
      const cb = u.callback_query;
      await unsubscribeReminder(cb.from.id, data.slice(4));
      await tg("answerCallbackQuery", { callback_query_id: cb.id, text: reminderTexts(guessLang(cb.from)).offDone });
      const msgId = (cb.message as { message_id?: number } | undefined)?.message_id;
      if (cb.message && msgId) await tg("editMessageReplyMarkup", { chat_id: cb.message.chat.id, message_id: msgId, reply_markup: { inline_keyboard: [] } }).catch(() => null);
      return;
    }
    if (data.startsWith("alx:")) {
      const cb = u.callback_query;
      const { activeAlerts, updateAlert } = await import("./realty-extras-db");
      const mine = (await activeAlerts(cb.from.id)).find((a) => a.id === data.slice(4));
      if (mine) await updateAlert(mine.id, { active: false });
      await tg("answerCallbackQuery", { callback_query_id: cb.id, text: mine ? "Отписались ✓" : "Уже отписаны" });
      return;
    }
    if (data.startsWith("away:")) return void (await onAway(u.callback_query, Number(data.slice(5))));
    if (data.startsWith("om:")) return void (await onOrgDecision(u.callback_query, data));
    if (/^(close|deal|later|nohelp|resend):/.test(data)) return void (await onClientAnswer(u.callback_query, data));
    await tg("answerCallbackQuery", { callback_query_id: u.callback_query.id });
    return;
  }
  const msg = u.message;
  // чаты домов и ЖК: ответ на «посоветуйте мастера» (если админ чата добавил бота)
  if (msg && (msg.chat.type === "group" || msg.chat.type === "supergroup")) {
    const { onGroupMessage } = await import("./group-bot");
    return void (await onGroupMessage(msg as unknown as import("./group-bot").GroupMessage).catch((e) => console.error("[group]", e)));
  }
  if (!msg || msg.chat.type !== "private") return;
  if (msg.contact) return void (await onContact(msg));
  if (msg.photo?.length && (await onOwnerPhoto(msg))) return;
  const text = msg.text ?? "";
  if (text.startsWith("/start")) return void (await onStart(msg, text.split(/\s+/)[1] ?? ""));
  if (text === "/my") return void (await sendMyLink(msg.chat.id, guessLang(msg.from), msg.from));
  if (text === "/invite" || text.startsWith("/invite@")) {
    await import("./feedback").then((f) => f.botAction(msg.chat.id, "invite")).catch(() => null);
    const ms = await getMastersByChatId(msg.chat.id);
    return void (await sendInvite(msg.chat.id, (ms[0]?.lang ?? guessLang(msg.from)) as string));
  }
  if (text === "/zayavki" || text === "/requests") {
    await import("./feedback").then((f) => f.botAction(msg.chat.id, "zayavki")).catch(() => null);
    const ms = await getMastersByChatId(msg.chat.id);
    if (ms[0]) return void (await askSubscribe(ms[0]));
  }
  if (text) return void (await onText(msg));
}

/* ---------- недвижимость: Telegram-каналы риелторов ---------- */

const isRealtor = (m: Master) => m.category === "realtor" || (m.extra_categories ?? []).includes("realtor");

/** Бота добавили/удалили в канале. Привязываем канал к риелтору, который добавил. */
async function onBotMembership(u: TgMemberUpdate) {
  if (u.chat.type !== "channel") return;
  const { saveChannel, removeChannel, getChannel } = await import("./realty-db");
  const st = u.new_chat_member.status;
  if (st === "left" || st === "kicked") {
    const had = await getChannel(u.chat.id);
    await removeChannel(u.chat.id);
    if (had) {
      const m = await adminGetMaster(had.master_id);
      if (m?.tg_chat_id) await sendTo(m.tg_chat_id, `ℹ️ Канал «${esc(u.chat.title ?? "")}» отключён от NomerOk — новые посты больше не превращаются в объявления.`).catch(() => null);
    }
    return;
  }
  if (st !== "administrator") return;
  const masters = (await getMastersByChatId(u.from.id)).filter(isRealtor);
  if (!masters.length) {
    await sendTo(u.from.id, `🏠 Чтобы посты канала превращались в объявления на NomerOk, нужна анкета риелтора, привязанная к этому Telegram. Как это сделать: ${siteUrl()}/ru/realty/agents — потом добавьте бота в канал ещё раз.`).catch(() => null);
    return;
  }
  await saveChannel({ chat_id: u.chat.id, master_id: masters[0].id, title: u.chat.title ?? null, username: u.chat.username ?? null });
  await sendTo(
    u.from.id,
    `✅ Канал «${esc(u.chat.title ?? "")}» подключён к NomerOk.\n\nТеперь каждый новый пост с фото и описанием квартиры (цена, комнаты, площадь) сам становится объявлением на сайте. Цену, комнаты, площадь и район бот находит в тексте — если что-то не так, поправьте в кабинете.\n\nОбъявления живут ${60} дней, потом уходят в архив — продлить можно одной кнопкой.`,
    [[{ text: "🏠 Мои объявления", url: `${siteUrl()}/ru/cabinet?tab=realty` }]],
  ).catch(() => null);
}

/** Пост в канале → объявление. Альбом приходит несколькими сообщениями с одним media_group_id. */
async function onChannelPost(msg: TgMessage & { chat: TgChat }, edited: boolean) {
  const { getChannel, listingByTgKey, createListing, updateListing } = await import("./realty-db");
  const { parseListingText, autoTitle, MAX_PHOTOS } = await import("./realty");
  const ch = await getChannel(msg.chat.id);
  if (!ch) return;
  const m = await adminGetMaster(ch.master_id);
  if (!m || m.status === "rejected" || m.archived_at) return;
  const key = `${msg.chat.id}:${msg.media_group_id ?? msg.message_id}`;
  const text = (msg.caption ?? msg.text ?? "").trim();
  const link = msg.chat.username ? `https://t.me/${msg.chat.username}/${msg.message_id}` : null;
  const existing = await listingByTgKey(key);

  // фото: самое большое из вариантов
  let photoUrl: string | null = null;
  if (msg.photo?.length && !edited) {
    const best = msg.photo[msg.photo.length - 1];
    const f = await downloadTelegramFile(best.file_id).catch(() => null);
    if (f) photoUrl = await uploadPhoto(`${m.id}/realty`, new Blob([f.data], { type: f.type }), f.type === "image/png" ? "png" : "jpg").catch(() => null);
  }

  if (existing) {
    const patch: Record<string, unknown> = {};
    if (photoUrl && existing.photos.length < MAX_PHOTOS) patch.photos = [...existing.photos, photoUrl];
    if (text) {
      const p = parseListingText(text, { city: m.city ?? "batumi" });
      Object.assign(patch, {
        description: text.slice(0, 4000),
        title: p.title || existing.title,
        ...(p.deal ? { deal: p.deal } : {}),
        ...(p.rooms != null ? { rooms: p.rooms } : {}),
        ...(p.area ? { area: p.area } : {}),
        ...(p.floor ? { floor: p.floor } : {}),
        ...(p.price ? { price: p.price, currency: p.currency } : {}),
        ...(p.district ? { district: p.district } : {}),
        ...(p.floor_n != null ? { floor_n: p.floor_n } : {}),
        ...(p.floors_total ? { floors_total: p.floors_total } : {}),
        ...(p.building ? { building: p.building } : {}),
        ...(p.condition ? { condition: p.condition } : {}),
        ...(p.heating ? { heating: p.heating } : {}),
        ...(p.parking ? { parking: p.parking } : {}),
        ...(p.amenities.length ? { amenities: p.amenities } : {}),
        ...(p.bathrooms != null ? { bathrooms: p.bathrooms } : {}),
        ...(p.deposit && (p.deal ?? existing.deal) === "rent" ? { deposit: p.deposit } : {}),
      });
    }
    if (Object.keys(patch).length) {
      await updateListing(existing.id, patch as never);
      const { refreshQuality } = await import("./realty-db");
      await refreshQuality(existing.id).catch(() => null);
    }
    return;
  }
  if (edited) return;
  // Новый пост: только с фото и похожий на объявление (для альбома текст приходит в первом сообщении)
  if (!photoUrl) return;
  const p = parseListingText(text, { city: m.city ?? "batumi" });
  if (!text || !p.looksLikeListing) {
    // фото без текста — возможно, часть альбома, текст придёт в другом сообщении: сохраняем черновик
    if (!msg.media_group_id) return;
  }
  const deal = p.deal ?? "rent";
  const base = { deal, kind: p.kind, rooms: p.rooms, area: p.area, district: p.district };
  const ready = !!text && p.looksLikeListing;
  const l = await createListing({
    master_id: m.id,
    city: p.city,
    ...base,
    floor: p.floor,
    floor_n: p.floor_n,
    floors_total: p.floors_total,
    building: p.building,
    condition: p.condition,
    heating: p.heating,
    parking: p.parking,
    amenities: p.amenities,
    bathrooms: p.bathrooms,
    deposit: deal === "rent" ? p.deposit : null,
    price: p.price,
    currency: p.currency,
    address: null,
    lat: null,
    lng: null,
    title: p.title || autoTitle(base, "ru"),
    description: text ? text.slice(0, 4000) : null,
    photos: [photoUrl],
    status: ready && ch.auto_publish ? "published" : "draft",
    source: "telegram",
    tg_key: key,
    tg_link: link,
  }).catch(async () => {
    // другое фото того же альбома успело создать объявление — просто добавим фото к нему
    const again = await listingByTgKey(key);
    if (again && again.photos.length < MAX_PHOTOS) await updateListing(again.id, { photos: [...again.photos, photoUrl!] });
    return null;
  });
  if (!l) return;
  if (m.tg_chat_id && ready) {
    await sendTo(
      m.tg_chat_id,
      l.status === "published"
        ? `🏠 Пост из «${esc(ch.title ?? "канала")}» опубликован на NomerOk: <b>${esc(l.title)}</b>.\nПроверьте цену, комнаты и район — если бот ошибся, поправьте.`
        : `📝 Пост из «${esc(ch.title ?? "канала")}» сохранён как черновик: <b>${esc(l.title)}</b>. Проверьте и опубликуйте.`,
      [[{ text: "Открыть объявление", url: `${siteUrl()}/ru/cabinet?tab=realty&edit=${l.id}` }]],
    ).catch(() => null);
  }
}

/** Архив истёкших объявлений и предупреждение за 3 дня (ежедневно). */
async function expireListings(): Promise<number> {
  const { listingsToExpire, updateListing } = await import("./realty-db");
  const { expired, soon } = await listingsToExpire().catch(() => ({ expired: [], soon: [] }));
  for (const l of expired) await updateListing(l.id, { status: "archived" });
  const byMaster = new Map<string, number>();
  const byOwner = new Map<number, number>();
  for (const l of soon) {
    await updateListing(l.id, { expire_warned_at: new Date().toISOString() });
    if (l.master_id) byMaster.set(l.master_id, (byMaster.get(l.master_id) ?? 0) + 1);
    else if (l.owner_chat_id) byOwner.set(l.owner_chat_id, (byOwner.get(l.owner_chat_id) ?? 0) + 1);
  }
  for (const [chat, n] of byOwner) {
    await sendTo(chat, `⏳ ${n} ваш(их) объявлений на NomerOk уйдут в архив через 3 дня. Если объект ещё актуален — продлите одной кнопкой.`, [[{ text: "Мои объявления", url: `${siteUrl()}/ru/realty/my` }]]).catch(() => null);
  }
  for (const [mid, n] of byMaster) {
    const m = await adminGetMaster(mid);
    if (m?.tg_chat_id) await sendTo(m.tg_chat_id, `⏳ ${n} ваш(их) объявлений на NomerOk уйдут в архив через 3 дня. Если квартира ещё актуальна — продлите одной кнопкой в кабинете.`, [[{ text: "Продлить", url: `${siteUrl()}/ru/cabinet?tab=realty` }]]).catch(() => null);
  }
  return expired.length;
}

/** Вебхук должен получать посты каналов — проверяем раз в день и переподключаем при необходимости. */
async function ensureWebhookUpdates(): Promise<void> {
  const info = await tg<{ url?: string; allowed_updates?: string[] }>("getWebhookInfo", {}).catch(() => null);
  const secret = webhookSecret();
  if (!info?.url || !secret) return;
  if (ALLOWED_UPDATES.every((x) => (info.allowed_updates ?? []).includes(x))) return;
  await tg("setWebhook", { url: info.url, secret_token: secret, allowed_updates: ALLOWED_UPDATES });
}

const SAVE_T = {
  ru: { open: "👤 Анкета, фото работ, отзывы", write: "💬 Написать в Telegram", req: "📝 Написать через сайт", foot: "Карточка останется в этом чате — номер не потеряется. Ещё бот присылает ответы на ваши заявки и сезонные напоминания по дому.", from: "от", none: "Специалист больше не принимает заявки через NomerOk." },
  en: { open: "👤 Profile, work photos, reviews", write: "💬 Message in Telegram", req: "📝 Message via the site", foot: "This card stays in the chat, so the number won't get lost. The bot also sends replies to your requests and seasonal home reminders.", from: "from", none: "This specialist no longer takes requests via NomerOk." },
  ka: { open: "👤 ანკეტა, ფოტოები, შეფასებები", write: "💬 მიწერა Telegram-ში", req: "📝 მიწერა საიტით", foot: "ბარათი ამ ჩატში დარჩება — ნომერი არ დაიკარგება.", from: "", none: "სპეციალისტი აღარ იღებს განაცხადებს NomerOk-ით." },
} as const;

/** Карточка специалиста с контактами — человеку в бот (кнопка «Сохранить контакты в Telegram» в анкете). */
async function sendSavedCard(chatId: number, raw: string, lang: string) {
  const l = (lang === "en" || lang === "ka" ? lang : "ru") as keyof typeof SAVE_T;
  const t = SAVE_T[l];
  const hex = raw.replace(/[^a-f0-9]/gi, "").toLowerCase();
  if (hex.length !== 32) return;
  const id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  const m = await adminGetMaster(id).catch(() => null);
  if (!m || m.status !== "published" || m.archived_at) return void (await sendTo(chatId, t.none));
  // как «Показать контакты» на сайте: засчитываем специалисту открытие контактов
  const c = await revealContacts(m.id, `tg:${chatId}`).catch(() => null);
  // и кладём в избранное — тогда он виден и в кабинете клиента на сайте
  await import("./client-db").then((x) => x.addClientFav(chatId, m.slug)).catch(() => null);
  const phone = c?.phone && !isFakePhone(c.phone) ? formatPhone(c.phone) : null;
  const tgUser = (c?.telegram ?? "").replace(/^@/, "");
  const site = siteUrl();
  const price = m.price_from != null ? `💰 ${t.from} ${money(m.price_from, curOf(m))}${m.price_unit ? ` / ${esc(m.price_unit)}` : ""}` : "";
  const text = [
    `👤 <b>${esc(m.name)}</b> — ${esc(categoryLabel(m.category, l))}, ${esc(cityLabel(m.city ?? "batumi", l))}`,
    price,
    phone ? `📞 ${esc(phone)}` : "",
    tgUser ? `✈️ @${esc(tgUser)}` : "",
    "",
    `<i>${t.foot}</i>`,
  ]
    .filter((x, i, a) => x || (i > 0 && a[i - 1]))
    .join("\n");
  await sendTo(chatId, text, [
    [{ text: t.open, url: `${site}/${l}/master/${m.slug}` }],
    ...(tgUser ? [[{ text: t.write, url: `https://t.me/${tgUser}` }]] : []),
    [{ text: t.req, url: `${site}/${l}/master/${m.slug}/message` }],
  ]);
}

/** Описание заявки для специалиста + дом/ЖК, если клиент указал. */
function descWithBuilding(r: { description: string; building?: string | null }) {
  return esc(r.description) + (r.building ? `\n🏢 ${esc(r.building)}` : "");
}

/* ---------- подключение бота к сайту ---------- */

export async function setupBot(baseUrl: string, secret: string): Promise<{ ok: boolean; url: string }> {
  const url = `${baseUrl.replace(/\/$/, "")}/api/telegram/webhook`;
  const ok = await tg("setWebhook", { url, secret_token: secret, allowed_updates: ALLOWED_UPDATES });
  await setCommands();
  await ensureMenuButton(baseUrl).catch(() => null);
  return { ok: ok !== null, url };
}

const inviteButton = (lang: string) => {
  const l = (lang === "en" || lang === "ka" ? lang : "ru") as "ru" | "en" | "ka";
  return { text: INVITE_UI[l].btn, url: inviteShareUrl(l) };
};

/** «Пригласить коллегу»: готовый текст + кнопка, которая открывает выбор чата в Telegram. */
async function sendInvite(chatId: number, lang: string) {
  const l = (lang === "en" || lang === "ka" ? lang : "ru") as "ru" | "en" | "ka";
  const t = INVITE_UI[l];
  const text = `<b>${t.title}</b>\n\n${esc(t.lead)}\n\n<i>${esc(INVITE_TEXT[l])} ${inviteLink(l)}</i>`;
  return sendTo(chatId, text, [[{ text: t.send, url: inviteShareUrl(l) }]]);
}

const ZAYAVKI_CMD = { ru: "Заявки: включить или выключить", en: "Requests: turn on or off", ka: "განაცხადები: ჩართვა ან გამორთვა" } as const;

/** Список команд — появляется, когда человек набирает «/» в чате с ботом. */
async function setCommands() {
  for (const lang of ["ru", "en", "ka"] as const) {
    const b = botDict(lang);
    await tg("setMyCommands", {
      commands: [
        { command: "cabinet", description: b.commands.cabinet },
        { command: "zayavki", description: ZAYAVKI_CMD[lang] },
        { command: "free", description: b.commands.free },
        { command: "pause", description: b.commands.pause },
        { command: "resume", description: b.commands.resume },
        { command: "invite", description: INVITE_UI[lang].cmd },
        { command: "alerts", description: "Подписки на новые квартиры" },
        { command: "help", description: b.commands.help },
      ],
      ...(lang === "ru" ? {} : { language_code: lang }),
    });
  }
}

/** Кнопка меню бота «NomerOk»: открывает сайт внутри Telegram и сразу входит в кабинет (Mini App). */
export async function ensureMenuButton(baseUrl: string) {
  return tg("setChatMenuButton", { menu_button: { type: "web_app", text: "NomerOk", web_app: { url: `${baseUrl.replace(/\/$/, "")}/ru/tg` } } });
}

/** Ссылка для подключения Telegram специалистом (для админки и после анкеты). */
export async function masterTelegramLink(m: Pick<Master, "tg_link_token">): Promise<string | null> {
  const { botLink } = await import("./telegram");
  return botLink(`m_${m.tg_link_token}`);
}
