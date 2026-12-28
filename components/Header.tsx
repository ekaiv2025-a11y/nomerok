"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Heart, Menu, MessageCircle, Plus, UserRound, X } from "lucide-react";
import { Logo } from "./Logo";
import { SOCIAL } from "@/lib/social-text";
import { PH } from "@/lib/phones";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { useSavedCity } from "./use-city";
import { useUnread } from "./use-unread";
import { getDict, href, type Locale } from "@/lib/i18n";

const T = {
  ru: { services: "Услуги", board: "Объявления", journal: "Журнал", post: "Разместить объявление", messages: "Сообщения", profile: "Профиль", forSpec: "Специалистам", cab: "Мой кабинет", cabShort: "Кабинет", more: "Город", own: "Моё", spec: "Специалистам", help: "Помощь" },
  en: { services: "Services", board: "Classifieds", journal: "Journal", post: "Post an ad", messages: "Messages", profile: "Profile", forSpec: "For specialists", cab: "My dashboard", cabShort: "Dashboard", more: "City", own: "My area", spec: "For specialists", help: "Help" },
  ka: { services: "მომსახურება", board: "განცხადებები", journal: "ჟურნალი", post: "განცხადების განთავსება", messages: "შეტყობინებები", profile: "პროფილი", forSpec: "სპეციალისტებს", cab: "ჩემი კაბინეტი", cabShort: "კაბინეტი", more: "ქალაქი", own: "ჩემი", spec: "სპეციალისტებს", help: "დახმარება" },
} as const;

/**
 * Шапка. Слева — разделы каталога, справа — своё: избранное, сообщения, профиль и одна главная кнопка «Разместить объявление».
 * Заявки здесь нет: её предлагаем после поиска, когда подходящего не нашлось. На телефоне своё — в нижней панели (BottomNav).
 */
