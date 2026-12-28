import "server-only";
import { BOARD_DAYS, boardPrice, catOf, forbiddenHit, matchesFilter, subOf, type BoardItem } from "./board";
import { addMessage, boardAlerts, boardToExpire, getBoardItem, getChat, publishPatch, updateBoardItem, type BoardChat } from "./board-db";
import { getReview, identitiesOf, notifyTarget, updateReview, type BoardReview } from "./board-profile";
import { cityLabel } from "./cities";
import { SITE_URL } from "./site";
import { escapeHtml, notifyAdmin, sendTo, telegramChatId } from "./telegram";

/* Доска объявлений: проверка администратором, сообщения продавцам и покупателям, подписки, срок. */

const itemUrl = (id: string) => `${SITE_URL}/ru/board/item/${id}`;
const MY = `${SITE_URL}/ru/board/my`;

/** Написать пользователю доски: в его Telegram (свой или подключённый), иначе на почту. */
const tell = async (chatId: number, ...rest: Parameters<typeof sendTo> extends [unknown, ...infer R] ? R : never) => sendTo(await notifyTarget(chatId), ...rest).catch(() => null);

/** Новое объявление (или изменённое уже опубликованное) — админу с кнопками. */
export async function askAdminAboutItem(i: BoardItem, edited = false) {
  const hit = forbiddenHit(`${i.title}\n${i.description ?? ""}`);
  const text = [
    edited ? "✏️ <b>Объявление на доске изменили</b> (остаётся на сайте)" : "📦 <b>Новое объявление на доске — на проверке</b>",
    `${catOf(i.cat)?.label.ru} · ${subOf(i.cat, i.sub)?.label.ru} · ${cityLabel(i.city, "ru")}${i.district ? `, ${escapeHtml(i.district)}` : ""}`,
    `<b>${escapeHtml(i.title)}</b> — ${escapeHtml(boardPrice(i, "ru"))}`,
    i.description ? escapeHtml(i.description.slice(0, 500)) : "",
    `📷 Фото: ${i.photos.length}`,
    `<b>Кто:</b> ${escapeHtml(i.contact_name || "—")}, ${escapeHtml(i.contact_phone || "без телефона")}`,
    hit ? `⚠️ В тексте есть слово «${escapeHtml(hit)}» — проверьте, не запрещённый ли товар` : "",
    `${SITE_URL}/admin/board${edited ? "" : "?s=pending"}`,
  ]
    .filter(Boolean)
    .join("\n");
  const chat = telegramChatId();
  if (chat) {
    const buttons = edited ? [[{ text: "Открыть", url: itemUrl(i.id) }, { text: "🚫 Скрыть", callback_data: `bh:${i.id}` }]] : [[{ text: "✅ Опубликовать", callback_data: `bp:${i.id}` }, { text: "🗑 Отклонить", callback_data: `br:${i.id}` }]];
    if (await sendTo(chat, text, buttons).catch(() => false)) return;
  }
  await notifyAdmin(text);
}

/** «Опубликовать»: срок, место в ленте, сообщение продавцу и подписчикам поиска. */
export async function publishItem(id: string): Promise<boolean> {
  const i = await getBoardItem(id);
  if (!i || i.status === "published") return false;
  await updateBoardItem(i.id, { ...publishPatch(!i.published_at), reports: 0 });
  const inTg = (await notifyTarget(i.owner_chat_id)) > 0;
  await tell(i.owner_chat_id, `✅ Ваше объявление на сайте: «${escapeHtml(i.title)}».\n\nОно проживёт ${BOARD_DAYS} дней, продлить можно одной кнопкой. ${inTg ? "Когда вам напишут, сообщение придёт сюда — отвечать можно прямо в этом чате." : "Когда вам напишут, пришлём письмо со ссылкой на переписку."}`, [
    [{ text: "Открыть объявление", url: itemUrl(i.id) }],
    [{ text: "Мои объявления", url: MY }],
  ]);
  if (!i.published_at) await notifyAlerts({ ...i, status: "published" }).catch((e) => console.error("[board alerts]", e));
  return true;
}

export async function rejectItem(id: string): Promise<boolean> {
  const i = await getBoardItem(id);
  if (!i) return false;
  await updateBoardItem(i.id, { status: "draft" });
  await tell(i.owner_chat_id, `Объявление «${escapeHtml(i.title)}» пока не прошло проверку. Чаще всего дело в мелочах: нет фото самой вещи, рубрика не та, цена не похожа на настоящую или такое у нас продавать нельзя.\n\nПоправьте и отправьте ещё раз — посмотрим снова.`, [
    [{ text: "Исправить", url: `${MY}?edit=${i.id}` }],
    [{ text: "Что нельзя размещать", url: `${SITE_URL}/ru/board/rules` }],
  ]).catch(() => null);
  return true;
}

/** Сохранённые поиски: новое подходящее объявление — сразу в Telegram (не больше 300 за раз). */
async function notifyAlerts(i: BoardItem) {
  const seen = new Set<number>([i.owner_chat_id]);
  let sent = 0;
  for (const a of await boardAlerts()) {
    if (seen.has(a.chat_id) || sent >= 300 || !matchesFilter(i, a.query)) continue;
    seen.add(a.chat_id);
    sent++;
    await tell(a.chat_id, `🔔 Новое по вашему поиску «${escapeHtml(a.label)}»:\n\n<b>${escapeHtml(i.title)}</b> — ${escapeHtml(boardPrice(i, "ru"))}\n📍 ${cityLabel(i.city, "ru")}`, [
      [{ text: "Посмотреть", url: itemUrl(i.id) }],
      [{ text: "Больше не присылать", callback_data: `bax:${a.id}` }],
    ]).catch(() => null);
  }
}

