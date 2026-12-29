import Link from "next/link";
import { attrRows, boardMoney, boardPrice, type PublicBoardItem } from "@/lib/board";
import { BT, boardWhen } from "@/lib/board-text";
import { cityLabel } from "@/lib/cities";
import type { Locale } from "@/lib/i18n/config";
import { CatArt } from "../CatArt";
import { Img } from "../Img";
import { Place, RowPhone, RowSide, RowThumbs, RowWrite } from "../OfferParts";
import { BoardFav } from "./BoardFav";

export type SellerRating = { avg: number; count: number };

/** Карточка объявления: фото, название, цена, город и время. row — на компьютере строкой, с продавцом справа. */
export function BoardCard({ i, lang, priority = false, row = false, rating }: { i: PublicBoardItem; lang: Locale; priority?: boolean; row?: boolean; rating?: SellerRating | null }) {
  const t = BT[lang];
  // главное из параметров: «2015, 120 000 км, Автомат»
  const facts = attrRows(i, lang)
    .slice(0, row ? 5 : 2)
    .map(([, v]) => v)
    .join(", ");
  const off = i.status === "sold" ? t.sold : i.status === "archived" ? t.archived : null;
  const link = `/${lang}/board/item/${i.id}${i.demo ? "?demo=1" : ""}`;
  const thumbs = row && i.photos.length > 2;
  return (
    <article className={`group relative flex min-w-0 flex-col ${row ? "lg:flex-row lg:gap-4" : ""}`}>
      <Link href={link} tabIndex={-1} aria-hidden className={`block ${row ? "lg:w-[208px] lg:shrink-0" : ""}`}>
        <span className={`relative block aspect-square overflow-hidden rounded-2xl bg-[#f3f1ea] ${off ? "opacity-60" : ""} ${thumbs ? "lg:rounded-b-none" : ""}`}>
          {i.photos[0] ? (
            <Img src={i.photos[0]} alt={i.title} sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 260px" className="object-cover" priority={priority} />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center opacity-70">
              <CatArt id={`${i.cat}/${i.sub}`} className="h-2/5 w-3/5" />
            </span>
          )}
          {(i.demo || off) && <span className="absolute left-2 top-2 rounded-full bg-ink/80 px-2.5 py-1 text-[12px] font-semibold text-white">{off ?? t.example}</span>}
        </span>
        {thumbs && <RowThumbs photos={i.photos.slice(1)} />}
      </Link>
      <div className={`relative min-w-0 flex-1 ${row ? "mt-2 lg:mt-0" : "mt-2"}`}>
        <Link href={link} className="block min-w-0">
          <h3 className={`line-clamp-2 pr-8 text-[15px] leading-[1.25] [overflow-wrap:anywhere] group-hover:text-brand ${row ? "lg:text-[18px]" : ""}`}>{i.title}</h3>
          <p className={`mt-0.5 flex flex-wrap items-baseline gap-x-2 text-[16px] font-bold leading-snug ${row ? "lg:mt-1 lg:text-[17px]" : ""} ${i.price_kind === "free" ? "text-brand" : ""}`}>
            {boardPrice(i, lang)}
            {i.old_price != null && i.price != null && i.old_price > i.price && <s className="text-[13px] font-normal text-muted">{boardMoney(i.old_price, i.currency)}</s>}
          </p>
          {facts && <p className="mt-0.5 line-clamp-1 text-[13.5px] leading-snug">{facts}</p>}
          <Place>
            {cityLabel(i.city, lang)}
            {i.district ? `, ${i.district}` : ""}
          </Place>
          {row && i.description && <p className="mt-1.5 hidden text-[14px] leading-snug text-[#5f5c54] [overflow-wrap:anywhere] lg:line-clamp-3">{i.description}</p>}
          <span className="mt-0.5 block text-[12.5px] text-muted">{boardWhen(i.rank_at, lang)}</span>
        </Link>
        <span className="absolute right-0 top-0">{!i.demo && <BoardFav id={i.id} lang={lang} plain />}</span>
      </div>
      {row && (
        <RowSide name={i.contact_name || t.sellerDefault} href={i.demo ? link : `/${lang}/board/seller/${i.seller_key}`} rating={rating} lang={lang}>
          {!i.demo && !off && (
            <>
              {i.contact_mode !== "msg" && <RowPhone kind="ad" id={i.id} lang={lang} page={link} />}
              {i.contact_mode !== "call" && <RowWrite href={`${link}#contact`} lang={lang} />}
            </>
          )}
        </RowSide>
      )}
    </article>
  );
}

export function BoardGrid({ items, lang, wide = false, rows = false, ratings }: { items: PublicBoardItem[]; lang: Locale; /** 4 в ряд */ wide?: boolean; /** на компьютере списком */ rows?: boolean; ratings?: Record<string, SellerRating> }) {
  return (
    <div className={`grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 ${rows ? "lg:grid-cols-1 lg:gap-y-8" : wide ? "lg:grid-cols-4" : ""}`}>
      {items.map((i, n) => (
        <BoardCard key={i.id} i={i} lang={lang} priority={n < 2} row={rows} rating={ratings?.[i.seller_key]} />
      ))}
    </div>
  );
}
