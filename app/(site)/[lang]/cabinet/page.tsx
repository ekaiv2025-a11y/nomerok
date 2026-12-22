import { cleanExtraPlaces } from "@/lib/extra-places";
import { DeleteProfile } from "@/components/DeleteProfile";
import { listingsOf } from "@/lib/realty-db";
import { SlotsEditor } from "@/components/SlotsEditor";
import { cleanSlots } from "@/lib/slots";
import { deleteUntil } from "@/lib/master-delete";
import { eventsOfMaster } from "@/lib/events-db";
import { EventAddForm } from "@/components/EventAddForm";
import { MyEvents } from "@/components/MyEvents";
import { portfolioLimit, portfolioSections } from "@/lib/portfolio";
import { subcatsOf } from "@/lib/subcats";
import type { Metadata } from "next";
import Link from "next/link";
import { CabinetArticles } from "@/components/CabinetArticles";
import { TgStoryButton } from "@/components/TgStoryButton";
import { InviteColleague } from "@/components/InviteColleague";
import { CabinetMerge } from "@/components/CabinetMerge";
import Script from "next/script";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminGetMaster, touchActive } from "@/lib/db";
import { UnarchiveButton } from "@/components/UnarchiveButton";
import { PortfolioEditor } from "@/components/PortfolioEditor";
import { DocumentsEditor } from "@/components/DocumentsEditor";
import { signedUrls } from "@/lib/documents";
import { masterStats, viewsByDay } from "@/lib/stats";
import { StatsCard } from "@/components/StatsCard";
import { CabinetOrgs } from "@/components/CabinetOrgs";
import { CabinetRealty } from "@/components/CabinetRealty";
import { isRealtor } from "@/lib/realty-auth";
import { QrCards } from "@/components/QrCards";
import { NotifyToggle } from "@/components/NotifyToggle";
import { CabinetOrders } from "@/components/CabinetOrders";
import { ShortLinkCard } from "@/components/ShortLinkCard";
import { ReferralEditor } from "@/components/ReferralEditor";
import { CabinetLogin } from "@/components/CabinetLogin";
import { SpecMark } from "@/components/SpecMark";
import { ProfileCards } from "@/components/ProfileCards";
import { subcatLine } from "@/lib/subcats";
import { priceText } from "@/components/MasterCard";
import { posStyle } from "@/lib/photo-pos";

const DEL_T = {
  ru: { title: "Анкета удалена", text: (d: string) => `Клиенты её не видят, заявки не приходят. До ${d} анкету можно вернуть со всеми фото и отзывами, потом она удалится насовсем.`, btn: "Восстановить анкету" },
  en: { title: "Profile deleted", text: (d: string) => `Clients can't see it and you get no requests. Until ${d} you can restore it with all photos and reviews; after that it is deleted for good.`, btn: "Restore profile" },
  ka: { title: "ანკეტა წაშლილია", text: (d: string) => `კლიენტები ვერ ხედავენ, განაცხადები არ მოდის. ${d}-მდე შეგიძლიათ აღადგინოთ ფოტოებითა და შეფასებებით, შემდეგ სამუდამოდ წაიშლება.`, btn: "ანკეტის აღდგენა" },
} as const;
const CAB_TABS = {
  ru: [["home", "🏠 Главная"], ["orders", "📩 Заявки"], ["profile", "✏️ Анкета"], ["reviews", "⭐ Отзывы"], ["promo", "🚀 Продвижение"], ["events", "🎟 Мероприятия"], ["articles", "✍️ Статьи"]],
  en: [["home", "🏠 Home"], ["orders", "📩 Requests"], ["profile", "✏️ Profile"], ["reviews", "⭐ Reviews"], ["promo", "🚀 Promotion"], ["events", "🎟 Events"], ["articles", "✍️ Articles"]],
  ka: [["home", "🏠 მთავარი"], ["orders", "📩 მოთხოვნები"], ["profile", "✏️ ანკეტა"], ["reviews", "⭐ შეფასებები"], ["promo", "🚀 პოპულარიზაცია"], ["events", "🎟 ღონისძიებები"], ["articles", "✍️ სტატიები"]],
} as const;

