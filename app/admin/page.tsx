import Link from "next/link";
import { isVideoUrl } from "@/lib/request-media";
import { isUrgent } from "@/lib/request-hints";
import { CATEGORIES } from "@/lib/categories";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin-auth";
import { adminContactViewsThisMonth, adminListMasters, adminListRequests, adminListResponses, dbMode } from "@/lib/db";
import { tg, telegramToken } from "@/lib/telegram";
import { categoryLabel } from "@/lib/categories";
import { formatPhone, telegramLink } from "@/lib/phone";
import type { Master, RequestStatus } from "@/lib/types";
import { adminUnarchive, connectBot, deleteReview, logout, removeDemo, runFollowupsNow, runImportsNow, approveRequestAction, setComplaintStatus, changeRequestCategory, deleteMaster, deleteRequest, distributeNow, offerUnsubscribed, sendToChosen, remindVerifyAll, messageClient, moveMasterCategory, setMasterStatus, setRequestStatus, setReviewStatus } from "./actions";
import { adminListComplaints, adminListReviews } from "@/lib/reviews-db";
import { adminListComments } from "@/lib/comments-db";
import { getDict } from "@/lib/i18n";
import { signedUrls } from "@/lib/documents";
import { AdminDocs } from "@/components/AdminDocs";
import { DEMO_UNTIL, isDemoSlug } from "@/lib/demo";
import { isAwayNow } from "@/lib/availability";
import { ConfirmButton } from "@/components/ConfirmButton";
import { AdminPickMasters } from "@/components/AdminPickMasters";
import { AdminCopyList } from "@/components/AdminCopyList";
import { botUsername } from "@/lib/telegram";
import { looksLikeSelf } from "@/lib/request-check";
import { guessCategory } from "@/lib/search-intent";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";
// «Импорт сейчас» ищет координаты адресов (до минуты)
export const maxDuration = 300;

const REQ_LABEL: Record<RequestStatus, string> = { new: "Новая", sent: "Разослана", taken: "Есть отклик", in_work: "В работе", done: "Готово", spam: "Спам" };
const MASTER_LABEL: Record<Master["status"], string> = { pending: "На проверке", published: "Опубликован", hidden: "Скрыт", rejected: "Отклонён" };

