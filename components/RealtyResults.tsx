"use client";

import { useRouter } from "next/navigation";
import type { Locale } from "@/lib/i18n/config";
import { RealtyTile, type ListingTile } from "./ListingCard";
import { SortPick, ViewToggle, useView } from "./ListTools";

const T = {
  ru: { fresh: "Сначала новые", cheap: "Сначала дешевле", expensive: "Сначала дороже" },
  en: { fresh: "Newest first", cheap: "Cheapest first", expensive: "Most expensive first" },
  ka: { fresh: "ჯერ ახალი", cheap: "ჯერ იაფი", expensive: "ჯერ ძვირი" },
} as const;

/** Список недвижимости: вид, порядок, подписка и сами объявления. */
export function RealtyResults({ lang, items, sort, hrefs, children, empty }: { lang: Locale; items: ListingTile[]; sort: string; hrefs: Record<string, string>; /** справа от сортировки */ children?: React.ReactNode; empty: React.ReactNode }) {
  const router = useRouter();
  const [view, setView] = useView();
  const rows = view !== "grid";
  return (
    <>
      <div className="mb-3 mt-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 lg:mb-5 lg:mt-0">
        <div className="flex items-center gap-4">
          <ViewToggle lang={lang} view={view} onView={setView} />
          <SortPick lang={lang} value={sort} onPick={(v) => router.push(hrefs[v])} options={[["", T[lang].fresh], ["cheap", T[lang].cheap], ["expensive", T[lang].expensive]]} />
        </div>
        {children}
      </div>
      {items.length ? (
        <div className={`grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 ${rows ? "lg:grid-cols-1 lg:gap-y-8" : ""}`}>
          {items.map((x) => (
            <RealtyTile key={x.id} x={x} lang={lang} row={rows} />
          ))}
        </div>
      ) : (
        empty
      )}
    </>
  );
}
