import "server-only";
import type { Post } from "./posts-db";
import type { Master } from "./types";
import { escapeHtml, notifyAdmin, sendTo, telegramChatId } from "./telegram";
import { SITE_URL } from "./site";

/* Статьи специалистов: уведомление админу с кнопками и ответ автору после проверки. */

export async function askAdminToReview(p: Post, m: Master, again: boolean) {
  const words = p.body.split(/\s+/).filter(Boolean).length;
  const html = [
    `✍️ <b>${again ? "Статья исправлена" : "Статья от специалиста"}</b> — на проверке`,
    `<b>${escapeHtml(p.title)}</b>`,
    `Автор: <a href="${SITE_URL}/ru/master/${m.slug}">${escapeHtml(m.name)}</a> · ${words} слов`,
    p.lead ? `\n${escapeHtml(p.lead.slice(0, 400))}` : "",
    `\nПрочитать и поправить: ${SITE_URL}/admin/posts/${p.id}`,
  ]
    .filter(Boolean)
    .join("\n");
  const chat = telegramChatId();
  const sent = chat
    ? await sendTo(chat, html, [[{ text: "✅ Опубликовать", callback_data: `pp:${p.id}` }, { text: "🗑 Отклонить", callback_data: `pr:${p.id}` }]]).catch(() => null)
    : null;
  if (!sent) await notifyAdmin(html).catch(() => false);
}

/** Сообщить автору в Telegram, если он подключён к боту. */
export async function tellAuthor(p: Post, m: Master | null, ok: boolean) {
  if (!m?.tg_chat_id) return;
  const text = ok
    ? `🎉 Ваша статья «${escapeHtml(p.title)}» опубликована в журнале NomerOk:\n${SITE_URL}/ru/guide/${p.slug}\n\nПоделитесь ссылкой с клиентами — внизу статьи есть блок с вашей анкетой.`
    : `Статью «${escapeHtml(p.title)}» пока не опубликовали.${p.reject_reason ? `\n\nПричина: ${escapeHtml(p.reject_reason)}` : ""}\n\nИсправить и отправить снова можно в кабинете: ${SITE_URL}/ru/cabinet?tab=articles`;
  await sendTo(m.tg_chat_id, text).catch(() => null);
}
