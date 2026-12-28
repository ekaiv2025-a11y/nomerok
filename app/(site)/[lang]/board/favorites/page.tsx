import type { Metadata } from "next";
import { BoardFavs } from "@/components/board/BoardFavs";
import { BoardNav } from "@/components/board/BoardNav";
import { BT } from "@/lib/board-text";
import { langOf, pageMeta, type LangParams } from "@/lib/i18n/page";

export async function generateMetadata({ params }: LangParams): Promise<Metadata> {
  const lang = await langOf(params);
  return { ...pageMeta(lang, "/board/favorites", BT[lang].fav), robots: { index: false } };
}

export default async function BoardFavorites({ params }: LangParams) {
  const lang = await langOf(params);
  return (
    <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-7">
      <BoardNav lang={lang} active="fav" />
      <h1 className="mt-6 text-[26px] font-bold">{BT[lang].fav}</h1>
      <BoardFavs lang={lang} />
    </div>
  );
}
