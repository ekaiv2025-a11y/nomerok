import Link from "next/link";
import { ImageOff } from "lucide-react";
import { attrRows, boardMoney, boardPrice, catOf, type PublicBoardItem } from "@/lib/board";
import { BT, boardWhen } from "@/lib/board-text";
import { cityLabel } from "@/lib/cities";
import type { Locale } from "@/lib/i18n/config";
import { Img } from "../Img";
import { BoardFav } from "./BoardFav";
import { BoardIcon } from "./BoardIcon";

/** Карточка объявления в ленте: фото, название, цена, город и время. */
export function BoardCard({ i, lang, priority = false, row = false }: { i: PublicBoardItem; lang: Locale; priority?: boolean; /** на компьютере — строкой: фото слева, подробности справа */ row?: boolean }) {
  const t = BT[lang];
  // главное из параметров: «2015, 120 000 км, Автомат»
  const facts = row ? attrRows(i, lang).slice(0, 5).map(([, v]) => v).join(", ") : "";
  const off = i.status === "sold" ? t.sold : i.status === "archived" ? t.archived : null;
  return (
    <div className="group relative">
      <Link href={`/${lang}/board/item/${i.id}${i.demo ? "?demo=1" : ""}`} className={`block rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-brand ${row ? "lg:flex lg:gap-5" : ""}`}>
        <span className={`relative block aspect-[4/3] overflow-hidden rounded-2xl bg-cream ${off ? "opacity-60" : ""} ${row ? "lg:w-[236px] lg:shrink-0 lg:self-start" : ""}`}>
          {i.photos[0] ? (
            <Img src={i.photos[0]} alt={i.title} sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 260px" className="object-cover" priority={priority} />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center text-[#b9b4a6]">{i.cat === "jobs" ? <BoardIcon name={catOf(i.cat)!.icon} className="h-12 w-12" /> : <ImageOff className="h-9 w-9" strokeWidth={1.5} />}</span>
          )}
          {(i.demo || off) && <span className="absolute left-2 top-2 rounded-full bg-ink/80 px-2.5 py-1 text-[12px] font-semibold text-white">{off ?? t.example}</span>}
        </span>
        <span className={`mt-2 block px-0.5 ${row ? "lg:mt-0 lg:min-w-0 lg:flex-1 lg:pr-12" : ""}`}>
          {row && <span className="hidden text-[18px] font-semibold leading-snug [overflow-wrap:anywhere] group-hover:text-brand lg:line-clamp-2">{i.title}</span>}
          <span className={`flex flex-wrap items-baseline gap-x-2 ${row ? "lg:mt-1" : ""}`}>
            <span className={`text-[17px] font-bold leading-tight ${i.price_kind === "free" ? "text-brand" : ""}`}>{boardPrice(i, lang)}</span>
            {i.old_price != null && i.price != null && i.old_price > i.price && <s className="text-[13px] text-muted">{boardMoney(i.old_price, i.currency)}</s>}
          </span>
          <span className={`mt-0.5 line-clamp-2 text-[14.5px] leading-snug text-[#3a3935] [overflow-wrap:anywhere] group-hover:text-brand ${row ? "lg:hidden" : ""}`}>{i.title}</span>
          {facts && <span className="mt-1 hidden text-[14px] leading-snug text-[#3a3935] lg:block">{facts}</span>}
          {row && i.description && <span className="mt-1.5 hidden text-[14px] leading-relaxed text-[#5f5c54] [overflow-wrap:anywhere] lg:line-clamp-2">{i.description}</span>}
          <span className="mt-1 block text-[12.5px] leading-snug text-muted">
            {cityLabel(i.city, lang)}
            {i.district ? `, ${i.district}` : ""}
            <span className="block">{boardWhen(i.rank_at, lang)}</span>
          </span>
        </span>
      </Link>
      {!i.demo && <BoardFav id={i.id} lang={lang} />}
    </div>
  );
}

export function BoardGrid({ items, lang, wide = false, rows = false }: { items: PublicBoardItem[]; lang: Locale; wide?: boolean; /** на компьютере списком */ rows?: boolean }) {
  return (
    <div className={`grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 ${rows ? "lg:grid-cols-1" : wide ? "lg:grid-cols-4" : ""}`}>
      {items.map((i, n) => (
        <BoardCard key={i.id} i={i} lang={lang} priority={n < 2} row={rows} />
      ))}
    </div>
  );
}
