import type { Metadata } from "next";
import Link from "next/link";
import { MyNav } from "@/components/MyNav";
import { LoginBox } from "@/components/LoginBox";
import { providerEnabled } from "@/lib/oauth";
import { currentClientChatId } from "@/lib/client-auth";
import { listClientRequests, listMyReviews, listMySubscriptions, listResponsesFor } from "@/lib/client-db";
import { reminderById } from "@/lib/reminders";
import { categoryPlural } from "@/lib/categories";
import { cityIn, isCity } from "@/lib/cities";
import { unsubscribeFromMy } from "./actions";
import { slimMaster } from "@/lib/catalog-slim";
import { localizeMasters } from "@/lib/translate-db";
import { listPublishedMasters } from "@/lib/db";
import { hasReviewFrom } from "@/lib/reviews-db";
import { reviewToken } from "@/lib/signed";
import { botLink, telegramBotId } from "@/lib/telegram";
import { categoryLabel } from "@/lib/categories";
import { MY } from "@/lib/my-text";
import { getOffer, referralsOfChat } from "@/lib/referral-db";
import { href } from "@/lib/i18n";
import { langOf, pageMeta, type LangParams } from "@/lib/i18n/page";
import { CloseRequestButton, LogoutButton, MyFavs } from "@/components/MyClient";

export const dynamic = "force-dynamic";

const EXTRA = {
  ru: {
    reviews: "⭐ Мои отзывы", st: { published: "Опубликован", pending: "На проверке", rejected: "Не опубликован" } as Record<string, string>, reply: "Ответ специалиста",
    subs: "🔔 Напоминания и подписки", noSubs: "Подписок пока нет.", addRem: "Выбрать напоминания по дому", off: "Отписаться",
    alert: (what: string) => `Сообщить о новых: ${what}`,
  },
  en: {
    reviews: "⭐ My reviews", st: { published: "Published", pending: "Under review", rejected: "Not published" } as Record<string, string>, reply: "Specialist's reply",
    subs: "🔔 Reminders and alerts", noSubs: "No subscriptions yet.", addRem: "Choose home reminders", off: "Unsubscribe",
    alert: (what: string) => `New specialists: ${what}`,
  },
  ka: {
    reviews: "⭐ ჩემი შეფასებები", st: { published: "გამოქვეყნებულია", pending: "მოწმდება", rejected: "არ გამოქვეყნდა" } as Record<string, string>, reply: "სპეციალისტის პასუხი",
    subs: "🔔 შეხსენებები და გამოწერები", noSubs: "გამოწერები ჯერ არ არის.", addRem: "შეხსენებების არჩევა", off: "გაუქმება",
    alert: (what: string) => `ახალი სპეციალისტები: ${what}`,
  },
} as const;

const REFS = {
  ru: {
    title: "Мои рекомендации",
    wait: "Ждём, когда друг обратится к специалисту и назовёт этот код.",
    used: (r: string) => (r ? `✅ Друг пришёл! Ваш бонус: ${r}. Назовите специалисту этот код, чтобы получить его.` : "✅ Друг пришёл — спасибо за рекомендацию!"),
    done: "🎁 Бонус получен.",
  },
  en: {
    title: "My recommendations",
    wait: "Waiting for your friend to contact the specialist and name this code.",
    used: (r: string) => (r ? `✅ Your friend came! Your bonus: ${r}. Tell the specialist this code to get it.` : "✅ Your friend came — thanks for the recommendation!"),
    done: "🎁 Bonus received.",
  },
  ka: {
    title: "ჩემი რეკომენდაციები",
    wait: "ველოდებით, როცა მეგობარი მიმართავს სპეციალისტს და დაასახელებს კოდს.",
    used: (r: string) => (r ? `✅ მეგობარი მოვიდა! თქვენი ბონუსი: ${r}. მისაღებად უთხარით სპეციალისტს ეს კოდი.` : "✅ მეგობარი მოვიდა — მადლობა რეკომენდაციისთვის!"),
    done: "🎁 ბონუსი მიღებულია.",
  },
} as const;

export async function generateMetadata({ params }: LangParams): Promise<Metadata> {
  const lang = await langOf(params);
  return { ...pageMeta(lang, "/my", MY[lang].title), robots: { index: false } };
}

