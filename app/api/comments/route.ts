import { NextResponse } from "next/server";
import { journalArticle } from "@/lib/journal";
import { createComment } from "@/lib/comments-db";
import { dailyQuota } from "@/lib/spam-guard";
import { escapeHtml, notifyAdmin, sendTo, telegramChatId } from "@/lib/telegram";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request-info";
import { SITE_URL } from "@/lib/site";

// Ссылки в комментариях не принимаем: так почти весь рекламный спам отсекается сразу
const LINK = /https?:\/\/|www\.|t\.me\/|\b[a-z0-9-]+\.(com|ru|ge|net|org|io|me|info|biz|xyz|site|online|shop)\b/i;

/** Новый комментарий к статье: без входа на сайт, публикуется после проверки администратором. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return NextResponse.json({ ok: false, error: "Неверный запрос" }, { status: 400 });
  // ловушка для роботов и слишком быстрая отправка — делаем вид, что всё хорошо
  if (b.website || (typeof b.startedAt === "number" && Date.now() - b.startedAt < 3000)) return NextResponse.json({ ok: true });

  const slug = String(b.slug ?? "").slice(0, 200);
  const name = String(b.name ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
  const text = String(b.text ?? "").replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim();
  const fields: Record<string, string> = {};
  if (name.length < 2) fields.name = "Напишите имя — хотя бы 2 буквы";
  if (text.length < 3) fields.text = "Напишите комментарий";
  else if (text.length > 1500) fields.text = "Слишком длинно — до 1500 знаков";
  else if (LINK.test(text) || LINK.test(name)) fields.text = "Ссылки в комментариях не публикуются — уберите их, пожалуйста";
  if (Object.keys(fields).length) return NextResponse.json({ ok: false, fields }, { status: 422 });

  const ip = await clientIp();
  if (!rateLimit("cm:" + ip, 3)) return NextResponse.json({ ok: false, error: "Слишком много комментариев подряд. Попробуйте через 10 минут." }, { status: 429 });

  try {
    const a = await journalArticle(slug);
    if (!a) return NextResponse.json({ ok: false, error: "Статья не найдена" }, { status: 404 });
    if (!(await dailyQuota("cm", ip, 10))) return NextResponse.json({ ok: false, error: "На сегодня лимит комментариев исчерпан. Попробуйте завтра." }, { status: 429 });

    const c = await createComment({ slug: a.slug, author_name: name, text });
    const html = [
      `💬 <b>Комментарий к статье</b>`,
      `<a href="${SITE_URL}/ru/guide/${a.slug}">${escapeHtml(a.h1 ?? a.title)}</a>`,
      "",
      `<b>${escapeHtml(name)}</b>: ${escapeHtml(text)}`,
      "",
      `<i>Все комментарии: ${SITE_URL}/admin/comments</i>`,
    ].join("\n");
    const chat = telegramChatId();
    const sent = chat
      ? await sendTo(chat, html, [[{ text: "✅ Опубликовать", callback_data: `cp:${c.id}` }, { text: "🗑 Отклонить", callback_data: `cr:${c.id}` }]]).catch(() => null)
      : null;
    if (!sent) await notifyAdmin(html).catch(() => false);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[comment]", err);
    return NextResponse.json({ ok: false, error: "Сейчас не получилось отправить. Попробуйте позже." }, { status: 500 });
  }
}
