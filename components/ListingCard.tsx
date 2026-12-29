import Link from "next/link";
import { cityLabel } from "@/lib/cities";
import { href, type Locale } from "@/lib/i18n";
import { DEALS, KINDS, floorLabel, priceLabel, pricePerM2, roomsLabel, POSTER_KINDS, type Listing } from "@/lib/realty";
import { CatArt } from "./CatArt";
import { Img } from "./Img";
import { Place, RowPhone, RowPhoneLink, RowSide, RowThumbs } from "./OfferParts";

const OWNER = { ru: "Собственник", en: "Owner", ka: "მესაკუთრე" } as const;

/** То, что видно на карточке, — без телефона и Telegram хозяина (уходит в браузер). */
export type ListingTile = { id: string; photo: string | null; deal: string; title: string; price: string; per: string | null; place: string; who: string | null; when: string; /** для списка на компьютере: ещё фото, начало описания, кто разместил */ more?: { photos: string[]; text: string; name: string; agent: boolean } };

export function listingTile(l: Listing, lang: Locale, realtor?: { name: string } | null, rows = false): ListingTile {
  const fl = floorLabel(l, lang);
  const title = [l.kind === "apartment" ? roomsLabel(l.rooms, lang) : KINDS[l.kind][lang], l.area ? `${l.area} м²` : "", fl ? `${fl} ${lang === "ru" ? "эт." : lang === "ka" ? "სართ." : "fl."}` : ""].filter(Boolean).join(", ");
  return {
    id: l.id,
    photo: l.photos[0] ?? null,
    deal: DEALS[l.deal][lang],
    title: `${title || l.title}`,
    price: priceLabel(l, lang),
    per: pricePerM2(l) || null,
    place: [cityLabel(l.city, lang), l.district].filter(Boolean).join(", "),
    who: realtor?.name ?? (!l.master_id && l.poster_kind === "owner" ? OWNER[lang] : null),
    when: new Date(l.expires_at ? Date.parse(l.expires_at) - 60 * 86400_000 : Date.parse(l.created_at)).toLocaleString(lang === "ka" ? "ka-GE" : lang === "en" ? "en-GB" : "ru-RU", { day: "numeric", month: "short", timeZone: "Asia/Tbilisi" }),
    ...(rows ? { more: { photos: l.photos.slice(1, 3), text: (l.description ?? "").slice(0, 260), name: realtor?.name ?? l.contact_name ?? POSTER_KINDS[l.poster_kind ?? "owner"][lang], agent: !!l.master_id } } : {}),
  };
}

/** Объявление недвижимости — карточка такая же, как у остальных объявлений. row — строкой на компьютере. */
export function RealtyTile({ x, lang, row = false }: { x: ListingTile; lang: Locale; row?: boolean }) {
  const page = href(lang, `/realty/${x.id}`);
  const thumbs = row && (x.more?.photos.length ?? 0) > 1;
  return (
    <article className={`group flex min-w-0 flex-col ${row ? "lg:flex-row lg:gap-4" : ""}`}>
      <Link href={page} className={`block ${row ? "lg:w-[208px] lg:shrink-0" : ""}`} aria-label={x.title} tabIndex={-1}>
        <span className={`relative block aspect-square overflow-hidden rounded-2xl bg-[#f3f1ea] ${thumbs ? "lg:rounded-b-none" : ""}`}>
          {x.photo ? <Img src={x.photo} alt="" sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 260px" className="object-cover" /> : <CatArt id="house" className="absolute inset-0 m-auto h-2/5 w-3/5 opacity-70" />}
          <span className="absolute left-2 top-2 rounded-full bg-white/95 px-2.5 py-1 text-[12px] font-semibold">{x.deal}</span>
        </span>
        {thumbs && <RowThumbs photos={x.more!.photos} />}
      </Link>
      <Link href={page} className={`mt-2 flex min-w-0 flex-1 flex-col ${row ? "lg:mt-0" : ""}`}>
        <span className={`line-clamp-2 text-[15px] leading-[1.25] group-hover:text-brand ${row ? "lg:text-[18px]" : ""}`}>{x.title}</span>
        <span className={`mt-0.5 flex flex-wrap items-baseline gap-x-2 text-[16px] font-bold leading-snug ${row ? "lg:mt-1 lg:text-[17px]" : ""}`}>
          {x.price}
          {x.per && <span className="text-[12.5px] font-normal text-muted">{x.per}</span>}
        </span>
        {x.who && <span className={`mt-0.5 truncate text-[13.5px] leading-snug ${row ? "lg:hidden" : ""}`}>{x.who}</span>}
        <Place>{x.place}</Place>
        {row && x.more?.text && <span className="mt-1.5 hidden text-[14px] leading-snug text-[#5f5c54] [overflow-wrap:anywhere] lg:line-clamp-3">{x.more.text}</span>}
        <span className="mt-0.5 text-[12.5px] text-muted">{x.when}</span>
      </Link>
      {row && x.more && (
        <RowSide name={x.more.name} href={page} lang={lang} plain>
          {x.more.agent ? <RowPhoneLink href={`${page}#contact`} lang={lang} /> : <RowPhone kind="flat" id={x.id} lang={lang} page={page} />}
        </RowSide>
      )}
    </article>
  );
}

export function ListingCard({ l, lang, realtor }: { l: Listing; lang: Locale; realtor?: { name: string } | null }) {
  return <RealtyTile x={listingTile(l, lang, realtor)} lang={lang} />;
}
