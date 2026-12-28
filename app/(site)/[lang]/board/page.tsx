import type { Metadata } from "next";
import { BoardFeed } from "@/components/board/BoardFeed";
import { BOARD_OPEN, parseFilter } from "@/lib/board";
import { boardIndexable } from "@/lib/board-db";
import { BT } from "@/lib/board-text";
import { CITY_IDS } from "@/lib/cities";
import { langOf, pageMeta, type LangParams } from "@/lib/i18n/page";

export const dynamic = "force-dynamic";
type SP = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ params }: LangParams): Promise<Metadata> {
  const lang = await langOf(params);
  return { ...pageMeta(lang, "/board", BT[lang].metaTitle, BT[lang].metaDesc), ...((await boardIndexable()) ? {} : { robots: { index: false, follow: true } }) };
}

export default async function BoardHome({ params, searchParams }: LangParams & { searchParams: SP }) {
  const lang = await langOf(params);
  const sp = await searchParams;
  return <BoardFeed lang={lang} f={parseFilter(sp, CITY_IDS)} demo={!BOARD_OPEN && sp.demo === "1"} />;
}
