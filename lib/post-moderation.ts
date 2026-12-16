import "server-only";
import type { Post } from "./posts-db";
import { lineDiff } from "./text-diff";
import { RUBRICS, type Rubric } from "./articles";
import type { Master } from "./types";
import { escapeHtml, notifyAdmin, replyHint, sendTo, telegramChatId } from "./telegram";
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
    replyHint(m.tg_chat_id, m.id),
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
    ? `🎉 Ваша статья «${escapeHtml(p.title)}» опубликована в журнале NomerOk:\n${SITE_URL}/ru/guide/${p.slug}\n\nПоделитесь ссылкой с клиентами — внизу статьи есть блок с вашей анкетой.\n\nЗаметили ошибку? Исправить можно в кабинете → «Статьи» → «Исправить»: ${SITE_URL}/ru/cabinet?tab=articles`
    : `Статью «${escapeHtml(p.title)}» пока не опубликовали.${p.reject_reason ? `\n\nПричина: ${escapeHtml(p.reject_reason)}` : ""}\n\nИсправить и отправить снова можно в кабинете: ${SITE_URL}/ru/cabinet?tab=articles`;
  await sendTo(m.tg_chat_id, text).catch(() => null);
}

/* ---------- правки опубликованных статей ---------- */

const cut = (t: string, n = 220) => (t.length > n ? t.slice(0, n - 1) + "…" : t);

/** Коротко, что поменялось: для сообщения админу. */
export function revisionSummary(p: Post): string[] {
  const r = p.revision;
  if (!r) return [];
  const out: string[] = [];
  if (r.title !== p.title) out.push(`Заголовок: «${escapeHtml(cut(r.title, 140))}»`);
  if (r.lead !== p.lead) out.push(`Описание: «${escapeHtml(cut(r.lead))}»`);
  if (r.rubric !== p.rubric) out.push(`Рубрика: ${escapeHtml(RUBRICS[r.rubric as Rubric]?.label ?? r.rubric)}`);
  if (r.cover_url !== p.cover_url) out.push("Новая обложка");
  const d = lineDiff(p.body, r.body).filter((x) => x.op !== "=");
  const minus = d.filter((x) => x.op === "-");
  const plus = d.filter((x) => x.op === "+");
  if (minus.length) out.push(`<b>Убрано:</b>\n${minus.slice(0, 5).map((x) => `− «${escapeHtml(cut(x.text))}»`).join("\n")}${minus.length > 5 ? `\n…и ещё строк: ${minus.length - 5}` : ""}`);
  if (plus.length) out.push(`<b>Добавлено:</b>\n${plus.slice(0, 5).map((x) => `+ «${escapeHtml(cut(x.text))}»`).join("\n")}${plus.length > 5 ? `\n…и ещё строк: ${plus.length - 5}` : ""}`);
  return out.length ? out : ["Текст тот же — изменений нет"];
}

export async function askAdminToReviewEdit(p: Post, m: Master) {
  const html = [
    `✏️ <b>Правка статьи</b> — на проверке. На сайте пока прежний текст.`,
    `<b>${escapeHtml(p.title)}</b>`,
    `Автор: <a href="${SITE_URL}/ru/master/${m.slug}">${escapeHtml(m.name)}</a>`,
    "",
    ...revisionSummary(p),
    `\nВсе изменения: ${SITE_URL}/admin/posts/${p.id}`,
    replyHint(m.tg_chat_id, m.id),
  ].join("\n");
  const chat = telegramChatId();
  const sent = chat
    ? await sendTo(chat, html, [[{ text: "✅ Применить правку", callback_data: `pa:${p.id}` }, { text: "✖️ Отклонить", callback_data: `pd:${p.id}` }]]).catch(() => null)
    : null;
  if (!sent) await notifyAdmin(html).catch(() => false);
}

/** Применить правку автора: новый текст выходит на сайте, автору — сообщение. */
export async function applyRevision(p: Post, m: Master | null): Promise<Post> {
  const r = p.revision;
  if (!r) return p;
  const { savePost } = await import("./posts-db");
  const saved = await savePost({ ...p, title: r.title, lead: r.lead, body: r.body, rubric: r.rubric, cover_url: r.cover_url, revision: null });
  if (m?.tg_chat_id) await sendTo(m.tg_chat_id, `✅ Правка в статье «${escapeHtml(saved.title)}» уже на сайте:\n${SITE_URL}/ru/guide/${saved.slug}`).catch(() => null);
  return saved;
}

/** Отклонить правку: на сайте остаётся прежний текст, автору — причина. */
export async function declineRevision(p: Post, m: Master | null, reason?: string): Promise<Post> {
  const { savePost } = await import("./posts-db");
  const saved = await savePost({ ...p, revision: null });
  if (m?.tg_chat_id)
    await sendTo(
      m.tg_chat_id,
      `Правку к статье «${escapeHtml(p.title)}» пока не приняли — на сайте осталась прежняя версия.${reason ? `\n\nПричина: ${escapeHtml(reason)}` : ""}\n\nМожно исправить ещё раз в кабинете: ${SITE_URL}/ru/cabinet?tab=articles`,
    ).catch(() => null);
  return saved;
}
