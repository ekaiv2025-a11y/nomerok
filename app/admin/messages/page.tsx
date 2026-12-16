import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin-auth";
import { recentDialogs, threadOf, type InboxRow } from "@/lib/feedback";
import { adminListMasters } from "@/lib/db";
import { categoryLabel } from "@/lib/categories";
import { formatPhone, telegramLink } from "@/lib/phone";
import { isFakePhone } from "@/lib/validation";
import { AdminChatForm } from "@/components/AdminChatForm";
import { AdminQuickMessage } from "@/components/AdminQuickMessage";
import { sendChatMessage } from "../actions";
import type { Master } from "@/lib/types";

export const dynamic = "force-dynamic";

const fmt = (iso: string) => new Date(iso).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tbilisi" });
const norm = (s: string) => s.toLowerCase().replace(/ё/g, "е");

export default async function AdminMessages({ searchParams }: { searchParams: Promise<{ chat?: string; m?: string; q?: string; sent?: string; error?: string }> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const sp = await searchParams;
  const [dialogs, masters] = await Promise.all([recentDialogs(100).catch(() => []), adminListMasters().catch(() => [] as Master[])]);
  const byId = new Map(masters.map((m) => [m.id, m]));
  const byChat = new Map(masters.filter((m) => m.tg_chat_id).map((m) => [Number(m.tg_chat_id), m]));

  // выбранный собеседник: по анкете (?m=) или по Telegram (?chat=)
  const sel: Master | null = (sp.m && byId.get(sp.m)) || (sp.chat ? byChat.get(Number(sp.chat)) ?? null : null);
  const chat = sel?.tg_chat_id ? Number(sel.tg_chat_id) : sp.chat ? Number(sp.chat) : null;
  const thread: InboxRow[] = chat ? await threadOf(chat).catch(() => []) : [];
  const dlg = chat ? dialogs.find((d) => d.chat_id === chat) : null;
  const title = sel?.name || dlg?.name || thread.find((x) => x.direction !== "out")?.name || (chat ? `Telegram ${chat}` : "");

  // поиск специалиста — по имени, нику, номеру, направлению
  const q = (sp.q ?? "").trim();
  const found = q
    ? masters
        .filter((m) => !m.slug.startsWith("demo-"))
        .filter((m) => {
          const digits = q.replace(/\D/g, "");
          return norm(`${m.name} ${m.telegram ?? ""} ${categoryLabel(m.category)}`).includes(norm(q)) || (digits.length >= 4 && m.phone.replace(/\D/g, "").includes(digits));
        })
        .slice(0, 30)
    : [];
  const open = !!(sel || chat);

  return (
    <div className="mx-auto max-w-6xl">
      <Link href="/admin" className="text-[14px] text-muted hover:text-ink">
        ← Админка
      </Link>
      <h1 className="mt-2 text-[22px] font-bold">💬 Сообщения</h1>
      <div className="mt-4 grid gap-4 lg:grid-cols-[340px_1fr]">
        {/* список: на телефоне прячем, когда открыт диалог */}
        <aside className={`${open ? "hidden lg:block" : ""} rounded-2xl bg-white p-3`}>
          <form className="flex gap-2">
            <input name="q" defaultValue={q} placeholder="Найти специалиста: имя, @ник, номер" className="field h-10 min-w-0 grow text-[14px]" autoFocus={!open} />
            <button className="btn-ghost h-10 shrink-0 px-3 text-[13px]">Найти</button>
          </form>
          {q ? (
            <ul className="mt-2 divide-y divide-line">
              {found.length === 0 && <li className="py-3 text-[13px] text-muted">Никого не нашли</li>}
              {found.map((m) => (
                <li key={m.id}>
                  <Link href={`/admin/messages?m=${m.id}`} className="block py-2.5 hover:bg-cream">
                    <span className="block text-[14px] font-semibold">{m.name}</span>
                    <span className="block text-[12px] text-muted">
                      {categoryLabel(m.category)} · {m.tg_chat_id ? "✈️ бот подключён" : "без бота — скопировать текст"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="mt-2 divide-y divide-line">
              {dialogs.length === 0 && <li className="py-3 text-[13px] text-muted">Переписки пока нет. Найдите специалиста в поиске выше и напишите.</li>}
              {dialogs.map((d) => {
                const m = (d.master_id && byId.get(d.master_id)) || byChat.get(d.chat_id) || null;
                const active = d.chat_id === chat;
                return (
                  <li key={d.chat_id}>
                    <Link href={m ? `/admin/messages?m=${m.id}` : `/admin/messages?chat=${d.chat_id}`} className={`block rounded-xl px-2 py-2.5 ${active ? "bg-brand-soft" : "hover:bg-cream"}`}>
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-[14px] font-semibold">{m?.name || d.name || "—"}</span>
                        <span className="shrink-0 text-[11.5px] text-muted">{fmt(d.last.created_at)}</span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-[12.5px] text-muted">
                        {d.waiting && <span className="shrink-0 rounded-full bg-[#fff4d6] px-1.5 text-[11px] font-semibold text-[#8a6100]">ждёт ответа</span>}
                        <span className="truncate">
                          {d.last.direction === "out" ? "Вы: " : ""}
                          {d.last.text}
                        </span>
                      </span>
                      <span className="block text-[11.5px] text-muted">{m ? categoryLabel(m.category) : "клиент"}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        <section className={`${open ? "" : "hidden lg:flex"} flex min-h-[60vh] flex-col overflow-hidden rounded-2xl bg-white`}>
          {!open ? (
            <p className="m-auto p-6 text-center text-[14px] text-muted">Выберите диалог слева или найдите специалиста.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line p-3">
                <Link href="/admin/messages" className="text-[14px] text-muted lg:hidden">
                  ←
                </Link>
                <b className="text-[16px]">{title}</b>
                {sel ? (
                  <span className="text-[12.5px] text-muted">
                    {categoryLabel(sel.category)} ·{" "}
                    <Link href={`/admin/masters/${sel.id}`} className="underline">
                      анкета в админке
                    </Link>
                    {sel.status === "published" && (
                      <>
                        {" "}·{" "}
                        <a href={`/ru/master/${sel.slug}`} target="_blank" className="underline">
                          на сайте ↗
                        </a>
                      </>
                    )}
                  </span>
                ) : (
                  <span className="text-[12.5px] text-muted">клиент{dlg?.username ? ` · @${dlg.username}` : ""}</span>
                )}
              </div>
              {sp.sent && <p className="mx-3 mt-3 rounded-xl bg-brand-soft p-2.5 text-[13px] text-brand-dark">✓ Отправлено</p>}
              {sp.error && <p className="mx-3 mt-3 rounded-xl bg-[#fdecea] p-2.5 text-[13px] text-danger">{sp.error}</p>}
              <div className="flex-1 space-y-2 overflow-y-auto p-3">
                {thread.length === 0 && <p className="py-6 text-center text-[13px] text-muted">Переписки ещё нет — напишите первым.</p>}
                {thread.map((x) => (
                  <div key={x.id} className={`flex ${x.direction === "out" ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-[14px] leading-relaxed ${x.direction === "out" ? "rounded-br-md bg-brand-soft" : "rounded-bl-md bg-cream"}`}>
                      <p className="whitespace-pre-line break-words">{x.text}</p>
                      <p className="mt-0.5 text-right text-[11px] text-muted">{fmt(x.created_at)}</p>
                    </div>
                  </div>
                ))}
                <div id="end" />
              </div>
              {chat ? (
                <AdminChatForm action={sendChatMessage} chat={chat} masterId={sel?.id ?? null} firstName={(sel?.name || title).split(" ")[0]} />
              ) : sel ? (
                <div className="border-t border-line p-3 text-[14px]">
                  <p className="text-muted">У специалиста не подключён бот — написать через бота нельзя. Скопируйте текст и отправьте сами:</p>
                  <AdminQuickMessage
                    text={`Здравствуйте, ${sel.name.split(" ")[0]}! Это NomerOk.ge.\n\n\n\nДмитрий, NomerOk`}
                    channels={[
                      ...(sel.links?.instagram ? [{ label: "Instagram", href: `https://ig.me/m/${sel.links.instagram.replace(/\/+$/, "").split("/").pop()}` }] : []),
                      ...(sel.telegram ? [{ label: `Telegram @${sel.telegram}`, href: `https://t.me/${sel.telegram}` }] : []),
                      ...(!isFakePhone(sel.phone) ? [{ label: "Telegram по номеру", href: telegramLink(null, sel.phone) }] : []),
                    ]}
                  />
                  {!isFakePhone(sel.phone) && (
                    <a href={`tel:${sel.phone}`} className="btn-ghost mt-2 h-9 px-4 text-[13px]">
                      📞 {formatPhone(sel.phone)}
                    </a>
                  )}
                </div>
              ) : null}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