export default async function MyPage({ params, searchParams }: LangParams & { searchParams: Promise<{ expired?: string }> }) {
  const lang = await langOf(params);
  const t = MY[lang];
  const chatId = await currentClientChatId();

  if (!chatId) {
    const link = await botLink(`my_${lang}`);
    const { expired } = await searchParams;
    return (
      <div className="mx-auto max-w-6xl px-4 pb-10 pt-2 sm:px-6 sm:pt-4">
        <MyNav lang={lang} active="req" />
        <div className="mx-auto max-w-xl pt-8">
        <h1 className="text-[26px] font-bold">{t.title}</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">{t.loginLead}</p>
        {expired && <p className="mt-3 rounded-xl bg-[#fdf6e6] p-3 text-[14px]">⏰ Ссылка устарела — войдите ещё раз.</p>}
        <div className="mt-6">
          <LoginBox lang={lang} intent="client" google={providerEnabled("google")} facebook={providerEnabled("facebook")} tgLink={link} tgLabel={t.loginBtn} tgBotId={telegramBotId()} />
        </div>
        <p className="mt-2 text-center text-[13px] text-muted">{t.loginNote}</p>
        </div>
      </div>
    );
  }

  const [requests, masters] = await Promise.all([listClientRequests(chatId).catch(() => []), listPublishedMasters().then((x) => localizeMasters(x, lang)).catch(() => [])]);
  const responses = await listResponsesFor(requests.map((r) => r.id)).catch(() => []);
  const myRefs = await referralsOfChat(chatId).catch(() => []);
  const [myReviews, subs] = await Promise.all([listMyReviews(chatId).catch(() => []), listMySubscriptions(chatId).catch(() => ({ reminders: [] as string[], alerts: [] as { cat: string; city: string }[] }))]);
  const x = EXTRA[lang];
  const refRows = await Promise.all(myRefs.map(async (x) => ({ x, offer: await getOffer(x.master_id).catch(() => null) })));
  const byId = new Map(masters.map((m) => [m.id, m]));
  const fmt = (iso: string) => new Date(iso).toLocaleDateString(lang === "ka" ? "ka-GE" : lang === "en" ? "en-GB" : "ru-RU", { day: "numeric", month: "long" });

  const rows = await Promise.all(
    requests.map(async (r) => {
      const ids = [...new Set([r.outcome_master_id, ...responses.filter((x) => x.request_id === r.id).map((x) => x.master_id)].filter(Boolean) as string[])];
      const people = await Promise.all(
        ids.map(async (id) => {
          const m = byId.get(id);
          if (!m) return null;
          const reviewed = await hasReviewFrom(id, chatId).catch(() => true);
          return { m, review: reviewed ? null : href(lang, `/review?t=${reviewToken({ m: id, c: chatId, n: (r.name || "").slice(0, 60), r: r.id })}`), agreed: r.outcome_master_id === id };
        }),
      );
      return { r, people: people.filter((p): p is NonNullable<typeof p> => !!p) };
    }),
  );

  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 pt-2 sm:px-6 sm:pt-4">
      <MyNav lang={lang} active="req" signed />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[26px] font-bold">{t.title}</h1>
        <div className="flex items-center gap-4">
          <Link href={href(lang, "/request")} className="btn-primary h-10 px-4 text-[14px]">
            + {t.newRequest}
          </Link>
          <LogoutButton lang={lang} />
        </div>
      </div>

      <h2 className="mt-8 text-[19px] font-bold">{t.requests}</h2>
      {rows.length === 0 ? (
        <p className="mt-3 rounded-2xl bg-cream p-5 text-[14px] text-muted">{t.noRequests}</p>
      ) : (
        <div className="mt-3 space-y-3">
          {rows.map(({ r, people }) => (
            <div key={r.id} className="rounded-2xl border border-line bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
                <span className="font-semibold text-ink">{categoryLabel(r.category, lang)}</span>
                <span>· {fmt(r.created_at)}</span>
                <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-medium ${r.status === "done" ? "bg-cream text-muted" : r.status === "taken" ? "bg-brand-soft text-brand-dark" : "bg-[#fdf6e6] text-[#5a4a22]"}`}>
                  {t.status[r.status] ?? r.status}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-line text-[15px]">{r.description}</p>
                {(r.photos ?? []).length > 0 && (
                  <div className="mt-2 flex gap-2">
                    {(r.photos ?? []).map((u) => (
                      <a key={u} href={u} target="_blank" rel="noopener noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={u} alt="" className="h-20 w-20 rounded-lg object-cover" />
                      </a>
                    ))}
                  </div>
                )}
              {r.when_text && (
                <p className="mt-1 text-[13px] text-muted">
                  {t.when}: {r.when_text}
                </p>
              )}
              <div className="mt-3">
                <p className="text-[13px] font-semibold">{t.responded}</p>
                {people.length === 0 ? (
                  <p className="mt-1 text-[13px] text-muted">{r.status === "done" ? "—" : t.noResponses}</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {people.map(({ m, review, agreed }) => (
                      <li key={m.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-cream px-3 py-2">
                        <span className="font-semibold">{m.name}</span>
                        <span className="text-[13px] text-muted">{categoryLabel(m.category, lang)}</span>
                        {agreed && <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[12px] text-brand-dark">🤝 {t.worked}</span>}
                        <span className="grow" />
                        <Link href={href(lang, `/master/${m.slug}`)} className="btn-ghost h-8 px-3 text-[13px]">
                          {t.profile}
                        </Link>
                        {review && (
                          <Link href={review} className="btn-ghost h-8 px-3 text-[13px]">
                            ⭐ {t.review}
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {r.status !== "done" && <CloseRequestButton id={r.id} lang={lang} />}
                <Link href={href(lang, `/request?category=${r.category}${r.city && r.city !== "batumi" ? `&city=${r.city}` : ""}`)} className="btn-ghost h-9 px-4 text-[13px]">
                  ↻ {t.similar}
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {refRows.length > 0 && (
        <>
          <h2 className="mt-10 text-[19px] font-bold">🎁 {REFS[lang].title}</h2>
          <ul className="mt-3 space-y-2">
            {refRows.map(({ x, offer }) => {
              const m = masters.find((mm) => mm.id === x.master_id);
              return (
                <li key={x.code} className="rounded-2xl border border-[#f0d58a] bg-[#fffaf0] p-4">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-mono text-[15px] font-bold tracking-wider">{x.code}</span>
                    {m && (
                      <Link href={href(lang, `/master/${m.slug}`)} className="text-[14px] font-semibold text-brand hover:underline">
                        {m.name}
                      </Link>
                    )}
                  </div>
                  <p className="mt-1.5 text-[14px]">
                    {x.reward_at ? REFS[lang].done : x.used_at ? REFS[lang].used(offer?.reward ?? "") : REFS[lang].wait}
                  </p>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {myReviews.length > 0 && (
        <>
          <h2 className="mt-10 text-[19px] font-bold">{x.reviews}</h2>
          <ul className="mt-3 space-y-2">
            {myReviews.map((rv) => {
              const m = byId.get(rv.master_id);
              return (
                <li key={rv.id} className="rounded-2xl border border-line bg-white p-4">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px]">
                    <span className="text-[#e0a526]">{"★".repeat(rv.rating)}<span className="text-line">{"★".repeat(5 - rv.rating)}</span></span>
                    {m ? (
                      <Link href={href(lang, `/master/${m.slug}`)} className="font-semibold text-brand hover:underline">
                        {m.name}
                      </Link>
                    ) : null}
                    <span className="text-[13px] text-muted">· {fmt(rv.created_at)}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[12px] ${rv.status === "published" ? "bg-brand-soft text-brand-dark" : "bg-cream text-muted"}`}>{x.st[rv.status] ?? rv.status}</span>
                  </div>
                  {rv.text && <p className="mt-1.5 whitespace-pre-line text-[14px]">{rv.text}</p>}
                  {rv.reply && (
                    <p className="mt-2 rounded-xl bg-cream px-3 py-2 text-[13px]">
                      <b>{x.reply}:</b> {rv.reply}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}

      <h2 className="mt-10 text-[19px] font-bold">{x.subs}</h2>
      {subs.reminders.length + subs.alerts.length === 0 ? (
        <p className="mt-3 rounded-2xl bg-cream p-4 text-[14px] text-muted">{x.noSubs}</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {subs.reminders.map((k) => {
            const rm = reminderById(k);
            if (!rm) return null;
            return (
              <li key={`r-${k}`} className="flex flex-wrap items-center gap-2 rounded-xl bg-cream px-3 py-2 text-[14px]">
                <span>
                  {rm.emoji} {rm.title[lang]} <span className="text-[13px] text-muted">· {rm.when[lang]}</span>
                </span>
                <span className="grow" />
                <form action={unsubscribeFromMy}>
                  <input type="hidden" name="kind" value="rem" />
                  <input type="hidden" name="key" value={k} />
                  <button className="btn-ghost h-8 px-3 text-[13px]">{x.off}</button>
                </form>
              </li>
            );
          })}
          {subs.alerts.map((a) => (
            <li key={`a-${a.cat}-${a.city}`} className="flex flex-wrap items-center gap-2 rounded-xl bg-cream px-3 py-2 text-[14px]">
              <span>🆕 {x.alert(`${categoryPlural(a.cat, lang).toLowerCase()}${isCity(a.city) ? ` ${cityIn(a.city, lang)}` : ""}`)}</span>
              <span className="grow" />
              <form action={unsubscribeFromMy}>
                <input type="hidden" name="kind" value="alert" />
                <input type="hidden" name="key" value={`${a.cat}_${a.city}`} />
                <button className="btn-ghost h-8 px-3 text-[13px]">{x.off}</button>
              </form>
            </li>
          ))}
        </ul>
      )}
      <Link href={href(lang, "/napominaniya")} className="mt-2 inline-block text-[14px] font-semibold text-brand hover:underline">
        + {x.addRem}
      </Link>

      <h2 className="mt-10 text-[19px] font-bold">❤️ {t.favs}</h2>
      <p className="text-[13px] text-muted">{t.favsNote}</p>
      <MyFavs masters={masters.map(slimMaster)} lang={lang} />
    </div>
  );
}