/* ---------- переписка ---------- */

export const sideOf = (c: BoardChat, chatId: number): "buyer" | "seller" | null => (c.buyer_chat_id === chatId ? "buyer" : c.seller_chat_id === chatId ? "seller" : null);

/** Записать сообщение и переслать второму в Telegram (или на почту, если вошёл по почте). */
export async function sendBoardMessage(c: BoardChat, side: "buyer" | "seller", text: string): Promise<void> {
  await addMessage(c, side, text);
  const i = await getBoardItem(c.item_id);
  const to = side === "buyer" ? c.seller_chat_id : c.buyer_chat_id;
  const from = (side === "buyer" ? c.buyer_name : c.seller_name) || (side === "buyer" ? "Покупатель" : "Продавец");
  const target = await notifyTarget(to);
  // на почту — одно письмо, пока человек не заглянет в переписку: иначе живая беседа съест дневной лимит писем
  if (target < 0 && (side === "buyer" ? c.seller_unread : c.buyer_unread) > 0) return;
  const tail = target > 0 ? `\n\n<i>↩️ Ответить: смахните это сообщение влево и напишите текст.</i>\n#c${c.code}` : "";
  await sendTo(target, `💬 <b>${escapeHtml(from)}</b> пишет по объявлению «${escapeHtml(i?.title ?? "")}»:\n\n${escapeHtml(text)}${tail}`, [[{ text: "Открыть переписку", url: `${SITE_URL}/ru/board/messages?chat=${c.id}` }]]).catch(() => null);
}

/** Ответ из Telegram (Reply на сообщение с меткой #c…). null — это не наша метка. */
export async function replyFromTelegram(chatId: number, source: string, text: string): Promise<string | null> {
  // метку бот ставит в самом конце — в тексте собеседника такая же строка не считается
  const code = source.match(/#c([0-9a-f]{10})\s*$/)?.[1];
  if (!code) return null;
  const c = await getChat({ code });
  const side = c && (await identitiesOf(chatId)).map((x) => sideOf(c, x)).find(Boolean);
  if (!c || !side) return "Переписка не найдена: возможно, объявление уже удалили.";
  await sendBoardMessage(c, side, text.slice(0, 1500));
  return "✓ Отправлено";
}

/* ---------- отзывы о продавцах ---------- */

const OUTCOME = { deal: "сделка состоялась", nodeal: "не договорились", talk: "только общались" } as const;

export async function askAdminAboutReview(r: BoardReview, sellerName: string) {
  const text = [
    "⭐ <b>Отзыв о продавце на доске — на проверке</b>",
    `${"★".repeat(r.stars)}${"☆".repeat(5 - r.stars)}, ${OUTCOME[r.outcome]}`,
    `<b>О ком:</b> ${escapeHtml(sellerName || "—")}${r.item_title ? `, «${escapeHtml(r.item_title)}»` : ""}`,
    `<b>Кто:</b> ${escapeHtml(r.author_name || "—")}`,
    r.text ? escapeHtml(r.text) : "<i>без текста</i>",
  ].join("\n");
  const chat = telegramChatId();
  if (chat && (await sendTo(chat, text, [[{ text: "✅ Опубликовать", callback_data: `bvp:${r.id}` }, { text: "🗑 Отклонить", callback_data: `bvr:${r.id}` }]]).catch(() => false))) return;
  await notifyAdmin(`${text}\n${SITE_URL}/admin/board?s=reviews`);
}

/** Опубликовать или отклонить отзыв. false — уже решено раньше. */
export async function decideReview(id: string, ok: boolean): Promise<boolean> {
  const r = await getReview(id);
  if (!r || r.status !== "pending") return false;
  await updateReview(id, { status: ok ? "published" : "rejected" });
  if (ok)
    await tell(r.seller_chat_id, `⭐ О вас написали отзыв на доске: ${"★".repeat(r.stars)}${"☆".repeat(5 - r.stars)}${r.text ? `\n\n${escapeHtml(r.text)}` : ""}\n\nНа него можно ответить, ответ увидят все.`, [[{ text: "Посмотреть и ответить", url: `${SITE_URL}/ru/board/profile#reviews` }]]);
  return true;
}

/* ---------- раз в день ---------- */

export async function boardDaily(): Promise<{ expired: number; warned: number }> {
  const { expired, soon } = await boardToExpire();
  for (const i of expired) await updateBoardItem(i.id, { status: "archived", close_reason: "expired" });
  const remind = async (list: BoardItem[], text: (n: number, title: string) => string) => {
    const by = new Map<number, BoardItem[]>();
    for (const i of list) by.set(i.owner_chat_id, [...(by.get(i.owner_chat_id) ?? []), i]);
    for (const [chat, xs] of by) await tell(chat, text(xs.length, escapeHtml(xs[0].title)), [[{ text: "Мои объявления", url: MY }]]).catch(() => null);
  };
  for (const i of soon) await updateBoardItem(i.id, { expire_warned_at: new Date().toISOString() });
  await remind(soon, (n, t) => (n === 1 ? `⏳ Через 3 дня объявление «${t}» уйдёт в архив. Если вещь ещё ищет хозяина — продлите одной кнопкой.` : `⏳ Через 3 дня в архив уйдут ваши объявления (${n}). Если они ещё актуальны — продлите в «Моих объявлениях».`));
  await remind(expired, (n, t) => (n === 1 ? `📦 Объявление «${t}» ушло в архив: прошло ${BOARD_DAYS} дней. Вернуть его на сайт можно одной кнопкой.` : `📦 Ваши объявления (${n}) ушли в архив: прошло ${BOARD_DAYS} дней. Вернуть их можно в «Моих объявлениях».`));
  return { expired: expired.length, warned: soon.length };
}
