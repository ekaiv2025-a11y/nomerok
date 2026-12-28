import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BoardFeed } from "@/components/board/BoardFeed";
import { BOARD_OPEN, parseFilter, subOf } from "@/lib/board";
import { boardCounts } from "@/lib/board-db";
import { CITY_IDS } from "@/lib/cities";
import { langOf, pageMeta } from "@/lib/i18n/page";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ lang: string; cat: string; sub: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const TITLE = { ru: (x: string) => `${x}: объявления в Грузии`, en: (x: string) => `${x}: ads in Georgia`, ka: (x: string) => `${x}: განცხადებები საქართველოში` } as const;

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const lang = await langOf(params);
  const { cat, sub } = await params;
  const s = subOf(cat, sub);
  if (!s) return { robots: { index: false } };
  const n = BOARD_OPEN ? ((await boardCounts().catch(() => ({}) as Record<string, number>))[`${cat}/${sub}`] ?? 0) : 0;
  return { ...pageMeta(lang, `/board/${cat}/${sub}`, TITLE[lang](s.label[lang])), ...(n < 3 ? { robots: { index: false, follow: true } } : {}) };
}

export default async function BoardSub({ params, searchParams }: P) {
  const lang = await langOf(params);
  const { cat, sub } = await params;
  if (!subOf(cat, sub)) notFound();
  const sp = await searchParams;
  return <BoardFeed lang={lang} f={parseFilter(sp, CITY_IDS, cat, sub)} demo={!BOARD_OPEN && sp.demo === "1"} />;
}
