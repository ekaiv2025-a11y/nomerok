"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Heart, LayoutGrid, Menu, MessageCircle, Plus, UserRound, X } from "lucide-react";
import { useCity } from "./CityPick";
import { HeaderSearch } from "./HeaderSearch";
import { Logo } from "./Logo";
import { SOCIAL } from "@/lib/social-text";
import { PH } from "@/lib/phones";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { useSavedCity } from "./use-city";
import { useSigned, useUnread } from "./use-unread";
import { getDict, href, type Locale } from "@/lib/i18n";

// Дерево категорий с рисунками грузится, только когда его открыли
const CategoryMenu = dynamic(() => import("./CategoryMenu").then((m) => m.CategoryMenu), { ssr: false });
/** Открыть «Все категории» из любого места страницы (плитка «Все» на телефоне). */
export const OPEN_CATS = "nm:cats";

const T = {
  ru: { services: "Услуги", board: "Объявления", journal: "Журнал", post: "Разместить объявление", messages: "Сообщения", profile: "Профиль", forSpec: "Специалистам", login: "Вход и регистрация", cats: "Все категории", cab: "Мой кабинет", more: "Город", own: "Моё", spec: "Специалистам", help: "Помощь" },
  en: { services: "Services", board: "Classifieds", journal: "Journal", post: "Post an ad", messages: "Messages", profile: "Profile", forSpec: "For specialists", login: "Sign in", cats: "All categories", cab: "My dashboard", more: "City", own: "My area", spec: "For specialists", help: "Help" },
  ka: { services: "მომსახურება", board: "განცხადებები", journal: "ჟურნალი", post: "განცხადების განთავსება", messages: "შეტყობინებები", profile: "პროფილი", forSpec: "სპეციალისტებს", login: "შესვლა", cats: "ყველა კატეგორია", cab: "ჩემი კაბინეტი", more: "ქალაქი", own: "ჩემი", spec: "სპეციალისტებს", help: "დახმარება" },
} as const;

/**
 * Шапка: поиск по всему сайту всегда под рукой, город — внутри строки, рядом кнопка категорий.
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
  const [cats, setCats] = useState(false);
  const signed = useSigned();
  useEffect(() => (setOpen(false), setCats(false)), [pathname]);
  useEffect(() => {
    const on = () => setCats(true);
    window.addEventListener(OPEN_CATS, on);
    return () => window.removeEventListener(OPEN_CATS, on);
  }, []);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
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
  const cityQ = useCity() ?? "all";
  const top = "inline-flex h-10 items-center whitespace-nowrap text-[14px] text-muted hover:text-ink";
  const icon = (to: string, label: string, Icon: typeof Heart, badge = 0) => (
    <Link href={href(lang, to)} aria-label={label} title={label} className="relative hidden h-11 w-11 items-center justify-center rounded-full text-[#4a4842] hover:bg-cream hover:text-ink md:inline-flex">
      <Icon className="h-6 w-6" strokeWidth={1.75} aria-hidden />
      {badge > 0 && <span className="absolute left-[24px] top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#e0475b] px-1 text-[11px] font-bold text-white">{badge > 99 ? "99+" : badge}</span>}
    </Link>
  );

  return (
    <>
      {/* Компьютер: верхняя строка со ссылками уезжает при прокрутке, строка с поиском остаётся сверху */}
      <header className="relative z-40 bg-white md:sticky md:-top-10 md:shadow-[0_1px_0_var(--color-line)]">
        <div className="mx-auto hidden h-10 max-w-6xl items-center gap-4 px-6 pt-1 lg:gap-5 md:flex">
          <Link href={href(lang, isSpec ? "/cabinet" : "/join")} className={isSpec ? "inline-flex h-7 items-center whitespace-nowrap rounded-full bg-accent px-3 text-[13.5px] font-semibold text-ink hover:bg-[#cf9620]" : top}>
            {isSpec ? t.cab : t.forSpec}
          </Link>
          <Link href={href(lang, "/how")} className={top}>
            {t.help}
          </Link>
          {lang === "ru" && (
            <Link href="/ru/guide" className={`${top} max-lg:hidden`}>
              {t.journal}
            </Link>
          )}
          <Link href={href(lang, "/afisha")} className={`${top} max-lg:hidden`}>
            {say("Афиша", "Events", "აფიშა")}
          </Link>
          <Link href={href(lang, "/places")} className={`${top} max-lg:hidden`}>
            {say("Полезные места", "Useful places", "სასარგებლო ადგილები")}
          </Link>
          <span className="flex-1" />
          <LanguageSwitcher lang={lang} label={d.nav.language} compact mini />
          <Link href={href(lang, "/board/my")} className={`${top} gap-1.5 text-ink hover:text-brand`}>
            <UserRound className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden /> {signed ? t.profile : t.login}
          </Link>
          <Link href={href(lang, "/board/new")} className={`${top} gap-1 font-medium text-ink hover:text-brand`}>
            <Plus className="h-[18px] w-[18px]" aria-hidden /> {t.post}
          </Link>
        </div>
        <div className="mx-auto flex h-[60px] max-w-6xl items-center gap-2 px-3 sm:px-6 md:h-16 md:gap-2.5">
          <Logo lang={lang} />
          <button type="button" onClick={() => setCats((v) => !v)} aria-expanded={cats} aria-haspopup="dialog" aria-label={t.cats} title={t.cats} className="ml-1 hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand text-white hover:bg-brand-dark md:inline-flex lg:ml-4">
            {cats ? <X className="h-6 w-6" aria-hidden /> : <LayoutGrid className="h-6 w-6" strokeWidth={1.9} aria-hidden />}
          </button>
          <HeaderSearch lang={lang} onEmpty={() => setCats(true)} />
          {icon("/favorites", SOCIAL[lang].fav, Heart)}
          {icon("/board/messages", t.messages, MessageCircle, unread)}
          <button
            type="button"
            onClick={() => {
              // меню открывается под шапкой — поднимаем страницу к началу
              if (!open) window.scrollTo({ top: 0 });
              setOpen((v) => !v);
            }}
            className="-mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-cream md:hidden"
            aria-label={open ? d.nav.close : d.nav.menu}
            aria-expanded={open}
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
        {cats && <CategoryMenu lang={lang} city={cityQ} onClose={() => setCats(false)} />}
      </header>

      {open && (
        <div className="fixed inset-0 top-[60px] z-50 bg-black/30 md:hidden" onClick={() => setOpen(false)}>
          <nav className="max-h-full overflow-y-auto overscroll-contain bg-white px-4 pb-10 pt-1 shadow-lg" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-line py-2.5">
              <span className="text-[15px] text-muted">{d.nav.language}</span>
              <LanguageSwitcher lang={lang} label={d.nav.language} compact />
            </div>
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
