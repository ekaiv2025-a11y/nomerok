import { BOARD_OPEN } from "@/lib/board-open";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { Logo } from "./Logo";
import { MY } from "@/lib/my-text";
import { PH } from "@/lib/phones";
import { getDict, href, type Locale } from "@/lib/i18n";
import { SITE_NAME, TG_CHANNEL } from "@/lib/site";
import { CATEGORIES, categoryPlural } from "@/lib/categories";
import { seoCategoryIds } from "@/lib/seo-categories";

const IN_CITY = { ru: "в Батуми", en: "in Batumi", ka: "ბათუმში" } as const;

import { LEGAL_NAV } from "./LegalDoc";

const X = {
  ru: { main: "Найти и продать", spec: "Специалисты", board: "Объявления", ad: "Разместить объявление", city: "Город", events: "Афиша", places: "Полезные места", tg: "Канал в Telegram", cats: "Все направления специалистов" },
  en: { main: "Find and sell", spec: "Specialists", board: "Classifieds", ad: "Post an ad", city: "City", events: "Events", places: "Useful places", tg: "Telegram channel", cats: "All specialist categories" },
  ka: { main: "იპოვე და გაყიდე", spec: "სპეციალისტები", board: "განცხადებები", ad: "განცხადების განთავსება", city: "ქალაქი", events: "აფიშა", places: "სასარგებლო ადგილები", tg: "Telegram-არხი", cats: "სპეციალისტების ყველა მიმართულება" },
} as const;

export function Footer({ lang }: { lang: Locale }) {
  const t = getDict(lang).footer;
  const x = X[lang];
  const L = ({ to, children }: { to: string; children: React.ReactNode }) => (
    <li>
      <Link className="break-words hover:text-ink [overflow-wrap:anywhere]" href={href(lang, to)}>
        {children}
      </Link>
    </li>
  );
  return (
    <footer className="mt-16 border-t border-line bg-cream">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-8 px-4 py-10 sm:px-6 md:grid-cols-[1.3fr_1fr_1fr_1.2fr_1fr]">
        <div className="col-span-2 md:col-span-1">
          <Logo lang={lang} small />
          <p className="mt-3 text-[13px] leading-relaxed text-muted">{t.tagline}</p>
        </div>
        <div>
          <h4 className="mb-3 text-[13px] font-semibold">{x.main}</h4>
          <ul className="space-y-2 text-[13px] text-muted">
            <L to="/">{x.spec}</L>
            {BOARD_OPEN && <L to="/board">{x.board}</L>}
            <L to="/request">{t.leaveRequest}</L>
            {BOARD_OPEN && <L to="/board/new">{x.ad}</L>}
            <L to="/my">{MY[lang].nav}</L>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-[13px] font-semibold">{x.city}</h4>
          <ul className="space-y-2 text-[13px] text-muted">
            <L to="/afisha">{x.events}</L>
            <L to="/places">{x.places}</L>
            <L to="/phones">{PH[lang].nav}</L>
            {lang === "ru" && <L to="/guide">Журнал</L>}
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-[13px] font-semibold">{t.specialists}</h4>
          <ul className="space-y-2 text-[13px] text-muted">
            <L to="/join">{t.placeProfile}</L>
            <L to="/how#specialists">{t.conditions}</L>
            <L to="/cabinet">{t.cabinet}</L>
            <L to="/org">{{ ru: "Для клиник, салонов и центров", en: "For clinics, salons & centres", ka: "კლინიკებს, სალონებს და ცენტრებს" }[lang]}</L>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-[13px] font-semibold">{t.company}</h4>
          <ul className="space-y-2 text-[13px] text-muted">
            <L to="/how">{t.how}</L>
            <L to="/about">{LEGAL_NAV[lang].about}</L>
            <L to="/contacts">{t.contacts}</L>
            <L to="/rules">{t.rules}</L>
            <L to="/privacy">{LEGAL_NAV[lang].privacy}</L>
            {TG_CHANNEL && (
              <li>
                <a className="hover:text-ink" href={`https://t.me/${TG_CHANNEL}`} target="_blank" rel="noopener noreferrer">
                  {x.tg}
                </a>
              </li>
            )}
          </ul>
        </div>
      </div>
      {/* Все направления — ссылки на страницы услуг. Свёрнуты: на телефоне это была стена ссылок, а поисковики видят их и так */}
      <details className="group border-t border-line">
        <summary className="mx-auto flex max-w-6xl cursor-pointer list-none items-center gap-1.5 px-4 py-4 text-[13px] font-semibold hover:text-brand sm:px-6 [&::-webkit-details-marker]:hidden">
          {x.cats} <ChevronDown className="h-4 w-4 transition group-open:rotate-180" aria-hidden />
        </summary>
        <ul className="mx-auto flex max-w-6xl flex-wrap gap-x-4 gap-y-1.5 px-4 pb-5 text-[12.5px] text-muted sm:px-6">
          {CATEGORIES.filter((c) => seoCategoryIds().includes(c.id)).map((c) => (
            <li key={c.id}>
              <Link href={href(lang, `/services/${c.id}`)} className="hover:text-ink">
                {categoryPlural(c.id, lang)} {IN_CITY[lang]}
              </Link>
            </li>
          ))}
        </ul>
      </details>
      <div className="border-t border-line">
        <p className="mx-auto max-w-6xl px-4 py-4 text-[12px] text-muted sm:px-6">
          © {new Date().getFullYear()} {SITE_NAME}
        </p>
      </div>
    </footer>
  );
}