function when(iso: string) {
  return new Date(iso).toLocaleString("ru-RU", { timeZone: "Asia/Tbilisi", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ tab?: string; bot?: string; demo?: string; fu?: string; msg?: string; moved?: string; notg?: string }> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  if (dbMode() === "none") {
    return <p className="rounded-2xl bg-white p-6">База не подключена. Добавьте SUPABASE_URL и SUPABASE_SERVICE_ROLE_KEY в Vercel.</p>;
  }
  const { tab = "requests", bot: botResult, fu, msg, moved, notg } = await searchParams;
  const [masters, requests, views, responses] = await Promise.all([
    adminListMasters(),
    adminListRequests(),
    adminContactViewsThisMonth(),
    adminListResponses().catch(() => []),
  ]);
  // Если миграция 0003 ещё не выполнена — таблиц нет, показываем подсказку
  let needMigration = false;
  const [reviews, complaints] = await Promise.all([
    adminListReviews().catch(() => ((needMigration = true), [])),
    adminListComplaints().catch(() => ((needMigration = true), [])),
  ]);
  const pendingReviews = reviews.filter((r) => r.status === "pending").length;
  const pendingComments = (await adminListComments("pending").catch(() => [])).length;
  // диалоги, где человек написал последним и ждёт ответа
  const waiting = (await import("@/lib/feedback").then((f) => f.recentDialogs(100)).catch(() => [])).filter((d) => d.waiting).length;
  const docsToCheck = masters.flatMap((m) => (m.documents ?? []).filter((d) => d.status === "pending").map((d) => ({ m, d })));
  const docUrls = tab === "docs" ? await signedUrls(docsToCheck.map((x) => x.d.path)).catch(() => ({}) as Record<string, string>) : {};
  const newComplaints = complaints.filter((c) => c.status === "new").length;
  const REASONS = getDict("ru").complaint.reasons as Record<string, string>;
  const respByReq = new Map<string, { id: string; at: string }[]>();
  for (const x of responses) respByReq.set(x.request_id, [...(respByReq.get(x.request_id) ?? []), { id: x.master_id, at: x.created_at }]);
  const byId = new Map(masters.map((m) => [m.id, m]));
  const pending = masters.filter((m) => m.status === "pending");
  const others = masters.filter((m) => m.status !== "pending");
  const bot = tab === "requests" ? await botUsername().catch(() => null) : null;
  const botLinkUser = tab === "masters" ? await botUsername().catch(() => null) : null;
  const pickable = tab === "requests" ? masters.filter((m) => m.status !== "rejected" && !m.archived_at) : [];
  // Кто в разделе заявки: подписаны / не подписаны (Telegram есть) / без Telegram
  const groupsFor = (r: { category: string; city?: string | null }) => {
    const inCat = masters.filter(
      (m) => m.status === "published" && !m.archived_at && !isAwayNow(m) && (m.category === r.category || (m.extra_categories ?? []).includes(r.category)) && (m.city ?? "batumi") === (r.city ?? "batumi"),
    );
    const ok = (m: Master) => !!m.tg_chat_id && (!!m.phone_verified_at || !!m.tg_verified_at);
    return { sub: inCat.filter((m) => ok(m) && m.notify_requests), unsub: inCat.filter((m) => ok(m) && !m.notify_requests), noTg: inCat.filter((m) => !ok(m)) };
  };
  const newReq = requests.filter((r) => r.status === "new").length;
  const webhook = tab === "bot" && telegramToken() ? await tg<{ url: string; last_error_message?: string; pending_update_count: number }>("getWebhookInfo") : null;

  const tabs = [
    { id: "requests", label: `Заявки клиентов${newReq ? ` · ${newReq} новых` : ""}` },
    { id: "pending", label: `Анкеты${pending.length ? ` · ${pending.length}` : ""}` },
    { id: "masters", label: `Специалисты · ${others.length}` },
    { id: "reviews", label: `Отзывы${pendingReviews ? ` · ${pendingReviews} на проверке` : ""}` },
    { id: "docs", label: `Документы${docsToCheck.length ? ` · ${docsToCheck.length} новых` : ""}` },
    { id: "complaints", label: `Жалобы${newComplaints ? ` · ${newComplaints} новых` : ""}` },
    { id: "bot", label: "Telegram-бот" },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <Link
              key={t.id}
              href={`/admin?tab=${t.id}`}
              className={`rounded-full px-4 py-2 text-[14px] font-medium ${tab === t.id ? "bg-ink text-white" : "bg-white hover:bg-line"}`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        <div className="flex gap-2">
          <Link href="/admin/stats" className="btn-ghost h-10 text-[14px]">📊 Статистика</Link>
          <Link href="/admin/funnel" className="btn-ghost h-10 text-[14px]">🧭 Воронки</Link>
          <Link href="/admin/gaps" className="btn-ghost h-10 text-[14px]">🕳 Пробелы</Link>
          <Link href="/admin/events" className="btn-ghost h-10 text-[14px]">🎟 Афиша</Link>
          <Link href="/admin/broadcast" className="btn-ghost h-10 text-[14px]">📣 Рассылка</Link>
          <Link href="/admin/posts" className="btn-ghost h-10 text-[14px]">📰 Журнал</Link>
          <Link href="/admin/messages" className="btn-ghost h-10 text-[14px]">💬 Сообщения{waiting ? ` · ${waiting}` : ""}</Link>
          <Link href="/admin/feedback" className="btn-ghost h-10 text-[14px]">📥 Отклики</Link>
          <Link href="/admin/comments" className="btn-ghost h-10 text-[14px]">💬 Комментарии{pendingComments ? ` · ${pendingComments}` : ""}</Link>
          <Link href="/admin/places" className="btn-ghost h-10 text-[14px]">📍 Места</Link>
          <Link href="/admin/realty" className="btn-ghost h-10 text-[14px]">🏠 Недвижимость</Link>
          <Link href="/admin/board" className="btn-ghost h-10 text-[14px]">📦 Доска</Link>
          <Link href="/admin/projects" className="btn-ghost h-10 text-[14px]">🏗 Новостройки</Link>
          <form action={runImportsNow}>
            <button className="btn-ghost h-10 text-[14px]" title="Применить сразу то, что собрали задачи (нотариусы, координаты, врачи, афиша)">⚡ Импорт сейчас</button>
          </form>
          <Link href="/admin/masters/new" className="btn-primary h-10 text-[14px]">+ Добавить специалиста</Link>
          <form action={logout}><button className="btn-ghost h-10 text-[14px]">Выйти</button></form>
        </div>
      </div>

      {needMigration && (
        <p className="mt-4 rounded-2xl bg-[#fdecea] p-4 text-[14px] text-danger">
          Отзывы и жалобы ещё не включены: выполните в Supabase файл <b>supabase/migrations/0003_reviews.sql</b> (SQL Editor → New query → вставить → Run).
        </p>
      )}

      {tab === "reviews" && (
        <div className="mt-5 space-y-3">
          {reviews.length === 0 && <Empty text="Отзывов пока нет. Клиенты оставляют их по ссылке из бота: сами со страницы специалиста или по приглашению после выполненной заявки." />}
          {reviews.map((r) => {
            const m = byId.get(r.master_id);
            return (
              <div key={r.id} className={`rounded-2xl bg-white p-4 ${r.status === "pending" ? "ring-2 ring-accent" : ""}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-muted">
                  <span>
                    {when(r.created_at)} · о {m ? <Link className="underline" href={`/admin/masters/${m.id}`}>{m.name}</Link> : "—"} · от <b className="text-ink">{r.author_name}</b>
                    {r.request_id ? " · клиент по заявке" : ""}
                  </span>
                  <span className="rounded-full bg-cream px-2.5 py-0.5">{r.status === "pending" ? "На проверке" : r.status === "published" ? "Опубликован" : "Отклонён"}</span>
                </div>
                <p className="mt-2 text-[18px] text-[#e5a50a]">{"★".repeat(r.rating)}<span className="text-[#dcd8cc]">{"★".repeat(5 - r.rating)}</span></p>
                <p className="mt-1 whitespace-pre-line text-[15px]">{r.text}</p>
                {r.photos.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {r.photos.map((p) => (
                      <a key={p} href={p} target="_blank" rel="noopener noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p} alt="" className="h-20 w-20 rounded-xl object-cover" />
                      </a>
                    ))}
                  </div>
                )}
                {r.reply && <p className="mt-2 rounded-xl bg-cream p-2.5 text-[13px]"><b>Ответ специалиста:</b> {r.reply}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  {r.status !== "published" && (
                    <form action={setReviewStatus}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="status" value="published" />
                      <button className="btn-primary h-9 px-4 text-[13px]">Опубликовать</button>
                    </form>
                  )}
                  {r.status !== "rejected" && (
                    <form action={setReviewStatus}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="status" value="rejected" />
                      <button className="btn-ghost h-9 px-4 text-[13px]">{r.status === "published" ? "Снять с сайта" : "Отклонить"}</button>
                    </form>
                  )}
                  <form action={deleteReview}>
                    <input type="hidden" name="id" value={r.id} />
                    <button className="h-9 px-3 text-[13px] text-danger hover:underline">Удалить</button>
                  </form>
                </div>
              </div>
            );
          })}
          <p className="text-[12px] text-muted">Публикуйте честные отзывы, в том числе негативные. Отклоняйте только оскорбления, рекламу, чужие личные данные и отзывы не по делу.</p>
        </div>
      )}

      {tab === "docs" && (
        <div className="mt-5 space-y-4">
          {docsToCheck.length === 0 && <Empty text="Новых документов нет. Проверенные и отклонённые видны на странице специалиста." />}
          {[...new Set(docsToCheck.map((x) => x.m.id))].map((id) => {
            const m = byId.get(id)!;
            return (
              <div key={id} className="rounded-2xl bg-white p-4">
                <p className="mb-2 text-[15px]">
                  <Link href={`/admin/masters/${m.id}`} className="font-semibold underline">{m.name}</Link>{" "}
                  <span className="text-muted">· {categoryLabel(m.category)}</span>
                </p>
                <AdminDocs masterId={m.id} docs={docsToCheck.filter((x) => x.m.id === id).map((x) => x.d)} urls={docUrls} back="/admin?tab=docs" />
              </div>
            );
          })}
          <p className="text-[12px] text-muted">Проверьте, что документ читается и имя совпадает со специалистом. Если документ показывается клиентам, а на нём виден номер паспорта или другие личные данные, лучше отклонить и попросить загрузить с закрытыми данными.</p>
        </div>
      )}

      {tab === "complaints" && (
        <div className="mt-5 space-y-3">
          {complaints.length === 0 && <Empty text="Жалоб нет." />}
          {complaints.map((c) => {
            const m = c.master_id ? byId.get(c.master_id) : null;
            const label = { new: "Новая", in_review: "В работе", resolved: "Решена", rejected: "Отклонена" }[c.status];
            return (
              <div key={c.id} className={`rounded-2xl bg-white p-4 ${c.status === "new" ? "ring-2 ring-danger/60" : ""}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-muted">
                  <span>
                    {when(c.created_at)} · <b className="text-ink">{REASONS[c.reason] ?? c.reason}</b> · на{" "}
                    {m ? <Link className="underline" href={`/admin/masters/${m.id}`}>{m.name}</Link> : c.master_name || "не указано"}
                  </span>
                  <span className="rounded-full bg-cream px-2.5 py-0.5">{label}</span>
                </div>
                <p className="mt-2 whitespace-pre-line text-[15px]">{c.text}</p>
                <p className="mt-2 text-[14px]">Контакт: <b>{c.contact}</b></p>
                {c.photos.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {c.photos.map((p) => (
                      <a key={p} href={p} target="_blank" rel="noopener noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p} alt="" className="h-20 w-20 rounded-xl object-cover" />
                      </a>
                    ))}
                  </div>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  {(["in_review", "resolved", "rejected"] as const).filter((s) => s !== c.status).map((s) => (
                    <form key={s} action={setComplaintStatus}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="status" value={s} />
                      <button className="h-9 rounded-full border border-line px-3 text-[13px] hover:bg-cream">
                        {{ in_review: "В работу", resolved: "Решено", rejected: "Отклонить" }[s]}
                      </button>
                    </form>
                  ))}
                  {m && m.status === "published" && (
                    <form action={setMasterStatus}>
                      <input type="hidden" name="id" value={m.id} />
                      <input type="hidden" name="status" value="hidden" />
                      <input type="hidden" name="back" value="/admin?tab=complaints" />
                      <button className="h-9 rounded-full border border-danger/40 px-3 text-[13px] text-danger hover:bg-[#fdecea]">Скрыть профиль</button>
                    </form>
                  )}
                </div>
              </div>
            );
          })}
          <p className="text-[12px] text-muted">Специалист жалобу не видит. Свяжитесь с клиентом и со специалистом, выслушайте обе стороны. Скрытый профиль можно вернуть во вкладке «Специалисты».</p>
        </div>
      )}

      {tab === "requests" && (
        <div className="mt-5 space-y-3">
          {msg && <p className="rounded-xl bg-white p-3 text-[14px] font-semibold">{msg}</p>}
          {requests.length === 0 && <Empty text="Заявок пока нет. Как только клиент отправит форму, она появится здесь и придёт вам в Telegram." />}
          {requests.map((r) => {
            const m = r.master_id ? byId.get(r.master_id) : null;
            return (
              <div key={r.id} className={`rounded-2xl bg-white p-4 ${r.status === "new" ? "ring-2 ring-accent" : ""}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-muted">
                  <span>{when(r.created_at)} · <b className="text-ink">{categoryLabel(r.category)}</b>{m ? <> · специалисту <Link className="underline" href={`/admin/masters/${m.id}`}>{m.name}</Link></> : null}</span>
                  <span className="rounded-full bg-cream px-2.5 py-0.5">{REQ_LABEL[r.status]}</span>
                </div>
                <p className="mt-2 whitespace-pre-line text-[15px]">{r.description}</p>
                {(r.photos ?? []).length > 0 && (
                  <div className="mt-2 flex gap-2">
                    {(r.photos ?? []).map((u) =>
                      isVideoUrl(u) ? (
                        <video key={u} src={u} controls preload="metadata" className="h-20 w-32 rounded-lg bg-ink object-cover" />
                      ) : (
                        <a key={u} href={u} target="_blank" rel="noopener noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={u} alt="" className="h-20 w-20 rounded-lg object-cover" />
                        </a>
                      ),
                    )}
                  </div>
                )}
                {r.when_text && <p className={`mt-1 text-[14px] ${isUrgent(r) ? "font-semibold text-[#b23c0a]" : "text-muted"}`}>{isUrgent(r) ? "🔥 " : ""}Когда: {r.when_text}</p>}
                <RequestTimeline r={r} resp={respByReq.get(r.id) ?? []} name={(id) => byId.get(id)?.name ?? "—"} />
                {!r.master_id && r.status !== "done" && r.status !== "spam" && (() => {
                  const g = groupsFor(r);
                  const offered = (r.admin_note ?? "").includes("[разослано всем]");
                  const names = (list: Master[]) => list.map((m) => m.name.split(" ")[0]).join(", ");
                  return (
                    <div className="mt-2 rounded-xl border border-line p-3 text-[13px] leading-relaxed">
                      <p className="font-semibold">Кому уходит заявка в разделе «{categoryLabel(r.category)}»:</p>
                      {g.sub.length + g.unsub.length + g.noTg.length === 0 && <p className="text-danger">В этом разделе нет опубликованных специалистов — выберите специалистов вручную ниже («🎯 Отправить выбранным») или смените раздел.</p>}
                      {g.sub.length > 0 && <p>✅ <b>Подписаны на заявки:</b> {names(g.sub)} <span className="text-muted">— {r.sent_count ? "уже отправлено" : "получат"}</span></p>}
                      {g.unsub.length > 0 && <p>🔕 <b>Не подписаны:</b> {names(g.unsub)} <span className="text-muted">— {offered ? "уже отправлено разово" : "получат разово, с предложением подписаться"}</span></p>}
                      {g.noTg.length > 0 && <p className="text-muted">⛔ Без Telegram — автоматически не получат: {names(g.noTg)} (можно переслать вручную ниже)</p>}
                    </div>
                  );
                })()}
                {"approved_at" in r && !r.approved_at && r.status !== "spam" && r.status !== "done" && (
                  <form action={approveRequestAction} className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-[#e8c97a] bg-[#fdf6e6] p-3">
                    <input type="hidden" name="id" value={r.id} />
                    <span className="grow text-[13.5px]">🕐 <b>Ждёт вашего одобрения</b> — специалистам ещё не отправлена{r.pending_client ? " (и клиент ещё не подтвердил)" : ""}</span>
                    <button className="btn-primary h-9 px-4 text-[13.5px]">✅ Одобрить и разослать</button>
                  </form>
                )}
                {r.status !== "done" && r.status !== "spam" && (
                  <AdminPickMasters
                    req={{ id: r.id, description: r.description, when: r.when_text ?? "", client: r.name ?? "", phone: formatPhone(r.phone), catLabel: categoryLabel(r.category) }}
                    bot={bot}
                    action={sendToChosen}
                    masters={pickable.map((m) => ({
                      id: m.id,
                      name: m.name,
                      cat: categoryLabel(m.category),
                      inCat: m.category === r.category || (m.extra_categories ?? []).includes(r.category),
                      hasTg: !!m.tg_chat_id,
                      href: m.tg_chat_id ? null : m.telegram ? `https://t.me/${m.telegram}` : m.phone ? telegramLink(null, m.phone) : null,
                      linkToken: m.tg_link_token ?? null,
                    }))}
                  />
                )}
                {r.client_tg_chat_id && (
                  <details className="mt-2 rounded-xl bg-cream p-3 text-[13px]" open={looksLikeSelf(r.description) && r.status !== "done" && r.status !== "spam"}>
                    <summary className="cursor-pointer font-semibold">💬 Написать {r.name || "клиенту"} через бота{looksLikeSelf(r.description) ? " — похоже, это анкета специалиста" : ""}</summary>
                    <form action={messageClient} className="mt-2 space-y-2">
                      <input type="hidden" name="id" value={r.id} />
                      <textarea
                        name="text"
                        rows={5}
                        className="field w-full py-2 text-[13px]"
                        defaultValue={
                          !looksLikeSelf(r.description) && groupsFor(r).sub.length + groupsFor(r).unsub.length === 0
                            ? `Здравствуйте${r.name ? `, ${r.name}` : ""}! Мы получили вашу заявку на NomerOk: «${r.description.slice(0, 120)}».\n\nСейчас подбираем подходящего специалиста — как только найдём, он свяжется с вами напрямую.\n\nДмитрий, NomerOk`
                            : looksLikeSelf(r.description)
                            ? `Здравствуйте${r.name ? `, ${r.name}` : ""}! Вы отправили на NomerOk заявку, но, похоже, вы специалист и хотели разместить свою анкету 🙂\n\nЗаявки — это для тех, кто ищет мастера. Анкету специалиста можно разместить здесь: ${SITE_URL}/ru/join\nПосле этого вы сможете получать заявки клиентов прямо в Telegram.\n\nДмитрий, NomerOk`
                            : ""
                        }
                        placeholder="Текст сообщения"
                      />
                      <button className="btn-primary h-9 px-4 text-[13px]">Отправить в Telegram</button>
                    </form>
                  </details>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-[14px] font-semibold">{r.name || "Без имени"}</span>
                  <a className="btn-ghost h-9 px-3 text-[13px]" href={`tel:${r.phone}`}>{formatPhone(r.phone)}</a>
                  <a className="btn-ghost h-9 px-3 text-[13px]" href={telegramLink(null, r.phone)} target="_blank" rel="noopener noreferrer">Telegram</a>
                  <span className="grow" />
                  {(["in_work", "done", "spam"] as RequestStatus[]).filter((s) => s !== r.status).map((s) => (
                    <form key={s} action={setRequestStatus}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="status" value={s} />
                      <button className="h-9 rounded-full border border-line px-3 text-[13px] hover:bg-cream">{REQ_LABEL[s]}</button>
                    </form>
                  ))}
                  {!r.master_id && r.status !== "done" && (
                    <form action={changeRequestCategory} className="flex items-center gap-1">
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="send" value="on" />
                      <select name="category" defaultValue={r.category} className="h-9 rounded-full border border-line bg-white px-2 text-[12px]">
                        {CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label.ru}
                          </option>
                        ))}
                      </select>
                      <button className="h-9 rounded-full border border-line px-3 text-[12px] hover:bg-cream" title="Сменить раздел и разослать специалистам нового раздела">
                        ↪ Раздел
                      </button>
                    </form>
                  )}
                  {!r.master_id && r.status !== "done" && r.status !== "spam" && (() => {
                    const g = groupsFor(r);
                    const offered = (r.admin_note ?? "").includes("[разослано всем]");
                    if (!r.sent_count && (g.sub.length || g.unsub.length))
                      return (
                        <form action={distributeNow}>
                          <input type="hidden" name="id" value={r.id} />
                          <button className="h-9 rounded-full bg-brand px-3 text-[13px] font-semibold text-white">📨 Разослать ({g.sub.length + g.unsub.length})</button>
                        </form>
                      );
                    if (r.sent_count && !offered && g.unsub.length)
                      return (
                        <form action={offerUnsubscribed}>
                          <input type="hidden" name="id" value={r.id} />
                          <button className="h-9 rounded-full bg-brand px-3 text-[13px] font-semibold text-white">📨 Отправить и неподписанным ({g.unsub.length})</button>
                        </form>
                      );
                    return null;
                  })()}
                  <form action={deleteRequest}>
                    <input type="hidden" name="id" value={r.id} />
                    <ConfirmButton message="Удалить заявку навсегда?" className="h-9 rounded-full border border-line px-3 text-[13px] text-danger hover:bg-[#fdecea]">Удалить</ConfirmButton>
                  </form>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === "pending" && (
        <div className="mt-5 space-y-3">
          {notg && <p className="rounded-xl bg-[#fdf6e6] p-3 text-[14px] text-[#5a4a22]">⏳ Этот специалист ещё не подключил Telegram — анкета не опубликована. Откройте «Редактировать» → там готовое сообщение со ссылкой для него.</p>}
          {pending.some((x) => !x.tg_chat_id) && (
            <p className="rounded-xl bg-white p-3 text-[13px] text-muted">
              Ждут подключения Telegram: <b className="text-ink">{pending.filter((x) => !x.tg_chat_id).length}</b>. Пока специалист не подключит бота, кнопки «Опубликовать» нет — так у всех на сайте подтверждённый номер и заявки доходят.
            </p>
          )}
          {pending.length === 0 && <Empty text="Новых анкет нет." />}
          {pending.map((m) => (
            <MasterRow key={m.id} m={m} views={views[m.id] ?? 0} back="/admin?tab=pending" />
          ))}
        </div>
      )}

      {tab === "bot" && (
        <div className="mt-5 space-y-4 rounded-2xl bg-white p-5">
          <h2 className="text-lg font-bold">Telegram-бот</h2>
          <p className="text-[14px] text-muted">
            Бот подтверждает номера специалистов, рассылает им заявки, сообщает об одобрении профиля и присылает клиентам отклики. Чтобы всё это работало, бот нужно один раз подключить к сайту.
          </p>
          {botResult === "ok" && <p className="rounded-xl bg-brand-soft p-3 text-[14px] text-brand-dark">Бот подключён ✓</p>}
          {botResult === "fail" && <p className="rounded-xl bg-[#fdecea] p-3 text-[14px] text-danger">Не получилось подключить. Проверьте TELEGRAM_BOT_TOKEN на странице /api/health.</p>}
          {botResult === "notoken" && <p className="rounded-xl bg-[#fdecea] p-3 text-[14px] text-danger">Не задан TELEGRAM_BOT_TOKEN.</p>}
          <p className="text-[14px]">
            Статус:{" "}
            {webhook?.url ? (
              <b className="text-brand-dark">подключён</b>
            ) : (
              <b className="text-danger">не подключён</b>
            )}
            {webhook?.url && <span className="block text-[12px] text-muted">{webhook.url}</span>}
            {webhook?.last_error_message && <span className="block text-[12px] text-danger">Последняя ошибка: {webhook.last_error_message}</span>}
          </p>
          <form action={connectBot}>
            <button className="btn-primary h-10 text-[14px]">{webhook?.url ? "Переподключить бота" : "Подключить бота к сайту"}</button>
          </form>
          <div className="border-t border-line pt-4">
            <h3 className="font-semibold">Напоминания клиентам</h3>
            <p className="mt-1 text-[14px] text-muted">
              Каждый день в 11:00 бот: пишет клиентам, если заявку за сутки никто не взял; спрашивает «Удалось договориться?» через сутки после отклика; просит отзыв через 2 дня после договорённости. Специалистам: личную заявку без ответа сутки передаёт другим (после 3 таких подряд анкета — в конце каталога и без кнопки «Написать через сайт»); кто месяц не был активен — трижды напоминает, потом сообщает вам, что стоит позвонить (в архив не убирает); снимает закончившиеся паузы.
            </p>
            {fu && fu !== "fail" && (
              <p className="mt-2 rounded-xl bg-brand-soft p-3 text-[14px] text-brand-dark">
                «Никто не взял» — {fu.split("-")[0]}, «удалось договориться?» — {fu.split("-")[1]}, просьб об отзыве — {fu.split("-")[2]}, пауз
                закончилось — {fu.split("-")[3] ?? 0}, личных заявок передано другим — {fu.split("-")[4] ?? 0}, предупреждений «давно не заходили» —{" "}
                {fu.split("-")[5] ?? 0}, стоит позвонить — {fu.split("-")[6] ?? 0}
              </p>
            )}
            {fu === "fail" && <p className="mt-2 rounded-xl bg-[#fdecea] p-3 text-[14px] text-danger">Не получилось. Выполнена ли миграция 0003?</p>}
            <form action={runFollowupsNow} className="mt-3">
              <button className="btn-ghost h-10 text-[14px]">Отправить напоминания сейчас</button>
            </form>
          </div>
          <p className="text-[12px] text-muted">Нажимайте эту кнопку на том адресе сайта, где он будет работать (например, после подключения домена nomerok.ge — зайдите в админку через него и нажмите ещё раз).</p>
        </div>
      )}

      {tab === "masters" && (
        <div className="mt-5 space-y-3">
          <div className="rounded-2xl bg-white p-4 text-[14px]">
            <b>Примеры профилей</b> (8 шт., с пометкой «Пример профиля», без контактов) показываются на сайте автоматически,
            пока опубликовано меньше {DEMO_UNTIL} настоящих специалистов. Сейчас настоящих: {masters.filter((x) => x.status === "published" && !isDemoSlug(x.slug)).length}.
            {masters.some((x) => isDemoSlug(x.slug)) && (
              <form action={removeDemo} className="mt-2"><button className="btn-ghost h-9 px-4 text-[13px] text-danger">Удалить старые примеры из базы</button></form>
            )}
          </div>
          {moved && <p className="rounded-xl bg-white p-3 text-[14px] font-semibold">✓ Перенесено в правильные разделы: {moved}</p>}
          {msg && <p className="rounded-xl bg-white p-3 text-[14px] font-semibold">{msg}</p>}
          {(() => {
            const live = masters.filter((x) => x.status !== "rejected" && !x.archived_at && !isDemoSlug(x.slug));
            const noTg = live.filter((x) => !x.tg_chat_id);
            const noVerify = live.filter((x) => x.tg_chat_id && !x.phone_verified_at && !x.tg_verified_at);
            if (!noTg.length && !noVerify.length) return null;
            const reachable = noTg.filter((x) => x.telegram || x.phone);
            return (
              <div className="rounded-2xl border border-[#f0d58a] bg-[#fff8e6] p-4 text-[14px]">
                <b>⚠️ Не подтвердили Telegram: {noTg.length + noVerify.length}</b>
                <p className="mt-1 text-[13px] text-muted">Без этого они не получают заявки и не могут войти в кабинет.</p>
                {noVerify.length > 0 && (
                  <form action={remindVerifyAll} className="mt-3 rounded-xl bg-white p-3">
                    <p className="text-[13px]">
                      <b>Бот подключён, номер не подтверждён: {noVerify.length}</b> — {noVerify.map((x) => x.name.split(" ")[0]).join(", ")}
                    </p>
                    <button className="btn-primary mt-2 h-9 px-4 text-[13px]">🔔 Напомнить всем через бота ({noVerify.length})</button>
                  </form>
                )}
                {noTg.length > 0 && (
                  <div className="mt-3 rounded-xl bg-white p-3">
                    <p className="text-[13px]">
                      <b>Бот не подключён: {noTg.length}</b> — бот им написать не может. Нажимайте по очереди: текст с личной ссылкой скопируется, откроется их Telegram — вставьте и отправьте.
                    </p>
                    <AdminCopyList
                      storeKey="nm-remind-tg"
                      items={reachable.map((x) => {
                        const link = botLinkUser ? `https://t.me/${botLinkUser}?start=m_${x.tg_link_token}` : "";
                        return {
                          key: x.id,
                          label: x.name,
                          sub: `${categoryLabel(x.category)}${x.telegram ? ` · @${x.telegram}` : ` · ${formatPhone(x.phone)}`}${x.status === "pending" ? " · анкета на проверке" : ""}`,
                          href: x.telegram ? `https://t.me/${x.telegram}` : telegramLink(null, x.phone),
                          text: `Здравствуйте, ${x.name.split(" ")[0]}! Это NomerOk.ge — ваша анкета «${categoryLabel(x.category)}» на нашем сайте.\n\nЧтобы получать заявки клиентов и входить в личный кабинет, подключите, пожалуйста, нашего Telegram-бота — это 1 минута:\n\n1. Откройте ссылку: ${link}\n2. Нажмите «Начать»\n3. Нажмите «📱 Поделиться номером»\n\nГотово — заявки будут приходить вам прямо в Telegram.\n\nДмитрий, NomerOk.ge`,
                        };
                      })}
                    />
                    {noTg.length > reachable.length && <p className="mt-2 text-[12px] text-muted">Без телефона и Telegram: {noTg.filter((x) => !x.telegram && !x.phone).map((x) => x.name).join(", ")}</p>}
                  </div>
                )}
              </div>
            );
          })()}
          {(() => {
            const inOther = masters.filter((x) => x.category === "other" && x.status !== "rejected");
            if (!inOther.length) return null;
            const rows = inOther.map((x) => ({ m: x, guess: guessCategory(`${x.services}\n${x.about}\n${x.credentials ?? ""}`) }));
            const sure = rows.filter((r) => r.guess);
            return (
              <div className="rounded-2xl bg-white p-4 text-[14px]">
                <b>📂 В разделе «Другое»: {inOther.length}</b>
                <p className="mt-1 text-[13px] text-muted">Подсказка раздела — по тексту анкеты. Проверьте и перенесите. Специалисту ничего не приходит.</p>
                {sure.length > 0 && (
                  <form action={moveMasterCategory} className="mt-2">
                    <input type="hidden" name="ids" value={sure.map((r) => r.m.id).join(",")} />
                    <input type="hidden" name="cats" value={sure.map((r) => r.guess).join(",")} />
                    <button className="btn-primary h-9 px-4 text-[13px]">Перенести все по подсказкам ({sure.length})</button>
                  </form>
                )}
                <div className="mt-3 divide-y divide-line">
                  {rows.map(({ m: x, guess }) => (
                    <form key={x.id} action={moveMasterCategory} className="flex flex-wrap items-center gap-2 py-2">
                      <input type="hidden" name="ids" value={x.id} />
                      <div className="min-w-0 grow basis-60">
                        <Link href={`/admin/masters/${x.id}`} className="font-semibold underline">{x.name}</Link>
                        <p className="line-clamp-2 text-[12px] text-muted">{x.services || x.about}</p>
                      </div>
                      <select name="category" defaultValue={guess ?? "other"} className="h-9 rounded-full border border-line bg-white px-2 text-[12px]">
                        {CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>{c.label.ru}</option>
                        ))}
                      </select>
                      <button className="h-9 rounded-full border border-line px-3 text-[12px] hover:bg-cream">↪ Перенести</button>
                    </form>
                  ))}
                </div>
              </div>
            );
          })()}
          <Link href="/admin/links" className="block rounded-2xl bg-white p-4 text-[14px] font-semibold text-brand hover:bg-brand-soft">
            🔗 Перенести ссылки из текстов анкет в «Соцсети и сайт» →
          </Link>
          <Link href="/admin/leads" className="block rounded-2xl bg-white p-4 text-[14px] font-semibold text-brand hover:bg-brand-soft">
            🔎 Поиск специалистов в чатах Telegram →
          </Link>
          <p className="text-[13px] text-muted">«Открытий» — сколько разных посетителей открыли контакты специалиста в этом месяце. Пригодится для расчёта оплаты.</p>
          {others.length === 0 && <Empty text="Опубликованных специалистов пока нет. Опубликуйте анкету или добавьте специалиста вручную." />}
          {others.map((m) => (
            <MasterRow key={m.id} m={m} views={views[m.id] ?? 0} back="/admin?tab=masters" />
          ))}
        </div>
      )}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-2xl bg-white p-6 text-center text-[14px] text-muted">{text}</p>;
}

function MasterRow({ m, views, back }: { m: Master; views: number; back: string }) {
  const actions: { status: Master["status"]; label: string; primary?: boolean }[] =
    m.status === "published"
      ? [{ status: "hidden", label: "Скрыть" }]
      : [{ status: "published", label: "Опубликовать", primary: true }, ...(m.status === "pending" ? [{ status: "rejected" as const, label: "Отклонить" }] : [])];
  return (
    <div className="rounded-2xl bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <Link href={`/admin/masters/${m.id}`} className="text-[16px] font-semibold hover:underline">{m.name}</Link>
          <div className="text-[13px] text-muted">
            {[m.category, ...(m.extra_categories ?? [])].map((c) => categoryLabel(c)).join(", ")} · {formatPhone(m.phone)}{m.telegram ? ` · @${m.telegram}` : ""} · {when(m.created_at)}
            {m.last_active_at ? ` · был(а) активен: ${when(m.last_active_at)}` : ""}
          </div>
          <div className="mt-1 text-[12px]">
            {m.phone_verified_at ? (
              <span className="rounded-full bg-brand-soft px-2 py-0.5 text-brand-dark">✓ номер подтверждён в Telegram</span>
            ) : m.tg_verified_at ? (
              <span className="rounded-full bg-brand-soft px-2 py-0.5 text-brand-dark">Telegram подключён (там другой номер), заявки получает</span>
            ) : m.tg_chat_id ? (
              <span className="rounded-full bg-[#fdf6e6] px-2 py-0.5 text-[#5a4a22]">Telegram подключён, номер не подтверждён</span>
            ) : (
              <span className="rounded-full bg-cream px-2 py-0.5 text-muted">Telegram не подключён</span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 text-[13px]">
          <span className="rounded-full bg-cream px-2.5 py-0.5">{MASTER_LABEL[m.status]}</span>
          {m.archived_at && <span className="rounded-full bg-[#fdecea] px-2.5 py-0.5 text-danger">📦 архив{m.archived_reason === "missed" ? " (не отвечал на заявки)" : m.archived_reason === "inactive" ? " (месяц без активности)" : ""}</span>}
          {isAwayNow(m) && <span className="rounded-full bg-[#fdf6e6] px-2.5 py-0.5 text-[#5a4a22]">⏸ пауза{m.away_until ? ` до ${m.away_until}` : ""}</span>}
          <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-brand-dark">Открытий: {views}</span>
        </div>
      </div>
      <p className="mt-2 line-clamp-3 whitespace-pre-line text-[14px] text-[#3a3935]">{m.services}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {actions.map((a) =>
          a.status === "published" && !m.tg_chat_id ? (
            <form key={a.status} action={setMasterStatus} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="id" value={m.id} />
              <input type="hidden" name="status" value="published" />
              <input type="hidden" name="force" value="1" />
              <input type="hidden" name="back" value={back} />
              <span className="rounded-full bg-[#fdf6e6] px-3 py-1.5 text-[13px] font-semibold text-[#5a4a22]">⏳ Ждём подключения Telegram</span>
              <ConfirmButton message={`Опубликовать «${m.name}» без Telegram? Номер не подтверждён, заявки через бота он не получит.`} className="h-9 rounded-full px-3 text-[12px] text-muted underline">
                опубликовать без Telegram
              </ConfirmButton>
            </form>
          ) : (
            <form key={a.status} action={setMasterStatus}>
              <input type="hidden" name="id" value={m.id} />
              <input type="hidden" name="status" value={a.status} />
              <input type="hidden" name="back" value={back} />
              <button className={a.primary ? "btn-primary h-9 px-4 text-[13px]" : "btn-ghost h-9 px-4 text-[13px]"}>{a.label}</button>
            </form>
          ),
        )}
        {m.status !== "published" && (
          <form action={deleteMaster}>
            <input type="hidden" name="id" value={m.id} />
            <input type="hidden" name="back" value={back} />
            <ConfirmButton message={`Удалить анкету «${m.name}» навсегда?`} className="btn-ghost h-9 px-4 text-[13px] text-danger">Удалить</ConfirmButton>
          </form>
        )}
        <Link href={`/admin/masters/${m.id}`} className="btn-ghost h-9 px-4 text-[13px]">Редактировать</Link>
        <Link href={`/admin/messages?m=${m.id}`} className="btn-ghost h-9 px-4 text-[13px]">💬 Написать</Link>
        {m.archived_at && (
          <form action={adminUnarchive}>
            <input type="hidden" name="id" value={m.id} />
            <button className="btn-ghost h-9 px-4 text-[13px]">Вернуть из архива</button>
          </form>
        )}
        {m.status === "published" && (
          <Link href={`/ru/master/${m.slug}`} target="_blank" className="btn-ghost h-9 px-4 text-[13px]">На сайте ↗</Link>
        )}
      </div>
    </div>
  );
}

/** Что происходит с заявкой — по шагам, со временем (Тбилиси). */
function RequestTimeline({ r, resp, name }: { r: import("@/lib/types").ClientRequest; resp: { id: string; at: string }[]; name: (id: string) => string }) {
  const t = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString("ru-RU", { timeZone: "Asia/Tbilisi", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
  const steps: { icon: string; text: React.ReactNode; at?: string | null; bad?: boolean }[] = [];
  steps.push({ icon: "📝", text: r.master_id || r.direct_checked_at ? "Клиент написал специалисту с его страницы" : "Клиент оставил заявку", at: r.created_at });
  if ("approved_at" in r && !r.approved_at && r.status !== "spam") steps.push({ icon: "🕐", text: "Ждёт вашего одобрения — специалистам не отправлена", bad: true });
  if (r.pending_client) steps.push({ icon: "⏳", text: "Ждёт, пока клиент подключит Telegram или войдёт на сайт — специалистам ещё не отправлена", bad: true });
  if ((r.sent_count ?? 0) > 0) steps.push({ icon: "📨", text: `Отправлено специалистам в Telegram: ${r.sent_count}` });
  for (const x of resp) steps.push({ icon: "✋", text: <>Откликнулся: <b className="text-ink">{name(x.id)}</b> — клиент получил его контакты</>, at: x.at });
  if (r.direct_checked_at) steps.push({ icon: "↪️", text: "Специалист не ответил за сутки — заявка передана другим специалистам", at: r.direct_checked_at, bad: true });
  if (r.client_tg_chat_id) steps.push({ icon: "🔔", text: "Клиент подключил Telegram — получает отклики и вопросы бота" });
  if (r.followup_at) steps.push({ icon: "❓", text: "Бот спросил клиента «Удалось договориться?»", at: r.followup_at });
  if (r.outcome === "agreed") steps.push({ icon: "🤝", text: <>Клиент ответил: договорились{r.outcome_master_id ? <> с <b className="text-ink">{name(r.outcome_master_id)}</b></> : null}</>, at: r.outcome_at });
  if (r.outcome === "none") steps.push({ icon: "😕", text: "Клиент ответил: никто не помог", at: r.outcome_at, bad: true });
  if (r.outcome === "closed") steps.push({ icon: "🔒", text: "Клиент закрыл заявку — больше не нужна", at: r.outcome_at });
  if (r.review_invited_at) steps.push({ icon: "⭐", text: "Клиента попросили оставить отзыв", at: r.review_invited_at });
  const waiting = !r.pending_client && !r.outcome && r.status !== "spam" && r.status !== "done";
  const next = !waiting
    ? null
    : resp.length
      ? "Дальше: через сутки после отклика бот спросит клиента, удалось ли договориться."
      : r.master_id
        ? "Дальше: ждём ответа специалиста. Если за сутки не ответит — бот передаст заявку другим."
        : "Дальше: ждём откликов. Если за сутки никто не откликнется — бот предложит клиенту другие анкеты, а вам придёт уведомление.";
  return (
    <div className="mt-3 rounded-xl bg-cream/60 p-3">
      <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-muted">Что происходит</p>
      <ol className="space-y-1 text-[13px]">
        {steps.map((x, i) => (
          <li key={i} className={`flex gap-2 ${x.bad ? "text-danger" : "text-[#3a3935]"}`}>
            <span>{x.icon}</span>
            <span className="grow">{x.text}</span>
            {x.at && <span className="shrink-0 text-muted">{t(x.at)}</span>}
          </li>
        ))}
      </ol>
      {next && <p className="mt-2 text-[12.5px] text-muted">{next}</p>}
      <p className="mt-1 text-[12px] text-muted">Если специалист сразу позвонил клиенту по номеру из Telegram, сайт этого не видит — узнаем из ответа клиента на вопрос бота.</p>
    </div>
  );
}