const REALTY_TAB = { ru: "🏠 Объекты", en: "🏠 Listings", ka: "🏠 ობიექტები" } as const;
const REALTY_HOME = {
  ru: { title: "🏠 Ваши объекты", count: (n: number) => (n ? `На сайте: ${n}` : "Пока нет объектов на сайте"), add: "+ Добавить объект", dev: "🏗 Добавить ЖК застройщика", all: "Все объекты" },
  en: { title: "🏠 Your listings", count: (n: number) => (n ? `Live: ${n}` : "No live listings yet"), add: "+ Add a property", dev: "🏗 Add a development", all: "All listings" },
  ka: { title: "🏠 თქვენი ობიექტები", count: (n: number) => (n ? `საიტზე: ${n}` : "ჯერ არ არის"), add: "+ ობიექტის დამატება", dev: "🏗 კომპლექსის დამატება", all: "ყველა ობიექტი" },
} as const;
const OR = { ru: "или войти по ссылке из бота", en: "or log in with a link from the bot", ka: "ან შედით ბოტის ბმულით" } as const;
import { mastersWithBonus, offerStatus, recentCodes } from "@/lib/referral-db";
import { BONUS } from "@/lib/bonus-text";
import { transliterate } from "@/lib/slug";
import { SITE_URL } from "@/lib/site";
import { getDict, href } from "@/lib/i18n";
import { langOf, type LangParams } from "@/lib/i18n/page";
import { currentSpecialistId } from "@/lib/spec-auth";
import { botLink, botUsername, telegramBotId } from "@/lib/telegram";
import { LoginBox } from "@/components/LoginBox";
import { providerEnabled } from "@/lib/oauth";
import { isAccountChat } from "@/lib/accounts";

const CAB_AUTH = {
  ru: {
    other: "Регистрировались через Google или почту?",
    title: "Вход в кабинет",
    has: (e: string) => `Вход через Google/почту: ${e}. Сообщения и заявки дублируются на неё, если не подключён Telegram.`,
    tg: "Telegram подключён — заявки приходят туда.",
    add: "Добавьте запасной вход через Google или почту — пригодится, если потеряете доступ к Telegram.",
    addBtn: "Добавить вход через Google или почту",
    linked: "✅ Готово: теперь можно входить и через Google/почту.",
  },
  en: {
    other: "Signed up with Google or email?",
    title: "Signing in",
    has: (e: string) => `Google/email sign-in: ${e}. Messages and requests go there if Telegram isn't connected.`,
    tg: "Telegram is connected — requests come there.",
    add: "Add a backup sign-in with Google or email in case you lose access to Telegram.",
    addBtn: "Add Google or email sign-in",
    linked: "✅ Done: you can now sign in with Google/email too.",
  },
  ka: {
    other: "დარეგისტრირდით Google-ით ან ელფოსტით?",
    title: "კაბინეტში შესვლა",
    has: (e: string) => `შესვლა Google-ით/ელფოსტით: ${e}. თუ Telegram არ არის მიერთებული, შეტყობინებები და განაცხადები იქ მოვა.`,
    tg: "Telegram მიერთებულია — განაცხადები იქ მოდის.",
    add: "დაამატეთ სათადარიგო შესვლა Google-ით ან ელფოსტით — გამოგადგებათ, თუ Telegram-ზე წვდომას დაკარგავთ.",
    addBtn: "Google-ით ან ელფოსტით შესვლის დამატება",
    linked: "✅ მზადაა: ახლა შეგიძლიათ შეხვიდეთ Google-ითაც/ელფოსტითაც.",
  },
} as const;
import { profileSteps } from "@/lib/profile";
import { categoryLabel } from "@/lib/categories";
import { formatPhone } from "@/lib/phone";
import { CabinetForm } from "@/components/CabinetForm";
import { AvailabilityCard } from "@/components/AvailabilityCard";
import { formatDay, isAwayNow } from "@/lib/availability";
import { ReviewReply } from "@/components/ReviewReply";
import { Stars } from "@/components/Stars";
import { AskReview } from "@/components/AskReview";
import { listMasterReviews } from "@/lib/reviews-db";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: LangParams): Promise<Metadata> {
  const lang = await langOf(params);
  return { title: getDict(lang).cabinet.title, robots: { index: false } };
}

