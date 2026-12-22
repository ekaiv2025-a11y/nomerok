import Link from "next/link";
import { curOf, money, type Currency } from "@/lib/money";
import { REF_TEXT } from "@/lib/referral-text";
import { CardPhotos } from "./CardPhotos";
import { FavButton } from "./FavButton";
import { RatingLine } from "./Stars";
import { categoryLabel, unitLabel } from "@/lib/categories";
import { subcatLine } from "@/lib/subcats";
import { cardSummary } from "@/lib/card-summary";
import { cityLabel } from "@/lib/cities";
import { FREE_TEXT, H247_TEXT, freeDay, is247 } from "@/lib/slots";

const MODE: Record<string, Record<Locale, string>> = {
  at_client: { ru: "🚗 Выезд к клиенту", en: "🚗 Comes to you", ka: "🚗 გამოძახებით" },
  online: { ru: "💻 Онлайн", en: "💻 Online", ka: "💻 ონლაინ" },
};
const LANG_SHORT: Record<string, string> = { Русский: "RU", Грузинский: "KA", Английский: "EN", Украинский: "UA", Турецкий: "TR" };
import { getDict, href, type Locale } from "@/lib/i18n";
import type { PublicMaster } from "@/lib/types";

/** Подписи прайса на карточке и в анкете. */
export const PL = {
  ru: { from: (n: number, c: Currency = "GEL") => `от ${money(n, c)}`, deal: "по договорённости", more: (n: number) => `+ ещё ${n} ${n % 10 === 1 && n % 100 !== 11 ? "услуга" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "услуги" : "услуг"}`, title: "Цены на услуги" },
  en: { from: (n: number, c: Currency = "GEL") => `from ${money(n, c)}`, deal: "negotiable", more: (n: number) => `+ ${n} more`, title: "Prices" },
  ka: { from: (n: number, c: Currency = "GEL") => `${money(n, c)}-დან`, deal: "შეთანხმებით", more: (n: number) => `+ კიდევ ${n}`, title: "ფასები" },
} as const;

export function priceText(m: Pick<PublicMaster, "price_from" | "price_unit"> & { price_list?: PublicMaster["price_list"]; price_currency?: string }, lang: Locale) {
  const t = getDict(lang).card;
  const cur = curOf(m);
  if (m.price_from == null) {
    // общей цены нет, но есть прайс — показываем самую низкую цену «от»
    const min = Math.min(...(m.price_list ?? []).map((x) => x.from ?? Infinity));
    return Number.isFinite(min) ? PL[lang].from(min, cur) : t.byAgreement;
  }
  return t.from(money(m.price_from, cur), unitLabel(m.price_unit, lang));
}

