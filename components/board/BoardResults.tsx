"use client";

import { useRouter } from "next/navigation";
import type { PublicBoardItem } from "@/lib/board";
import { BT } from "@/lib/board-text";
import type { Locale } from "@/lib/i18n/config";
import { SortPick, ViewToggle, useView } from "../ListTools";
import { BoardGrid, type SellerRating } from "./BoardCard";
import { SaveSearch } from "./SaveSearch";

/** Список объявлений рубрики: вид, порядок, «Сообщать о новых» и сами объявления. */
export function BoardResults({ lang, items, ratings, sort, hrefs, save, empty }: { lang: Locale; items: PublicBoardItem[]; ratings: Record<string, SellerRating>; sort: string; hrefs: Record<string, string>; save: { cat?: string; sub?: string; qs: string } | null; empty: React.ReactNode }) {
  const t = BT[lang];
  const router = useRouter();
  const [view, setView] = useView();
  return (
    <>
      <div className="mb-3 mt-1.5 flex items-center justify-between gap-3 lg:mb-5 lg:mt-0">
        <div className="flex items-center gap-4">
          <ViewToggle lang={lang} view={view} onView={setView} />
          <SortPick lang={lang} value={sort} onPick={(v) => router.push(hrefs[v])} options={[["", t.sortNew], ["cheap", t.sortCheap], ["expensive", t.sortExp]]} />
        </div>
        {save && <SaveSearch key={`${save.cat}${save.sub}${save.qs}`} lang={lang} {...save} />}
      </div>
      {items.length ? <BoardGrid items={items} lang={lang} rows={view !== "grid"} ratings={ratings} /> : empty}
    </>
  );
}
