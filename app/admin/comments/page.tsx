import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin-auth";
import { adminListComments, type ArticleComment } from "@/lib/comments-db";
import { journalArticles } from "@/lib/journal";
import { removeComment, saveCommentReply, setCommentStatus } from "./actions";

export const dynamic = "force-dynamic";

const FILTERS = [
  { id: "pending", label: "На проверке" },
  { id: "published", label: "Опубликованы" },
  { id: "rejected", label: "Отклонены" },
  { id: "all", label: "Все" },
] as const;

const STATUS: Record<ArticleComment["status"], { label: string; cls: string }> = {
  pending: { label: "На проверке", cls: "bg-[#fff4d6] text-[#8a6100]" },
  published: { label: "Опубликован", cls: "bg-brand-soft text-brand-dark" },
  rejected: { label: "Отклонён", cls: "bg-cream text-muted" },
};

export default async function AdminComments({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const { show = "pending" } = await searchParams;
  let needMigration = false;
  const all = await adminListComments().catch(() => ((needMigration = true), [] as ArticleComment[]));
  const list = show === "all" ? all : all.filter((c) => c.status === show);
  const titles = new Map((await journalArticles().catch(() => [])).map((a) => [a.slug, a.h1]));
  const count = (s: string) => (s === "all" ? all.length : all.filter((c) => c.status === s).length);

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/admin" className="text-[14px] text-muted">← Админка</Link>
      <h1 className="mt-3 text-2xl font-bold">💬 Комментарии к статьям</h1>
      <p className="mt-1 text-[13px] text-muted">
        Новый комментарий сразу приходит вам в Telegram с кнопками «Опубликовать» и «Отклонить». Здесь можно сделать то же самое, ответить от имени NomerOk или удалить.
      </p>
      {needMigration && (
        <p className="mt-4 rounded-2xl bg-[#fdecea] p-4 text-[14px] text-danger">
          Таблица комментариев ещё не создана. Она появится сама при следующей публикации сайта (файл supabase/migrations/0065_article_comments.sql).
        </p>
      )}
      <nav className="mt-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link key={f.id} href={`/admin/comments?show=${f.id}`} className={`rounded-full px-4 py-2 text-[14px] font-medium ${show === f.id ? "bg-ink text-white" : "bg-white hover:bg-line"}`}>
            {f.label} · {count(f.id)}
          </Link>
        ))}
      </nav>
      <div className="mt-4 space-y-3">
        {list.length === 0 && <p className="rounded-2xl bg-white p-4 text-[14px] text-muted">Здесь пусто.</p>}
        {list.map((c) => (
          <div key={c.id} className={`rounded-2xl bg-white p-4 ${c.status === "pending" ? "ring-2 ring-accent" : ""}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-muted">
              <a href={`/ru/guide/${c.slug}#comments`} target="_blank" className="min-w-0 truncate font-medium text-brand hover:underline">
                {titles.get(c.slug) ?? c.slug}
              </a>
              <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${STATUS[c.status].cls}`}>{STATUS[c.status].label}</span>
            </div>
            <p className="mt-2 text-[13px] text-muted">
              <b className="text-ink">{c.author_name}</b> · {new Date(c.created_at).toLocaleString("ru-RU", { timeZone: "Asia/Tbilisi" })}
            </p>
            <p className="mt-1 whitespace-pre-line text-[15px]">{c.text}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {c.status !== "published" && (
                <form action={setCommentStatus}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="status" value="published" />
                  <input type="hidden" name="show" value={show} />
                  <button className="btn-primary h-9 px-4 text-[13px]">✅ Опубликовать</button>
                </form>
              )}
              {c.status !== "rejected" && (
                <form action={setCommentStatus}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="status" value="rejected" />
                  <input type="hidden" name="show" value={show} />
                  <button className="btn-ghost h-9 px-4 text-[13px]">🗑 Отклонить</button>
                </form>
              )}
              <form action={removeComment}>
                <input type="hidden" name="id" value={c.id} />
                <input type="hidden" name="show" value={show} />
                <button className="btn-ghost h-9 px-4 text-[13px] text-danger">Удалить навсегда</button>
              </form>
            </div>
            <form action={saveCommentReply} className="mt-3">
              <input type="hidden" name="id" value={c.id} />
              <input type="hidden" name="show" value={show} />
              <textarea
                name="reply"
                rows={2}
                defaultValue={c.reply ?? ""}
                placeholder="Ответ от NomerOk (появится под комментарием; комментарий при этом опубликуется)"
                className="w-full rounded-xl border border-line p-3 text-[14px]"
              />
              <button className="btn-ghost mt-2 h-9 px-4 text-[13px]">💬 {c.reply ? "Сохранить ответ" : "Ответить"}</button>
            </form>
          </div>
        ))}
      </div>
    </div>
  );
}
