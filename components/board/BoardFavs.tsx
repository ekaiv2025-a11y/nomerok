"use client";

import { useEffect, useState } from "react";
import type { PublicBoardItem } from "@/lib/board";
import { BT } from "@/lib/board-text";
import type { Locale } from "@/lib/i18n/config";
import { BoardGrid } from "./BoardCard";
import { readBoardFavs } from "./BoardFav";

/** Избранное из этого браузера. */
export function BoardFavs({ lang }: { lang: Locale }) {
  const [items, setItems] = useState<PublicBoardItem[] | null>(null);
  useEffect(() => {
    const ids = readBoardFavs();
    fetch(`/api/board/items?ids=${ids.join(",")}`)
      .then((r) => r.json())
      .then((d) => setItems(d.items ?? []))
      .catch(() => setItems([]));
  }, []);
  if (!items) return <div className="mt-6 h-40" aria-busy="true" />;
  if (!items.length) return <p className="mt-4 rounded-2xl border border-dashed border-line bg-cream px-5 py-10 text-center text-[15px]">{BT[lang].favEmpty}</p>;
  return (
    <div className="mt-5">
      <BoardGrid items={items} lang={lang} wide />
    </div>
  );
}
