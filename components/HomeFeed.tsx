"use client";

import Link from "next/link";
import { Fragment, useState } from "react";
import type { PublicBoardItem } from "@/lib/board";
import type { Locale } from "@/lib/i18n/config";
import type { PublicMaster } from "@/lib/types";
import { BoardCard } from "./board/BoardCard";
import { RealtyTile, type ListingTile } from "./ListingCard";
import { MasterCard } from "./MasterCard";
import { RequestBand } from "./RequestBand";

export type FeedItem = { k: "m"; m: PublicMaster } | { k: "b"; i: PublicBoardItem } | { k: "r"; r: ListingTile };
const PAGE = 20;
const T = { ru: "Показать ещё", en: "Show more", ka: "მეტის ნახვა" } as const;

/** Лента главной: специалисты, вещи и недвижимость вперемешку, карточки одинаковые. Когда лента кончилась — ссылки на полные списки. */
export function HomeFeed({ items, lang, requestHref, links }: { items: FeedItem[]; lang: Locale; requestHref: string; links: { href: string; label: string }[] }) {
  const [n, setN] = useState(PAGE);
  return (
    <>
      <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4">
        {items.slice(0, n).map((x, i) => (
          <Fragment key={x.k === "m" ? x.m.id : x.k === "b" ? x.i.id : x.r.id}>
            {i === 12 && <RequestBand lang={lang} href={requestHref} className="col-span-full my-1" />}
            {x.k === "m" ? <MasterCard m={x.m} lang={lang} /> : x.k === "b" ? <BoardCard i={x.i} lang={lang} priority={i < 2} /> : <RealtyTile x={x.r} lang={lang} />}
          </Fragment>
        ))}
      </div>
      {n < items.length ? (
        <button type="button" onClick={() => setN((v) => v + PAGE)} className="btn-ghost mt-7 h-12 w-full">
          {T[lang]}
        </button>
      ) : (
        <div className="mt-7 flex flex-wrap gap-2">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="btn-ghost h-12 grow basis-[220px]">
              {l.label}
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
