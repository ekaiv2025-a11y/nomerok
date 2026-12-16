"use server";

import { rubricForCategory } from "@/lib/rubric-guess";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { currentSpecialistId } from "@/lib/spec-auth";
import { adminGetMaster, uploadPhoto } from "@/lib/db";
import { deletePost, getPost, postsByAuthor, savePost, slugify } from "@/lib/posts-db";
import { askAdminToReview, askAdminToReviewEdit } from "@/lib/post-moderation";
import { AUTHOR_RUBRICS, RUBRICS } from "@/lib/articles";

// Ссылки на сторонние сайты не принимаем: контакты автора и так будут в блоке под статьёй
const LINK = /https?:\/\/|www\.|t\.me\/|\b[a-z0-9-]+\.(com|ru|ge|net|org|io|me|info|biz|xyz|site|online|shop)\b/i;

const back = (lang: string, q: Record<string, string>) => `/${lang}/cabinet?${new URLSearchParams({ tab: "articles", ...q })}`;

/** Специалист отправляет статью на проверку (новую или исправленную). */
export async function submitArticle(fd: FormData) {
  const lang = ["ru", "en", "ka"].includes(String(fd.get("lang"))) ? String(fd.get("lang")) : "ru";
  const id = await currentSpecialistId();
  const m = id ? await adminGetMaster(id).catch(() => null) : null;
  if (!m) redirect(`/${lang}/cabinet`);
  const editId = String(fd.get("id") ?? "") || null;
  const prev = editId ? await getPost(editId) : null;
  if (editId && (!prev || prev.author_master_id !== m.id)) redirect(back(lang, { err: "Статья не найдена" }));
  const err = (e: string) => redirect(back(lang, { err: e, ...(editId ? { edit: editId } : { edit: "new" }) }));

  if (m.status !== "published") err("Статьи могут писать специалисты с опубликованной анкетой. Дождитесь проверки анкеты.");
  const title = String(fd.get("title") ?? "").replace(/\s+/g, " ").trim().slice(0, 140);
  const lead = String(fd.get("lead") ?? "").replace(/\s+/g, " ").trim().slice(0, 400);
  const body = String(fd.get("body") ?? "").replace(/\r/g, "").trim().slice(0, 20000);
  const rubric = String(fd.get("rubric") ?? "");
  if (title.length < 10) err("Заголовок слишком короткий — от 10 знаков");
  if (body.split(/\s+/).filter(Boolean).length < 200) err("Текст слишком короткий — нужно хотя бы 200 слов. Расскажите подробнее: цены, как выбрать, частые ошибки.");
  if (LINK.test(title) || LINK.test(lead) || LINK.test(body)) err("Уберите ссылки из текста — ваша анкета и контакты будут в блоке под статьёй");
  if (!prev) {
    const mine = await postsByAuthor(m.id);
    if (mine.filter((p) => p.status === "pending").length >= 2) err("У вас уже 2 статьи на проверке. Дождитесь ответа — обычно это 1–2 дня.");
  }

  let cover = prev?.revision?.cover_url ?? prev?.cover_url ?? null;
  const file = fd.get("cover");
  if (file instanceof File && file.size > 0) {
    if (file.size > 3.8 * 1024 * 1024) err("Фото больше 4 МБ — уменьшите его");
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) err("Обложка — фото в формате JPG, PNG или WEBP");
    cover = await uploadPhoto("journal", file, file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg");
  }

  const rub = (AUTHOR_RUBRICS as readonly string[]).includes(rubric) && rubric in RUBRICS ? rubric : rubricForCategory(m.category);

  // Опубликованная статья: правка ждёт проверки, на сайте пока прежний текст
  if (prev?.status === "published") {
    const saved = await savePost({ ...prev, revision: { title, lead, body, rubric: rub, cover_url: cover, at: new Date().toISOString() } });
    await askAdminToReviewEdit(saved, m).catch((e) => console.error("[article edit notify]", e));
    revalidatePath("/[lang]/cabinet", "page");
    redirect(back(lang, { ok: "edit" }));
  }

  const saved = await savePost({
    id: prev?.id,
    slug: prev?.slug ?? slugify(title),
    title,
    lead,
    body,
    rubric: rub,
    emoji: "✍️",
    cover_url: cover,
    photos: prev?.photos ?? [],
    source_name: null,
    source_url: null,
    cats: [m.category],
    status: "pending",
    author_master_id: m.id,
    reject_reason: null,
  });
  await askAdminToReview(saved, m, !!prev).catch((e) => console.error("[article notify]", e));
  revalidatePath("/[lang]/cabinet", "page");
  redirect(back(lang, { ok: "sent" }));
}

/** Удалить свою статью (кроме опубликованной). */
export async function deleteMyArticle(fd: FormData) {
  const lang = ["ru", "en", "ka"].includes(String(fd.get("lang"))) ? String(fd.get("lang")) : "ru";
  const id = await currentSpecialistId();
  const p = await getPost(String(fd.get("id") ?? ""));
  if (id && p && p.author_master_id === id && p.status !== "published") await deletePost(p.id);
  revalidatePath("/[lang]/cabinet", "page");
  redirect(back(lang, {}));
}
