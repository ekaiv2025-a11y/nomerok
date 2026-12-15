"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { COMMENT_STATUSES, deleteComment, updateComment, type ArticleComment } from "@/lib/comments-db";

const back = (f: FormData) => {
  const s = String(f.get("show") ?? "");
  return `/admin/comments${s ? `?show=${encodeURIComponent(s)}` : ""}`;
};

export async function setCommentStatus(formData: FormData) {
  await requireAdmin();
  const status = String(formData.get("status")) as ArticleComment["status"];
  if (!COMMENT_STATUSES.includes(status)) return;
  await updateComment(String(formData.get("id")), { status });
  redirect(back(formData));
}

/** Ответ редакции под комментарием. Пустой текст — убрать ответ. Ответ сразу публикует комментарий. */
export async function saveCommentReply(formData: FormData) {
  await requireAdmin();
  const reply = String(formData.get("reply") ?? "").trim().slice(0, 1500);
  await updateComment(String(formData.get("id")), reply ? { reply, status: "published" } : { reply: null });
  redirect(back(formData));
}

export async function removeComment(formData: FormData) {
  await requireAdmin();
  await deleteComment(String(formData.get("id")));
  redirect(back(formData));
}
