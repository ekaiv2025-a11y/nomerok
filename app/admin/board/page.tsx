import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ConfirmSubmit } from "@/components/board/ConfirmSubmit";
import { isAdmin, requireAdmin } from "@/lib/admin-auth";
import { BOARD_OPEN, boardPrice, catOf, forbiddenHit, subOf, type BoardStatus } from "@/lib/board";
import { adminBoard, deleteBoardItem, updateBoardItem } from "@/lib/board-db";
import { decideReview, publishItem, rejectItem } from "@/lib/board-notify";
import { adminReviews, profileOf, updateReview } from "@/lib/board-profile";
import { cityLabel } from "@/lib/cities";

export const dynamic = "force-dynamic";

const ST: [BoardStatus | "", string][] = [
  ["", "Все"],
  ["pending", "⏳ На проверке"],
  ["published", "На сайте"],
  ["hidden", "Скрытые"],
  ["sold", "Проданные"],
  ["archived", "Архив"],
  ["draft", "Черновики"],
];

async function act(fd: FormData) {
  "use server";
  await requireAdmin();
  const id = String(fd.get("id"));
  const a = String(fd.get("act"));
  if (a === "publish") await publishItem(id);
  else if (a === "reject") await rejectItem(id);
  else if (a === "hide") await updateBoardItem(id, { status: "hidden" });
  else if (a === "delete") await deleteBoardItem(id);
  else if (a === "rv_ok" || a === "rv_no") {
    // уже опубликованный отзыв можно снять
    if (!(await decideReview(id, a === "rv_ok")) && a === "rv_no") await updateReview(id, { status: "rejected" });
  }
  revalidatePath("/admin/board");
}

export default async function AdminBoard({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const s = (await searchParams).s ?? "";
  const rv = s === "reviews" ? await Promise.all((await adminReviews()).map(async (r) => ({ ...r, seller: (await profileOf(r.seller_chat_id))?.name ?? "—" }))) : null;
  const list = rv ? [] : await adminBoard(s || undefined);
  const btn = "h-9 rounded-full border border-line px-3.5 text-[13px] font-medium hover:border-ink";
  const form = (id: string, a: string, b: React.ReactNode) => (
    <form action={act} key={a}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="act" value={a} />
      {b}
    </form>
  );
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Link href="/admin" className="text-[14px] text-muted">
        ← Админка
      </Link>
      <h1 className="mt-2 text-[26px] font-bold">{rv ? `⭐ Отзывы о продавцах: ${rv.length}` : `📦 Доска объявлений: ${list.length}`}</h1>
      <p className="mt-1 text-[14px] text-muted">
        {BOARD_OPEN ? "Раздел открыт: есть в меню и в поиске." : "Раздел пока скрыт: открывается только по прямой ссылке."}{" "}
        <Link href="/ru/board" className="text-brand underline">
          Открыть доску
        </Link>
      </p>
      <div className="mt-3 flex flex-wrap gap-2 text-[14px]">
        {ST.map(([k, l]) => (
          <Link key={k} href={`/admin/board${k ? `?s=${k}` : ""}`} className={`rounded-full px-3 py-1 ${s === k ? "bg-ink text-white" : "bg-cream"}`}>
            {l}
          </Link>
        ))}
        <Link href="/admin/board?s=reviews" className={`rounded-full px-3 py-1 ${rv ? "bg-ink text-white" : "bg-cream"}`}>
          ⭐ Отзывы
        </Link>
      </div>
      <div className="mt-4 space-y-3">
        {rv?.map((r) => (
          <div key={r.id} className="rounded-2xl border border-line bg-white p-3 text-[14px]">
            <p>
              <b>{"★".repeat(r.stars) + "☆".repeat(5 - r.stars)}</b> {r.author_name || "—"} → <b>{r.seller}</b>
              {r.item_title ? ` («${r.item_title}»)` : ""}
            </p>
            <p className="text-[12.5px] text-muted">
              {r.outcome === "deal" ? "Сделка состоялась" : r.outcome === "nodeal" ? "Не договорились" : "Только общались"}, {r.status === "pending" ? "⏳ на проверке" : r.status === "published" ? "на сайте" : "отклонён"}
            </p>
            {r.text && <p className="mt-1 whitespace-pre-line">{r.text}</p>}
            {r.reply && <p className="mt-1 text-muted">Ответ: {r.reply}</p>}
            <div className="mt-2 flex gap-2">
              {r.status === "pending" && form(r.id, "rv_ok", <button className="btn-primary h-9 px-4 text-[13px]">Опубликовать отзыв</button>)}
              {r.status !== "rejected" && form(r.id, "rv_no", <button className={btn}>{r.status === "pending" ? "Отклонить" : "Снять с сайта"}</button>)}
            </div>
          </div>
        ))}
        {list.length === 0 && !rv?.length && <p className="text-[15px] text-muted">Здесь пусто.</p>}
        {list.map((i) => {
          const hit = forbiddenHit(`${i.title}\n${i.description ?? ""}`);
          return (
            <div key={i.id} className="rounded-2xl border border-line bg-white p-3 text-[14px]">
              <div className="flex gap-3">
                <div className="flex shrink-0 gap-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {i.photos.slice(0, 3).map((u) => <img key={u} src={u} alt="" className="h-20 w-20 rounded-lg object-cover" />)}
                </div>
                <div className="min-w-0 flex-1">
                  <Link href={`/ru/board/item/${i.id}`} className="font-semibold hover:text-brand">
                    {i.title}
                  </Link>{" "}
                  — {boardPrice(i, "ru")}
                  <p className="text-[12.5px] text-muted">
                    {catOf(i.cat)?.label.ru} · {subOf(i.cat, i.sub)?.label.ru} · {cityLabel(i.city, "ru")} · {ST.find(([k]) => k === i.status)?.[1]} · 👁 {i.views} · 📞 {i.contacts}
                    {i.reports ? ` · 🚩 жалоб: ${i.reports}` : ""}
                  </p>
                  <p className="text-[12.5px] text-muted">
                    {i.contact_name || "—"}, {i.contact_phone || "без телефона"}
                  </p>
                  {hit && <p className="mt-1 text-[13px] font-semibold text-danger">⚠️ Есть слово «{hit}» — проверьте товар</p>}
                  {i.description && (
                    <details className="mt-1">
                      <summary className="cursor-pointer text-[13px] text-muted">Описание</summary>
                      <p className="mt-1 whitespace-pre-line text-[13.5px]">{i.description}</p>
                    </details>
                  )}
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {i.status !== "published" && i.status !== "sold" && form(i.id, "publish", <button className="btn-primary h-9 px-4 text-[13px]">Опубликовать</button>)}
                {i.status === "pending" && form(i.id, "reject", <button className={btn}>Отклонить</button>)}
                {i.status === "published" && form(i.id, "hide", <button className={btn}>Скрыть</button>)}
                {form(i.id, "delete", <ConfirmSubmit label="Удалить" ask="Удалить навсегда?" className={btn} />)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
