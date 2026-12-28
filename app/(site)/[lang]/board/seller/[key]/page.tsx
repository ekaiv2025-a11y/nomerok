import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BoardGrid } from "@/components/board/BoardCard";
import { BoardNav } from "@/components/board/BoardNav";
import { SELLER, publicItem } from "@/lib/board";
import { boardOfSeller } from "@/lib/board-db";
import { BT } from "@/lib/board-text";
import { langOf } from "@/lib/i18n/page";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ lang: string; key: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const lang = await langOf(params);
  const i = (await boardOfSeller((await params).key))[0];
  return { title: BT[lang].sellerTitle(i?.contact_name || BT[lang].sellerDefault), robots: { index: false, follow: true } };
}

/** Все объявления одного продавца. */
export default async function BoardSeller({ params }: P) {
  const lang = await langOf(params);
  const t = BT[lang];
  const items = await boardOfSeller((await params).key);
  if (!items.length) notFound();
  return (
    <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-7">
      <BoardNav lang={lang} />
      <h1 className="mt-6 text-[26px] font-bold [overflow-wrap:anywhere]">{t.sellerTitle(items[0].contact_name || t.sellerDefault)}</h1>
      <p className="mt-1 text-[15px] text-muted">
        {SELLER[items[0].seller_type][lang]}, {t.found(items.length).toLowerCase()}
      </p>
      <div className="mt-5">
        <BoardGrid items={items.map(publicItem)} lang={lang} wide />
      </div>
    </div>
  );
}
