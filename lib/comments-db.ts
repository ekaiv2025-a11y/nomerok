import "server-only";
import { supabase } from "./db";

/* Комментарии к статьям журнала: пишет кто угодно, на сайте видно только после проверки. */

export type ArticleComment = {
  id: string;
  slug: string;
  author_name: string;
  text: string;
  reply: string | null;
  status: "pending" | "published" | "rejected";
  created_at: string;
};

export const COMMENT_STATUSES = ["pending", "published", "rejected"] as const;

export async function createComment(c: { slug: string; author_name: string; text: string }): Promise<ArticleComment> {
  const sb = supabase();
  if (!sb) throw new Error("База не подключена");
  const r = await sb.from("article_comments").insert({ ...c, status: "pending" }).select("*").single();
  if (r.error) throw new Error(r.error.message);
  return r.data as ArticleComment;
}

/** Опубликованные комментарии статьи, старые сверху — так удобнее читать обсуждение. */
export async function publishedComments(slug: string): Promise<ArticleComment[]> {
  const sb = supabase();
  if (!sb) return [];
  const r = await sb.from("article_comments").select("*").eq("slug", slug).eq("status", "published").order("created_at", { ascending: true }).limit(200);
  return r.error ? [] : (r.data as ArticleComment[]);
}

export async function getComment(id: string): Promise<ArticleComment | null> {
  const sb = supabase();
  if (!sb) return null;
  const r = await sb.from("article_comments").select("*").eq("id", id).maybeSingle();
  return (r.data as ArticleComment) ?? null;
}

export async function adminListComments(status?: ArticleComment["status"]): Promise<ArticleComment[]> {
  const sb = supabase();
  if (!sb) return [];
  let q = sb.from("article_comments").select("*").order("created_at", { ascending: false }).limit(300);
  if (status) q = q.eq("status", status);
  const r = await q;
  if (r.error) throw new Error(r.error.message);
  return r.data as ArticleComment[];
}

export async function updateComment(id: string, patch: Partial<Pick<ArticleComment, "status" | "reply">>): Promise<ArticleComment | null> {
  const sb = supabase();
  if (!sb) return null;
  const r = await sb.from("article_comments").update(patch).eq("id", id).select("*").maybeSingle();
  if (r.error) throw new Error(r.error.message);
  return (r.data as ArticleComment) ?? null;
}

export async function deleteComment(id: string): Promise<void> {
  const sb = supabase();
  if (!sb) return;
  await sb.from("article_comments").delete().eq("id", id);
}