type Props = LangParams & { searchParams: Promise<{ expired?: string; linked?: string; tab?: string; orgq?: string; org?: string; orgmsg?: string; edit?: string; new?: string; saved?: string; tpl?: string; ok?: string; err?: string }> };

export default async function CabinetPage({ params, searchParams }: Props) {
  const lang = await langOf(params);
  const t = getDict(lang).cabinet;
  const sp = await searchParams;
  const id = await currentSpecialistId();
  const m = id ? await adminGetMaster(id).catch(() => null) : null;

  if (!m) {
    const bot = await botUsername();
    return (
      <div className="mx-auto max-w-md px-4 py-10 sm:py-16">
        <div className="rounded-3xl border border-line bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.05)] sm:p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
            </svg>
          </div>
          <h1 className="mt-4 text-center text-[24px] font-bold">{t.title}</h1>
          <p className="mt-2 text-center text-[15px] leading-relaxed text-muted">{t.loginText}</p>
          {sp.expired && <p className="mt-4 rounded-xl bg-[#fdf6e6] p-3 text-[14px] text-[#5a4a22]">{t.expired}</p>}
          <CabinetLogin lang={lang} />
          <p className="mt-5 flex items-center gap-3 text-[13px] text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">{OR[lang]}</p>
          {bot && (
            <a
              href={`https://t.me/${bot}?start=login`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn mt-4 w-full gap-2.5 rounded-2xl bg-[#229ED9] py-3.5 text-[16px] text-white hover:bg-[#1c89bd]"
            >
              <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden>
                <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
              </svg>
              {t.loginBtn}
            </a>
          )}
          <p className="mt-6 text-center text-[14px] font-semibold">{CAB_AUTH[lang].other}</p>
          <div className="mt-3">
            <LoginBox lang={lang} intent="spec" google={providerEnabled("google")} facebook={providerEnabled("facebook")} tgBotId={telegramBotId()} />
          </div>
          <div className="mt-6 flex gap-2.5 rounded-2xl bg-cream p-4 text-[13px] leading-relaxed text-muted">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" className="mt-0.5 shrink-0 text-brand" aria-hidden>
              <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
            <span>{t.loginSafe}</span>
          </div>
        </div>
        <p className="mt-6 text-center text-[14px] text-muted">
          {t.noProfile}{" "}
          <Link href={href(lang, "/join")} className="font-semibold text-brand underline">
            {t.noProfileLink}
          </Link>
        </p>
      </div>
    );
  }

  // Зашёл в кабинет — значит, на связи
  await touchActive([m]);
  const { steps, percent } = profileSteps(m);
  const rv = getDict(lang).reviews;
  const reviews = await listMasterReviews(m.id).catch(() => []);
  const refStatus = await offerStatus(m.id).catch(() => null);
  const refCodes = refStatus ? await recentCodes(m.id).catch(() => []) : [];
  const bonusOn = !!(refStatus && ((refStatus.offer.active && refStatus.offer.friend) || (refStatus.offer.repost_active && refStatus.offer.repost)));
  const nobodyYet = !bonusOn && (await mastersWithBonus().catch(() => new Map())).size === 0;
  const bt = BONUS[lang];
  const { takenLast30 } = await import("@/lib/db");
  const taken30 = (await takenLast30().catch(() => new Map<string, number>())).get(m.id) ?? 0;
  // Чек-лист «Как подняться выше»: те же признаки, что и в порядке каталога (lib/db.ts → rankScore)
  const rankList: { k: keyof typeof bt.rank; done: boolean; fix: string }[] = [
    { k: "photo", done: !!m.photo_url, fix: `/${lang}/cabinet?tab=profile` },
    { k: "full", done: percent >= 80, fix: `/${lang}/cabinet?tab=profile` },
    { k: "reviews", done: reviews.length > 0, fix: `/${lang}/cabinet?tab=reviews` },
    { k: "taken", done: taken30 > 0, fix: `/${lang}/cabinet?tab=orders` },
    { k: "bonus", done: bonusOn, fix: `/${lang}/cabinet?tab=promo#bonus` },
    { k: "short", done: !!m.short, fix: `/${lang}/cabinet?tab=promo` },
    { k: "active", done: true, fix: "" },
  ];
  const zero = { views: 0, contacts: 0, taken: 0 };
  const [week, month, byDay] = await Promise.all([
    masterStats(m.id, 7).catch(() => zero),
    masterStats(m.id, 30).catch(() => zero),
    viewsByDay(m.id, 30).catch(() => []),
  ]);
  const rating = reviews.length ? { value: reviews.reduce((a, r) => a + r.rating, 0) / reviews.length, count: reviews.length } : null;
  const bot = await botUsername();
  const docList = Array.isArray(m.documents) ? m.documents : [];
  const docUrls = await signedUrls(docList.map((x) => x.path)).catch(() => ({}) as Record<string, string>);
  const myDocs = docList.map((x) => ({ id: x.id, title: x.title, kind: x.kind, type: x.type, public: x.public, status: x.status, url: docUrls[x.path] ?? null }));
  const verifyLink = m.phone_verified_at ? null : await botLink(`m_${m.tg_link_token}`);
  const deleted = m.archived_reason === "deleted";
  const statusColor =
    m.status === "published" ? "bg-brand-soft text-brand-dark" : m.status === "pending" ? "bg-[#fdf6e6] text-[#5a4a22]" : "bg-[#fdecea] text-danger";

  const realtor = isRealtor(m);
  const liveObjects = realtor ? (await listingsOf(m.id).catch(() => [])).filter((l) => l.status === "published").length : 0;
  // «Объявления» — только у риелторов; остальным показываем, как стать риелтором
  if (sp.tab === "realty" && !realtor) redirect(`/${lang}/realty/agents`);
  // кабинет открыт внутри Telegram (кнопка меню бота) — показываем кнопку «В сторис»
  const inTelegram = (await cookies()).get("nm_in_tg")?.value === "1";
  const tab = (["home", "orders", "profile", "reviews", "promo", "events", "articles", ...(realtor ? (["realty"] as const) : [])] as const).find((x) => x === sp.tab) ?? "home";
  // другие анкеты этого же человека — предложим объединить (студия + выезд и т. п.)
  const twinRows = tab === "home" && !m.archived_at ? await import("@/lib/merge-masters").then((x) => x.ownTwins(m)).catch(() => []) : [];
  const WM: Record<string, Record<string, string>> = { ru: { at_client: "выезд к клиенту", at_place: "у себя", both: "у себя и выезд", online: "онлайн" }, en: { at_client: "home visits", at_place: "at my place", both: "at my place + visits", online: "online" }, ka: { at_client: "გამოძახებით", at_place: "ადგილზე", both: "ადგილზე და გამოძახებით", online: "ონლაინ" } };
  const reviewCount = async (mid: string) => (await import("@/lib/reviews-db").then((x) => x.listMasterReviews(mid)).catch(() => [])).length;
  const asCard = async (x: typeof m) => ({ id: x.id, name: x.name, what: `${categoryLabel(x.category, lang)}, ${WM[lang]?.[x.work_mode] ?? ""}`, where: x.place_address ?? "", reviews: await reviewCount(x.id) });
  const twinCards = twinRows.length ? await Promise.all(twinRows.map(asCard)) : [];
  const meCard = twinRows.length ? await asCard(m) : null;
  const myEvents = tab === "events" ? await eventsOfMaster(m.id).catch(() => []) : [];
  const tabHref = (k: string) => `/${lang}/cabinet${k === "home" ? "" : `?tab=${k}`}`;
  const TABS: readonly (readonly [string, string])[] = realtor ? [CAB_TABS[lang][0], CAB_TABS[lang][1], ["realty", REALTY_TAB[lang]], ...CAB_TABS[lang].slice(2)] : CAB_TABS[lang];

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
      <SpecMark />
      <div className="flex items-center gap-3">
        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-cream">
          {m.photo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={m.photo_url.split("#")[0]} alt="" className="h-full w-full object-cover" style={posStyle(m.photo_url)} />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[20px] font-bold text-brand">{m.name.slice(0, 1)}</div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[22px] font-bold leading-tight sm:text-[26px]">{m.name}</h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[14px] text-muted">
            {categoryLabel(m.category, lang)}
            <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${deleted ? "bg-[#fdecea] text-danger" : statusColor}`}>{deleted ? DEL_T[lang].title : t.statuses[m.status]}</span>
          </p>
        </div>
        <a href={`/api/cabinet/logout?lang=${lang}`} className="btn-ghost h-9 shrink-0 px-3 text-[13px]">
          {t.logout}
        </a>
      </div>

      {deleted ? (
        <div className="mt-6 rounded-2xl border border-danger/40 bg-[#fdecea] p-5">
          <p className="text-[16px] font-semibold">🗑 {DEL_T[lang].title}</p>
          <p className="mt-1 text-[14px] leading-relaxed">{DEL_T[lang].text(formatDay(deleteUntil(m)!.toISOString().slice(0, 10), lang))}</p>
          <UnarchiveButton lang={lang} label={DEL_T[lang].btn} />
        </div>
      ) : (
      <>
      {/* Разделы кабинета */}
      <nav className="no-scrollbar sticky top-0 z-30 -mx-4 mt-5 flex gap-1.5 overflow-x-auto bg-white/95 px-4 py-2 backdrop-blur md:top-16">
        {TABS.map(([k, label]) => (
          <Link
            key={k}
            href={tabHref(k)}
            scroll={false}
            className={`shrink-0 rounded-full px-4 py-2 text-[14px] font-semibold transition ${tab === k ? "bg-brand text-white" : "bg-cream text-ink hover:bg-brand-soft"}`}
          >
            {label}
          </Link>
        ))}
      </nav>

      {tab === "home" && (
        <div className="mt-4 space-y-4">
          {meCard && twinCards.length > 0 && <CabinetMerge lang={lang} me={meCard} twins={twinCards} />}
          {realtor && !m.archived_at && (
            <div className="flex flex-col gap-3 rounded-2xl border-2 border-[#f0d58a] bg-[#fffaf0] p-5 sm:flex-row sm:items-center">
              <div className="grow">
                <p className="text-[17px] font-bold">{REALTY_HOME[lang].title}</p>
                <p className="text-[14px] text-[#5a4410]">{REALTY_HOME[lang].count(liveObjects)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href={`/${lang}/cabinet?tab=realty&new=1`} className="btn h-11 rounded-full bg-accent px-5 text-[15px] font-semibold text-ink hover:bg-[#cf9620]">
                  {REALTY_HOME[lang].add}
                </Link>
                <Link href={`/${lang}/cabinet?tab=realty`} className="btn-ghost h-11 px-4 text-[14px]">
                  {REALTY_HOME[lang].all}
                </Link>
                {lang === "ru" && (
                  <Link href="/ru/realty/dev" className="btn-ghost h-11 px-4 text-[14px]">
                    {REALTY_HOME[lang].dev}
                  </Link>
                )}
              </div>
            </div>
          )}
          {m.archived_at && m.archived_reason !== "deleted" && (
            <div className="rounded-2xl border border-danger/40 bg-[#fdecea] p-5">
              <p className="text-[16px] font-semibold">📦 {t.archivedTitle}</p>
              <p className="mt-1 text-[14px] leading-relaxed">{m.archived_reason === "missed" ? t.archivedMissed : t.archivedInactive}</p>
              <UnarchiveButton lang={lang} label={t.unarchiveBtn} />
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-line p-5">
              <p className="text-[13px] text-muted">{t.status}</p>
              <span className={`mt-2 inline-block rounded-full px-3 py-1 text-[14px] font-semibold ${statusColor}`}>{t.statuses[m.status]}</span>
              {m.status === "published" && (
                <a href={`/${lang}/master/${m.slug}`} target="_blank" className="mt-3 block text-[14px] font-semibold text-brand hover:underline">
                  {t.viewPublic}
                </a>
              )}
            </div>
            <div className="rounded-2xl border border-line p-5">
              <p className="text-[15px] font-semibold">{t.readiness(percent)}</p>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-cream">
                <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${percent}%` }} />
              </div>
              {percent < 100 && (
                <>
                  <p className="mt-4 text-[13px] font-semibold text-muted">{t.stepsTitle}</p>
                  <ul className="mt-2 space-y-1.5 text-[14px]">
                    {steps.filter((s) => !s.done).map((s) => (
                      <li key={s.id} className="flex items-center gap-2">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line text-[11px]" />
                        <Link href={tabHref("profile")} className="hover:text-brand hover:underline">{t.steps[s.id]}</Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {verifyLink && (
                <a href={verifyLink} target="_blank" rel="noopener noreferrer" className="btn mt-4 h-10 w-full bg-[#229ED9] text-[14px] text-white hover:bg-[#1c89bd]">
                  {t.verifyBtn}
                </a>
              )}
            </div>
          </div>
          {m.status === "published" && (
            <div className="rounded-2xl border-2 border-[#f0d58a] bg-[#fffaf0] p-5">
              <p className="text-[17px] font-bold">{bt.homeTitle}</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="max-w-md text-[14px] leading-snug">{bonusOn ? bt.homeBonusOn : `🎁 ${bt.homeBonusOff}`}</p>
                <Link href={`/${lang}/cabinet?tab=promo#bonus`} className={`btn h-10 shrink-0 rounded-full px-4 text-[14px] font-semibold ${bonusOn ? "btn-ghost" : "bg-accent text-ink hover:bg-[#cf9620]"}`}>
                  {bonusOn ? bt.homeBonusEdit : bt.homeBonusBtn}
                </Link>
              </div>
              <div className="mt-3 border-t border-[#f0d58a] pt-3">
                <p className="text-[15px] font-bold">{bt.rankTitle}</p>
                <p className="mt-0.5 text-[13px] text-muted">{bt.rankLead}</p>
                <ul className="mt-2 space-y-1.5 text-[14px]">
                  {rankList.map((r) => (
                    <li key={r.k} className="flex items-center gap-2">
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${r.done ? "bg-brand text-white" : "border border-line bg-white"}`}>{r.done ? "✓" : ""}</span>
                      <span className={r.done ? "text-muted" : ""}>{bt.rank[r.k]}</span>
                      {!r.done && r.fix && (
                        <Link href={r.fix} className="ml-auto shrink-0 text-[13px] font-semibold text-brand underline">
                          {bt.rankFix}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
          <div id="pause" className="scroll-mt-32">
            <AvailabilityCard lang={lang} away={isAwayNow(m)} untilLabel={m.away_until ? formatDay(m.away_until, lang) : null} />
          </div>
          {m.status === "published" && !isAwayNow(m) && <SlotsEditor lang={lang} initial={cleanSlots(m.slots)} />}
          <StatsCard lang={lang} week={week} month={month} byDay={byDay} />
          <div className="rounded-2xl border border-line p-5">
            <p className="text-[15px] font-semibold">🔑 {CAB_AUTH[lang].title}</p>
            {sp.linked && <p className="mt-2 rounded-xl bg-brand-soft p-3 text-[14px] text-brand-dark">{CAB_AUTH[lang].linked}</p>}
            {m.tg_chat_id && !isAccountChat(m.tg_chat_id) && <p className="mt-2 text-[14px] text-muted">{CAB_AUTH[lang].tg}</p>}
            {m.account_id && m.email ? (
              <p className="mt-2 text-[14px] text-muted">{CAB_AUTH[lang].has(m.email)}</p>
            ) : (
              <>
                <p className="mt-2 text-[14px] text-muted">{CAB_AUTH[lang].add}</p>
                <Link href={href(lang, "/login?as=link")} className="btn-ghost mt-3 h-10 px-4 text-[14px]">
                  {CAB_AUTH[lang].addBtn}
                </Link>
              </>
            )}
          </div>
        </div>
      )}

      {tab === "orders" && (
        <div className="mt-4">
          <NotifyToggle lang={lang} initial={!!m.notify_requests} hasBot={!!m.tg_chat_id} />
          {m.status === "published" ? <CabinetOrders m={m} lang={lang} /> : <p className="mt-4 text-[14px] text-muted">{t.statuses[m.status]}</p>}
        </div>
      )}

      {tab === "realty" && (
        <div className="mt-4">
          <CabinetRealty m={m} lang={lang} editId={sp.edit} isNew={!!sp.new} saved={!!sp.saved} tplId={sp.tpl} />
        </div>
      )}

      {tab === "profile" && (
        <div className="mt-4">
          <CabinetForm
            lang={lang}
            phone={formatPhone(m.phone)}
            initial={{
              name: m.name,
              services: m.services,
              about: m.about,
              credentials: m.credentials,
              experience_years: m.experience_years,
              price_from: m.price_from,
              price_unit: m.price_unit,
              price_currency: m.price_currency,
              price_list: m.price_list ?? [],
              languages: m.languages,
              telegram: m.telegram,
              whatsapp: m.whatsapp,
              notify_requests: m.notify_requests,
              photo_url: m.photo_url,
              category: m.category,
              city: m.city ?? "batumi",
              links: m.links ?? {},
              extra_categories: m.extra_categories ?? [],
              // уточнения: выбранные специалистом или (если не выбирал) угаданные по тексту — их он и видит сейчас в каталоге
              subcats: [m.category, ...(m.extra_categories ?? [])].flatMap((c) => subcatsOf(m, c).map((id) => `${c}:${id}`)),
              where: {
                work_mode: m.work_mode ?? "at_client",
                service_area: m.service_area ?? "",
                work_hours: m.work_hours ?? "",
                place_address: m.place_address ?? "",
                place_lat: m.place_lat ?? null,
                place_lng: m.place_lng ?? null,
                extra_places: cleanExtraPlaces((m as { extra_places?: unknown }).extra_places),
              },
            }}
          />
          <div className="mt-8">
            <PortfolioEditor lang={lang} initial={Array.isArray(m.portfolio) ? m.portfolio : []} max={portfolioLimit(m)} sections={portfolioSections(m, lang)} />
          </div>
          <div className="mt-8">
            <DocumentsEditor lang={lang} initial={myDocs} />
          </div>
          <CabinetOrgs masterId={m.id} lang={lang} q={sp.orgq} org={sp.org} msg={sp.orgmsg} />
          {!deleted && <DeleteProfile lang={lang} name={m.name} />}
        </div>
      )}

      {tab === "reviews" && (
        <section className="mt-4 rounded-2xl border border-line p-5">
          <h2 className="text-[18px] font-bold">{rv.cabinetTitle}</h2>
          {bot && m.status === "published" && <AskReview lang={lang} reviewUrl={`https://t.me/${bot}?start=rv_${m.id}`} />}
          {reviews.length === 0 ? (
            <p className="mt-2 text-[14px] leading-relaxed text-muted">{rv.cabinetNone}</p>
          ) : (
            <ul className="mt-4 space-y-5">
              {reviews.map((r) => (
                <li key={r.id} className="border-t border-line pt-4 first:border-0 first:pt-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <b>{r.author_name}</b>
                    <Stars value={r.rating} size={14} />
                  </div>
                  <p className="mt-1 whitespace-pre-line text-[15px] text-[#3a3935]">{r.text}</p>
                  {r.photos.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {r.photos.map((p) => (
                        <a key={p} href={p} target="_blank" rel="noopener noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={p} alt="" className="h-16 w-16 rounded-lg object-cover" />
                        </a>
                      ))}
                    </div>
                  )}
                  <ReviewReply lang={lang} reviewId={r.id} initial={r.reply} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {tab === "events" && (
        <div className="mt-4 space-y-4">
          <div className="rounded-2xl border border-line bg-cream p-5">
            <p className="text-[17px] font-bold">🎟 Ваши мероприятия в афише</p>
            <p className="mt-1 text-[14px] leading-relaxed text-muted">
              Проводите игры, концерты, мастер-классы, выставки, тренировки, встречи? Добавьте анонс — он появится в{" "}
              <Link href={`/${lang}/afisha`} className="text-brand underline">
                афише города
              </Link>{" "}
              и в вашей анкете. Люди увидят, кто организатор, и перейдут к вам. После даты анонс сам уйдёт в архив. Бесплатно.
            </p>
          </div>
          <MyEvents events={myEvents} lang={lang} />
          <EventAddForm lang={lang} asMaster />
        </div>
      )}
      {tab === "articles" && <CabinetArticles m={m} lang={lang} edit={sp.edit} ok={sp.ok} err={sp.err} />}
      {tab === "promo" && (
        <div className="mt-4 space-y-4">
          {inTelegram && m.status === "published" && (
            <>
              <Script src="https://telegram.org/js/telegram-web-app.js" strategy="afterInteractive" />
              <TgStoryButton
                media={`${SITE_URL}/api/card/${m.slug}?lang=${lang}&qr=1`}
                text={`${m.name} — ${categoryLabel(m.category, lang)}. ${m.short ? `nomerok.ge/${m.short}` : `nomerok.ge/${lang}/master/${m.slug}`}`}
                label={STORY_T[lang]}
              />
            </>
          )}
          {m.status === "published" && <InviteColleague lang={lang} />}
          <ReferralEditor
            lang={lang}
            initial={refStatus?.offer ?? null}
            nobodyYet={nobodyYet}
            issued={refStatus?.issued ?? 0}
            codes={refCodes.map((c) => ({ code: c.code, name: c.name, created_at: c.created_at, used_at: c.used_at, reward_at: c.reward_at ?? null, notify: !!c.chat_id }))}
            suggestion={transliterate(m.name.split(/\s+/)[0] ?? "").toUpperCase().replace(/[^A-Z0-9]+/g, "").slice(0, 12) || "NOMEROK"}
          />
          <ProfileCards
            lang={lang}
            name={m.name}
            role={subcatLine(m, lang) ?? categoryLabel(m.category, lang)}
            photo={m.photo_url}
            verified={!!m.phone_verified_at}
            rating={rating}
            price={m.price_from != null ? priceText(m, lang) : null}
            services={m.services.split(/\n/).map((x) => x.trim().replace(/^[-•·*]\s*/, "")).filter(Boolean)}
            linkText={m.short ? `nomerok.ge/${m.short}` : `nomerok.ge/${lang}/master/${m.slug}`}
            url={m.short ? `${SITE_URL}/${m.short}` : `${SITE_URL}/${lang}/master/${m.slug}`}
            serverCard={m.status === "published" ? `/api/card/${m.slug}?v=${Date.parse(m.updated_at ?? m.created_at) || 0}` : null}
          />
          <ShortLinkCard lang={lang} initial={m.short ?? null} suggestion={transliterate(m.name.split(/\s+/)[0] ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 20)} />
          <QrCards
            lang={lang}
            name={m.name}
            category={categoryLabel(m.category, lang)}
            photo={m.photo_url}
            verified={!!m.phone_verified_at}
            rating={rating}
            profileUrl={`${SITE_URL}/${lang}/master/${m.slug}`}
            reviewUrl={bot ? `https://t.me/${bot}?start=rv_${m.id}` : null}
          />
        </div>
      )}
      </>
      )}
    </div>
  );
}

const STORY_T = { ru: "Выложить карточку в сторис Telegram", en: "Post your card to Telegram stories", ka: "ბარათის გაზიარება Telegram-ის სთორიში" } as const;
