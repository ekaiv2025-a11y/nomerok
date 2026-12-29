import Link from "next/link";
import { curOf, money, type Currency } from "@/lib/money";
import { REF_TEXT } from "@/lib/referral-text";
import { CardPhotos } from "./CardPhotos";
import { FavButton } from "./FavButton";
import { Place, RowPhone, RowPhoneLink, RowSide, RowThumbs, RowWrite, Who } from "./OfferParts";
import { categoryLabel, unitLabel } from "@/lib/categories";
import { subcatLabel, subcatsOf } from "@/lib/subcats";
import { cardSummary } from "@/lib/card-summary";
import { cityLabel } from "@/lib/cities";
import { FREE_TEXT, H247_TEXT, freeDay, is247 } from "@/lib/slots";

const MODE: Record<string, Record<Locale, string>> = {
  at_client: { ru: "выезжает к клиенту", en: "comes to you", ka: "გამოძახებით" },
  online: { ru: "работает онлайн", en: "works online", ka: "ონლაინ" },
};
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
  // 0 в анкете — «цену не указал», а не «бесплатно»
  if (!m.price_from) {
    // общей цены нет, но есть прайс — показываем самую низкую цену «от»
    const min = Math.min(...(m.price_list ?? []).map((x) => x.from || Infinity));
    return Number.isFinite(min) ? PL[lang].from(min, cur) : t.byAgreement;
  }
  return t.from(money(m.price_from, cur), unitLabel(m.price_unit, lang));
}

/** Кто это одним словом: «Кардиолог» точнее, чем «Врач». */
function specOf(m: PublicMaster, lang: Locale, as?: string): string {
  const cat = as && (m.extra_categories ?? []).includes(as as never) ? as : m.category;
  const subs = cat === m.category ? subcatsOf(m) : [];
  if (subs.length && ["doctor", "beauty", "tutor", "fitness"].includes(cat)) return subcatLabel(cat, subs[0], lang);
  return categoryLabel(cat, lang);
}
const lower = (x: string) => (/^[A-ZА-ЯЁ][a-zа-яё]/.test(x) ? x.charAt(0).toLowerCase() + x.slice(1) : x);

/**
 * Карточка специалиста — такая же, как у объявления: фото, что предлагает, цена, кто, где.
 * row — на компьютере строкой (список), на телефоне плиткой. as — направление открытой страницы (человек может работать в нескольких).
 */
