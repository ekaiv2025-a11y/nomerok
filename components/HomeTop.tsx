"use client";

import type { Locale } from "@/lib/i18n/config";
import type { SiteItem } from "@/lib/site-cats";
import { CatTile } from "./CatTiles";

const T = { ru: "Все", en: "All", ka: "ყველა" } as const;

/**
 * Верх главной: категории плитками. Компьютер — два ряда, телефон — два ряда, которые листаются вбок;
 * первая плитка «Все» открывает экран со всеми категориями.
 */
export function HomeTop({ lang, items }: { lang: Locale; items: SiteItem[] }) {
  return (
    <div className="no-scrollbar -mx-4 grid auto-cols-max grid-flow-col grid-rows-2 gap-1.5 overflow-x-auto px-4 sm:-mx-6 sm:px-6 md:mx-0 md:grid-flow-row md:auto-cols-auto md:grid-cols-5 md:grid-rows-none md:gap-2 md:overflow-visible md:px-0">
      <button type="button" onClick={() => window.dispatchEvent(new Event("nm:cats"))} className="relative h-[84px] min-w-[96px] overflow-hidden rounded-2xl bg-[#f3f1ea] text-left active:bg-[#e9e6dc] md:hidden">
        <span className="absolute left-3 top-2.5 text-[13.5px] font-medium leading-tight">{T[lang]}</span>
        <svg viewBox="0 0 40 40" className="absolute -bottom-1 right-1.5 h-[46px] w-[46px]" aria-hidden>
          <rect x="1" y="1" width="17" height="17" rx="5" fill="#1f6b4f" />
          <rect x="21" y="1" width="17" height="17" rx="5" fill="#5aa786" />
          <rect x="1" y="21" width="17" height="17" rx="5" fill="#e0a526" />
          <rect x="21" y="21" width="17" height="17" rx="5" fill="#e07b60" />
        </svg>
      </button>
      {items.map((x) => (
        <CatTile key={x.href} item={x} className="h-[84px] w-[128px] md:h-[100px] md:w-auto" />
      ))}
    </div>
  );
}