export function MasterCard({ m, lang }: { m: PublicMaster; lang: Locale }) {
  const t = getDict(lang).card;
  const link = href(lang, `/master/${m.slug}`);
  const atPlace = (m.place_lat != null || (m.imported && !!m.place_address?.trim())) && (m.work_mode === "at_place" || m.work_mode === "both");
  // Адрес на карточке — без названия города (город и так выбран): «Сабуртало, ул. Ионы Вакели, 1»
  const addr = (m.place_address ?? "").trim().replace(/^(Батуми|Тбилиси|Кутаиси|Рустави|Кобулети|Зугдиди|Поти|Гори|Телави|Боржоми|Batumi|Tbilisi|Kutaisi),\s*/i, "");
  const line = subcatLine(m, lang) ?? categoryLabel(m.category, lang);
  // Город — всегда на карточке: в «Вся Грузия» и в общих списках иначе непонятно, откуда специалист
  const city = cityLabel(m.city ?? "batumi", lang);
  const more = atPlace && addr && m.extra_places?.length ? ` ${{ ru: "+ ещё адрес", en: "+ another address", ka: "+ სხვა მისამართი" }[lang]}` : "";
  const where = atPlace && addr ? `${city}, ${addr}${more}` : city;
  // Не повторяем под специальностью то же самое слово («Кардиолог» / «Кардиолог»)
  const norm = (x: string) => x.toLowerCase().replace(/[^a-zа-яёა-ჰ0-9]+/gi, " ").trim();
  const lineParts = new Set([norm(line), ...line.split(/[,()·]/).map(norm)].filter(Boolean));
  const summary = (m.summary ?? cardSummary(m.services, m.about) ?? "")
    .split(" · ")
    .map((x) =>
      // «Нотариус, медиатор» под «Нотариус» → «Медиатор»
      x
        .split(/,\s*/)
        .filter((w) => !lineParts.has(norm(w)))
        .join(", "),
    )
    .filter((x) => x.trim())
    .map((x) => x.charAt(0).toUpperCase() + x.slice(1))
    .join(" · ");
  // Анкеты из открытых реестров (нотариусы): вместо одинакового списка услуг — адрес и часы работы
  const registry = m.imported && !!m.work_hours?.trim();
  const mode = !atPlace ? MODE[m.work_mode === "both" ? "at_client" : m.work_mode]?.[lang] : addr ? null : `🏠 ${t.atPlace}`;
  const langs = (m.languages ?? []).map((l) => LANG_SHORT[l]).filter(Boolean);
  const prices = m.price_list ?? [];
  // Вертикальная карточка: фото сверху, ниже — кто это, чем занимается и цена. Вся карточка ведёт в профиль.
  return (
    <div
      className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-white transition hover:-translate-y-0.5 hover:border-[#cfcac0] hover:shadow-[0_8px_24px_rgba(0,0,0,0.06)]"
    >
      <div className="relative aspect-square w-full overflow-hidden bg-cream">
        <CardPhotos
          name={m.name}
          photo={m.photo_url}
          works={(m.portfolio ?? []).map((p) => p.url)}
          href={link}
          labels={{ prev: t.prevPhoto, next: t.nextPhoto }}
        />
        {!m.demo && <FavButton slug={m.slug} lang={lang} />}
        {/* На фото — только «демо» и «в отпуске», внизу слева: метки сверху закрывали лица */}
        {(m.demo || m.away) && (
          <div className="pointer-events-none absolute bottom-2 left-2 flex flex-wrap gap-1">
            {m.demo && <span className="rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-medium text-[#8a6a1f] shadow-sm">{t.demo}</span>}
            {m.away && <span className="rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-medium text-muted shadow-sm">⏸ {t.away}</span>}
          </div>
        )}
      </div>
      <Link href={link} className="flex flex-1 flex-col p-3 sm:p-4">
        <h3 className="line-clamp-2 text-[15px] font-semibold leading-tight group-hover:text-brand sm:text-[16px]">
          {m.name}
          {m.verified && (
            <svg viewBox="0 0 16 16" className="ml-1 inline h-3.5 w-3.5 -translate-y-px text-brand" aria-label={t.verified}>
              <title>{t.verified}</title>
              <circle cx="8" cy="8" r="8" fill="currentColor" />
              <path d="M4.5 8.3l2.2 2.2 4.8-4.8" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </h3>
        <div className="mt-1 text-[13px] text-muted">
          {line}
          {m.experience_years ? <span className="hidden sm:inline"> · {t.experience(m.experience_years)}</span> : null}
        </div>
        {m.rating != null && m.reviews > 0 && (
          <div className="mt-1">
            <RatingLine rating={m.rating} count={m.reviews} label={getDict(lang).reviews.count(m.reviews)} compact />
          </div>
        )}
        {!m.away && (freeDay(m.slots) || is247(m.work_hours)) && (
          <p className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 text-[12px] font-semibold leading-snug">
            {freeDay(m.slots) && <span className="text-brand-dark">🟢 {FREE_TEXT[lang][freeDay(m.slots)!]}</span>}
            {is247(m.work_hours) && <span className="text-ink/80">🌙 {H247_TEXT[lang].badge}</span>}
          </p>
        )}
        {m.fast && !m.away && <p className="mt-1 text-[12px] font-semibold text-[#8a5a00]">⚡ {FAST_TEXT[lang]}</p>}
        {m.bonus && !m.bonusText && !m.away && <p className="mt-1 text-[12px] font-semibold text-[#8a6a1f]">🎁 {REF_TEXT[lang].badge}</p>}
        {m.bonus && m.bonusText && !m.away && (
          <p className="mt-1.5 line-clamp-2 rounded-lg bg-[#fdf3dc] px-2 py-1 text-[12px] font-semibold leading-snug text-[#6b4f12]">🎁 {m.bonusText}
            <span className="font-normal"> · {m.bonusKind === "repost" ? { ru: "за репост", en: "for a repost", ka: "რეპოსტისთვის" }[lang] : { ru: "другу по рекомендации", en: "for a referred friend", ka: "მეგობარს რეკომენდაციით" }[lang]}</span>
          </p>
        )}
        {prices.length > 0 ? (
          // Прайс: первые 3 строки «услуга — от …» — клиент сразу видит, сколько стоит его задача
          <ul className="mt-2 space-y-0.5 text-[12.5px] leading-snug">
            {prices.slice(0, 3).map((x, i) => (
              <li key={i} className={`${i > 1 ? "hidden sm:flex" : "flex"} flex-col sm:flex-row sm:items-baseline sm:gap-1.5`}>
                <span className="min-w-0 truncate text-[#3a3935]">{x.name}</span>
                <span className="hidden grow border-b border-dotted border-line sm:block" aria-hidden />
                <span className="shrink-0 font-semibold">{x.from == null ? PL[lang].deal : PL[lang].from(x.from, curOf(m))}</span>
              </li>
            ))}
            {prices.length > 2 && <li className="text-[12px] text-brand sm:hidden">{PL[lang].more(prices.length - 2)}</li>}
            {prices.length > 3 && <li className="hidden text-[12px] text-brand sm:block">{PL[lang].more(prices.length - 3)}</li>}
          </ul>
        ) : (
          registry ? (
            <div className="mt-1.5 space-y-0.5 text-[13px] leading-snug text-[#3a3935]">
              <p className="line-clamp-2 font-medium">📍 {addr ? `${city}, ${addr}` : city}</p>
              <p className="line-clamp-2 text-muted">🕒 {m.work_hours}</p>
            </div>
          ) : (
            summary && <p className="mt-1.5 line-clamp-2 text-[13px] leading-snug text-[#3a3935]">{summary}</p>
          )
        )}
        {(!registry || mode || langs.length > 0) && (
          <div className="mt-2 flex max-h-[22px] flex-wrap gap-1 overflow-hidden sm:max-h-none">
            {!registry && <span className="max-w-full truncate rounded-full bg-cream px-2 py-0.5 text-[11px] font-medium text-ink/80">📍 {where}</span>}
            {mode && <span className="rounded-full bg-cream px-2 py-0.5 text-[11px] text-muted">{mode}</span>}
            {langs.length > 0 && <span className="hidden rounded-full bg-cream px-2 py-0.5 text-[11px] text-muted sm:inline">🗣 {langs.join(" · ")}</span>}
          </div>
        )}
        {/* общую цену показываем, если она есть или если прайса нет */}
        {(m.price_from != null || prices.length === 0) && <div className={`pt-2.5 sm:pt-3 ${m.price_from == null ? "text-[13px] text-muted" : "text-[14px] font-semibold"}`}>{priceText(m, lang)}</div>}
      </Link>
    </div>
  );
}

export function VerifiedBadge({ label, large = false }: { label: string; large?: boolean }) {
  return (
    <span className={`mt-1 inline-flex items-center gap-1 rounded-full bg-brand-soft font-medium text-brand-dark ${large ? "px-2.5 py-1 text-[13px]" : "px-2 py-0.5 text-[11.5px]"}`}>
      <svg viewBox="0 0 16 16" className={large ? "h-3.5 w-3.5" : "h-3 w-3"} aria-hidden>
        <path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {label}
    </span>
  );
}

export function DemoBadge({ label }: { label: string }) {
  return <span className="mt-1 inline-flex rounded-full bg-[#fdf6e6] px-2 py-0.5 text-[11.5px] font-medium text-[#8a6a1f]">{label}</span>;
}

export function AwayBadge({ label }: { label: string }) {
  return <span className="ml-1 mt-1 inline-flex rounded-full bg-[#f1efe9] px-2 py-0.5 text-[11.5px] font-medium text-muted">⏸ {label}</span>;
}

const FAST_TEXT = { ru: "Отвечает быстро", en: "Replies fast", ka: "სწრაფად პასუხობს" } as const;