export function Header({ lang }: { lang: Locale }) {
  const d = getDict(lang);
  const t = T[lang];
  const [open, setOpen] = useState(false);
  const unread = useUnread();
  // разделы открываем сразу в городе посетителя (услуги без города в адресе — это Батуми, объявления — вся Грузия)
  const city = useSavedCity();
  const sec = (to: string) => href(lang, to) + (city && city !== (to === "/board" ? "all" : "batumi") && !(to === "/realty" && city === "all") ? `?city=${city}` : "");
  // Специалист уже входил — вместо «Специалистам» ведём сразу в кабинет
  const [isSpec, setIsSpec] = useState(false);
  useEffect(() => {
    try {
      setIsSpec(/(?:^|; )nm_is_spec=1/.test(document.cookie));
    } catch {}
  }, []);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const say = (ru: string, en: string, ka: string) => (lang === "ru" ? ru : lang === "en" ? en : ka);
  const groups: { h: string | null; links: [string, string][] }[] = [
    { h: null, links: [["/services", t.services], ["/board", t.board], ["/realty", say("Недвижимость", "Property", "უძრავი ქონება")], ["/board/new", t.post]] },
    { h: t.own, links: [["/board/my", say("Мои объявления", "My ads", "ჩემი განცხადებები")], ["/my", say("Мои заявки", "My requests", "ჩემი განაცხადები")], ["/board/messages", t.messages], ["/favorites", SOCIAL[lang].fav]] },
    { h: t.spec, links: [...(isSpec ? [] : ([["/join", d.footer.placeProfile]] as [string, string][])), ["/cabinet", isSpec ? t.cab : d.nav.cabinet], ["/orders", say("Заявки клиентов", "Client requests", "კლიენტების განაცხადები")]] },
    { h: t.more, links: [["/afisha", say("Афиша", "Events", "აფიშა")], ["/places", say("Полезные места", "Useful places", "სასარგებლო ადგილები")], ["/phones", PH[lang].nav], ...(lang === "ru" ? ([["/guide", "Журнал"]] as [string, string][]) : []), ["/napominaniya", say("Напоминания по дому", "Home reminders", "შეხსენებები სახლისთვის")], ["/bot-v-chat", say("Бот для чата дома", "Bot for your building chat", "ბოტი სახლის ჩატისთვის")]] },
    { h: t.help, links: [["/how", d.nav.how], ["/contacts", d.footer.contacts]] },
  ];
  const text = "hidden h-10 items-center whitespace-nowrap px-2.5 text-[14.5px] hover:text-brand lg:px-3";
  const icon = (to: string, label: string, Icon: typeof Heart, badge = 0) => (
    <Link href={href(lang, to)} aria-label={label} title={label} className="relative hidden h-10 w-10 items-center justify-center rounded-full text-[#4a4842] hover:bg-cream hover:text-ink md:inline-flex">
      <Icon className="h-[22px] w-[22px]" strokeWidth={1.75} aria-hidden />
      {badge > 0 && <span className="absolute left-[22px] top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#e0475b] px-1 text-[11px] font-bold text-white">{badge > 99 ? "99+" : badge}</span>}
    </Link>
  );

  return (
    <>
      <header
        // На телефоне шапка — обычная часть страницы: уезжает вместе с ней и не прыгает при прокрутке.
        // На компьютере — закреплена сверху.
        className="relative z-40 border-b border-line bg-white md:sticky md:top-0"
      >
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:h-16 sm:px-6">
          <div className="flex min-w-0 items-center lg:gap-3">
            <Logo lang={lang} />
            <nav className="flex items-center" aria-label={t.services}>
              <Link href={sec("/services")} className={`${text} font-semibold md:inline-flex`}>
                {t.services}
              </Link>
              <Link href={sec("/board")} className={`${text} font-semibold md:inline-flex`}>
                {t.board}
              </Link>
              {lang === "ru" && (
                <Link href="/ru/guide" className={`${text} text-muted xl:inline-flex`}>
                  {t.journal}
                </Link>
              )}
            </nav>
          </div>
          <div className="flex items-center gap-1 sm:gap-1.5">
            <Link
              href={href(lang, isSpec ? "/cabinet" : "/join")}
              className={`inline-flex h-10 items-center whitespace-nowrap rounded-full px-3 text-[13.5px] font-medium sm:text-[14.5px] ${isSpec ? "bg-accent font-semibold text-ink hover:bg-[#cf9620]" : "text-muted hover:text-ink md:hidden lg:inline-flex"}`}
            >
              <span className="hidden sm:inline">{isSpec ? t.cab : t.forSpec}</span>
              <span className="sm:hidden">{isSpec ? t.cabShort : t.forSpec}</span>
            </Link>
            {icon("/favorites", SOCIAL[lang].fav, Heart)}
            {icon("/board/messages", t.messages, MessageCircle, unread)}
            {icon("/board/my", t.profile, UserRound)}
            <LanguageSwitcher lang={lang} label={d.nav.language} compact />
            <Link href={href(lang, "/board/new")} className="btn-primary ml-1 hidden h-10 whitespace-nowrap px-4 text-[14px] md:inline-flex">
              <Plus className="h-4 w-4 lg:hidden" aria-hidden />
              <span className={lang === "ka" ? "hidden xl:inline" : "hidden lg:inline"}>{t.post}</span>
              <span className={lang === "ka" ? "xl:hidden" : "lg:hidden"}>{say("Разместить", "Post", "განთავსება")}</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                // меню открывается под шапкой — поднимаем страницу к началу
                if (!open) window.scrollTo({ top: 0 });
                setOpen((v) => !v);
              }}
              className="flex h-11 w-10 items-center justify-center rounded-full hover:bg-cream md:hidden"
              aria-label={open ? d.nav.close : d.nav.menu}
              aria-expanded={open}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 top-14 z-50 bg-black/30 md:hidden" onClick={() => setOpen(false)}>
          <nav className="max-h-full overflow-y-auto overscroll-contain bg-white px-4 pb-10 pt-1 shadow-lg" onClick={(e) => e.stopPropagation()}>
            {groups.map((g) => (
              <div key={g.h ?? "main"} className="border-b border-line py-2 last:border-0">
                {g.h && <p className="pb-0.5 pt-2 text-[13px] text-muted">{g.h}</p>}
                {g.links.map(([to, label]) => (
                  <Link key={to} href={["/services", "/board", "/realty"].includes(to) ? sec(to) : href(lang, to)} onClick={() => setOpen(false)} className={`flex min-h-11 items-center py-1.5 ${g.h ? "text-[16px]" : "text-[18px] font-bold"} ${pathname === href(lang, to) ? "text-brand" : ""}`}>
                    {label}
                  </Link>
                ))}
              </div>
            ))}
          </nav>
        </div>
      )}
    </>
  );
}