export function MasterCard({ m, lang, row = false, as }: { m: PublicMaster; lang: Locale; row?: boolean; as?: string }) {
  const t = getDict(lang).card;
  const link = href(lang, `/master/${m.slug}`);
  const atPlace = (m.place_lat != null || (m.imported && !!m.place_address?.trim())) && (m.work_mode === "at_place" || m.work_mode === "both");
  const addr = (m.place_address ?? "").trim().replace(/^(Батуми|Тбилиси|Кутаиси|Рустави|Кобулети|Зугдиди|Поти|Гори|Телави|Боржоми|Batumi|Tbilisi|Kutaisi),\s*/i, "");
  const city = cityLabel(m.city ?? "batumi", lang);
  const more = atPlace && addr && m.extra_places?.length ? ` ${{ ru: "+ ещё адрес", en: "+ another address", ka: "+ სხვა მისამართი" }[lang]}` : "";
  const mode = m.work_mode === "online" ? MODE.online[lang] : m.work_mode === "at_place" ? null : MODE.at_client[lang];
  const spec = specOf(m, lang, as);
  // Не повторяем то же слово дважды («Кардиолог: кардиолог»)
  const norm = (x: string) => x.toLowerCase().replace(/[^a-zа-яёა-ჰ0-9]+/gi, " ").trim();
  const summary = (m.summary ?? cardSummary(m.services, m.about) ?? "")
    .split(" · ")
    .map((x) =>
      x
        .split(/,\s*/)
        .filter((w) => norm(w) !== norm(spec) && norm(w) !== norm(categoryLabel(m.category, lang)))
        .join(", "),
    )
    .filter((x) => x.trim())
    .join(", ");
  // Анкеты из открытых реестров (нотариусы): у всех одинаковые услуги — вместо них часы работы
  const registry = !!m.imported && !!m.work_hours?.trim();
  const title = registry || !summary ? spec : `${spec}: ${lower(summary)}`;
  const prices = m.price_list ?? [];
  const rating = m.rating != null && m.reviews > 0 ? { avg: m.rating, count: m.reviews } : null;
  const works = (m.portfolio ?? []).map((p) => p.url);
  const free = !m.away ? freeDay(m.slots) : null;
  const tags = [
    ...(m.away ? [] : free ? [FREE_TEXT[lang][free]] : []),
    ...(m.fast && !m.away ? [FAST_TEXT[lang]] : []),
    ...(is247(m.work_hours) && !m.away ? [H247_TEXT[lang].badge] : []),
  ];
  const gift = m.bonus && !m.away ? (m.bonusText ?? REF_TEXT[lang].badge) : null;
  const price = priceText(m, lang);
  return (
    <article className={`group relative flex min-w-0 flex-col ${row ? "lg:flex-row lg:gap-4" : ""}`}>
      <div className={row ? "lg:w-[208px] lg:shrink-0" : ""}>
        <div className={`relative aspect-square w-full overflow-hidden rounded-2xl bg-cream ${row && works.length > 2 ? "lg:rounded-b-none" : ""}`}>
          <CardPhotos name={m.name} photo={m.photo_url} works={works} href={link} labels={{ prev: t.prevPhoto, next: t.nextPhoto }} />
          {(m.demo || m.away) && (
            <div className="pointer-events-none absolute bottom-2 left-2 flex flex-wrap gap-1">
              {m.demo && <span className="rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-medium text-[#8a6a1f] shadow-sm">{t.demo}</span>}
              {m.away && <span className="rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-medium text-muted shadow-sm">{t.away}</span>}
            </div>
          )}
        </div>
        {row && works.length > 2 && <RowThumbs photos={works} />}
      </div>
      <div className={`relative min-w-0 flex-1 ${row ? "mt-2 lg:mt-0" : "mt-2"}`}>
        <Link href={link} className="block min-w-0">
          <h3 className={`line-clamp-2 pr-8 text-[15px] leading-[1.25] [overflow-wrap:anywhere] group-hover:text-brand ${row ? "lg:text-[18px]" : ""}`}>{title}</h3>
          <p className={`mt-0.5 text-[16px] font-bold leading-snug ${row ? "lg:mt-1 lg:text-[17px]" : ""}`}>{price}</p>
          {/* на компьютере в строке имя и оценка — в колонке справа */}
          <span className={`mt-0.5 block ${row ? "lg:hidden" : ""}`}>
            <Who name={m.name} rating={rating} lang={lang} />
          </span>
          {(tags.length > 0 || gift) && (
            <span className={`mt-1 flex flex-wrap gap-1 ${row ? "lg:mt-1.5" : ""}`}>
              {tags.slice(0, row ? 3 : 1).map((x) => (
                <span key={x} className="rounded-md bg-brand px-1.5 py-0.5 text-[12px] font-medium leading-tight text-white">
                  {x}
                </span>
              ))}
              {gift && <span className={`line-clamp-1 rounded-md bg-[#fdf0d0] px-1.5 py-0.5 text-[12px] font-medium leading-tight text-[#6b4f12] ${row ? "lg:line-clamp-2" : ""}`}>{gift}</span>}
            </span>
          )}
          <Place>
            {atPlace && addr ? `${city}, ${addr}${more}` : city}
            {row && mode ? <span className="hidden lg:inline">, {mode}</span> : null}
          </Place>
          {registry && <span className={`mt-0.5 line-clamp-1 text-[13px] text-muted ${row ? "lg:line-clamp-2" : ""}`}>{m.work_hours}</span>}
          {row && prices.length > 0 && (
            <ul className="mt-2 hidden space-y-0.5 text-[14px] leading-snug lg:block">
              {prices.slice(0, 3).map((x, i) => (
                <li key={i} className="line-clamp-1">
                  {x.name}, <b className="font-semibold">{!x.from ? PL[lang].deal : PL[lang].from(x.from, curOf(m))}</b>
                </li>
              ))}
              {prices.length > 3 && <li className="text-muted">{PL[lang].more(prices.length - 3)}</li>}
            </ul>
          )}
        </Link>
        <span className="absolute right-0 top-0">{!m.demo && <FavButton slug={m.slug} lang={lang} variant="plain" />}</span>
      </div>
      {row && (
        <RowSide name={m.name} href={link} rating={rating} lang={lang} note={m.verified ? t.verified : null}>
          {!!m.imported && !m.away && <RowPhoneLink href={`${link}#contact`} lang={lang} />}
          {!m.demo && !m.away && !m.imported && (
            <>
              <RowPhone kind="master" id={m.id} lang={lang} page={link} />
              {!m.direct_off && <RowWrite href={`${link}/message`} lang={lang} />}
            </>
          )}
        </RowSide>
      )}
    </article>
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
