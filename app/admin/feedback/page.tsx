import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin-auth";
import { feedbackSince } from "@/lib/feedback";
import { adminListMasters } from "@/lib/db";

export const dynamic = "force-dynamic";

const ACTIONS: [string, string][] = [
  ["sub_on", "🔔 Включили заявки"],
  ["sub_off", "🔕 Отключили заявки"],
  ["zayavki", "📩 Открыли /zayavki"],
  ["invite", "🤝 Открыли «Пригласить коллегу» (/invite)"],
  ["free", "🕐 Отметили «Есть время» (/free)"],
  ["pause", "🏖 Поставили паузу (/pause)"],
  ["resume", "▶️ Сняли паузу (/resume)"],
  ["news_off", "🔕 Клиенты отписались от новостей"],
  ["tg_login_client", "✈️ Клиенты вошли через Telegram (одно касание)"],
  ["tg_login_spec", "✈️ Специалисты вошли через Telegram (одно касание)"],
  ["tg_join", "🆕 Начали регистрацию через Telegram (одно касание)"],
  ["miniapp", "📱 Открыли кабинет внутри Telegram"],
];

const fmt = (iso: string) => new Date(iso).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tbilisi" });

export default async function AdminFeedback({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const days = Math.min(90, Math.max(1, Number((await searchParams).days) || 7));
  const [{ inbox, actions }, masters] = await Promise.all([feedbackSince(days), adminListMasters().catch(() => [])]);
  const byId = new Map(masters.map((m) => [m.id, m]));
  const fromMasters = inbox.filter((x) => x.master_id).length;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/admin" className="text-[14px] text-muted hover:text-ink">
        ← Назад
      </Link>
      <h1 className="text-[22px] font-bold">📥 Отклики</h1>
      <p className="text-[14px] text-muted">Что люди написали боту и что сделали после рассылок. Считаем людей, а не нажатия.</p>
      <div className="flex flex-wrap gap-2 text-[14px]">
        {[3, 7, 14, 30].map((d) => (
          <Link key={d} href={`/admin/feedback?days=${d}`} className={`rounded-full px-3 py-1 ${d === days ? "bg-ink text-white" : "bg-cream hover:bg-line"}`}>
            {d} дн.
          </Link>
        ))}
      </div>

      <section className="rounded-2xl bg-white p-4">
        <h2 className="text-[17px] font-bold">Действия в боте за {days} дн.</h2>
        <ul className="mt-2 divide-y divide-line text-[14px]">
          {ACTIONS.map(([k, label]) => (
            <li key={k} className="flex justify-between py-1.5">
              <span>{label}</span>
              <b>{actions[k] ?? 0}</b>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[12px] text-muted">Счёт начался 15 декабря 2026 — раньше эти действия не записывались.</p>
      </section>

      <section className="rounded-2xl bg-white p-4">
        <h2 className="text-[17px] font-bold">
          Сообщения боту: {inbox.length} {fromMasters ? `(от специалистов — ${fromMasters})` : ""}
        </h2>
        {inbox.length === 0 ? (
          <p className="mt-2 text-[14px] text-muted">Пока никто не написал.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {inbox.map((x) => {
              const m = x.master_id ? byId.get(x.master_id) : null;
              return (
                <li key={x.id} className="rounded-xl bg-cream p-3 text-[14px]">
                  <div className="flex flex-wrap items-center gap-x-2 text-[12.5px] text-muted">
                    <b className="text-ink">{x.name || "—"}</b>
                    {x.username && <span>@{x.username}</span>}
                    {m ? (
                      <Link href={`/admin/masters/${m.id}`} className="rounded-full bg-brand-soft px-2 py-0.5 text-brand-dark">
                        специалист: {m.name}
                      </Link>
                    ) : (
                      <span className="rounded-full bg-white px-2 py-0.5">клиент</span>
                    )}
                    <span>· {fmt(x.created_at)}</span>
                  </div>
                  <p className="mt-1 whitespace-pre-line">{x.text}</p>
                  <Link href={m ? `/admin/messages?m=${m.id}` : `/admin/messages?chat=${x.chat_id}`} className="mt-1.5 inline-block text-[13px] font-semibold text-brand underline">
                    💬 Ответить
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-2 text-[12px] text-muted">Ответить можно здесь («💬 Ответить») или в Telegram: смахните сообщение от бота влево и напишите ответ.</p>
      </section>
    </div>
  );
}
