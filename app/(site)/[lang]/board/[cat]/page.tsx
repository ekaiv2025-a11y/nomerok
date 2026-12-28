import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BoardFeed } from "@/components/board/BoardFeed";
import { BOARD_OPEN, catOf, parseFilter } from "@/lib/board";
import { boardCounts } from "@/lib/board-db";
import { CITY_IDS } from "@/lib/cities";
import { langOf, pageMeta } from "@/lib/i18n/page";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ lang: string; cat: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const TITLE = { ru: (x: string) => `${x}: объявления в Грузии`, en: (x: string) => `${x}: ads in Georgia`, ka: (x: string) => `${x}: განცხადებები საქართველოში` } as const;

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const lang = await langOf(params);
  const c = catOf((await params).cat);
  if (!c) return { robots: { index: false } };
  // пустая рубрика в поиск не идёт
  const n = BOARD_OPEN ? ((await boardCounts().catch(() => ({}) as Record<string, number>))[c.id] ?? 0) : 0;
  return { ...pageMeta(lang, `/board/${c.id}`, TITLE[lang](c.label[lang])), ...(n < 3 ? { robots: { index: false, follow: true } } : {}) };
}

export default async function BoardCat({ params, searchParams }: P) {
  const lang = await langOf(params);
  const c = catOf((await params).cat);
  if (!c) notFound();
  const sp = await searchParams;
  return <BoardFeed lang={lang} f={parseFilter(sp, CITY_IDS, c.id)} demo={!BOARD_OPEN && sp.demo === "1"} />;
}
