import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BoardGrid } from "@/components/board/BoardCard";
import { SiteSearch } from "@/components/SiteSearch";
import { ReviewList } from "@/components/board/ReviewList";
import { SellerFace } from "@/components/board/SellerFace";
import { publicItem } from "@/lib/board";
import { boardOfOwner, boardOfSeller } from "@/lib/board-db";
import { profileByKey, publicReview, ratingOf, reviewsOf } from "@/lib/board-profile";
import { BT, boardDay } from "@/lib/board-text";
import { langOf } from "@/lib/i18n/page";
import { PA } from "@/lib/phone-text";
import Link from "next/link";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ lang: string; key: string }>; searchParams: Promise<{ tab?: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const lang = await langOf(params);
  const { key } = await params;
  const name = (await profileByKey(key))?.name || (await boardOfSeller(key))[0]?.contact_name;
  return { title: BT[lang].sellerTitle(name || BT[lang].sellerDefault), robots: { index: false, follow: true } };
}

/** Страница продавца: рейтинг, объявления, отзывы. */
export default async function BoardSeller({ params, searchParams }: P) {
  const lang = await langOf(params);
  const t = BT[lang];
  const { key } = await params;
  const p = await profileByKey(key);
  const items = await boardOfSeller(key);
  if (!p && !items.length) notFound();
  const owner = p?.chat_id ?? items[0].owner_chat_id;
  const [reviews, all] = await Promise.all([reviewsOf(owner), boardOfOwner(owner)]);
  const sold = all.filter((i) => i.status === "sold");
  const done = (await searchParams).tab === "done";
  const shown = done ? sold : items;
  const since = [p?.created_at, ...all.map((i) => i.created_at)].filter((x): x is string => !!x).sort()[0];
  const tab = (on: boolean, href: string, label: string, n: number) => (
    <Link href={href} aria-current={on ? "page" : undefined} className={`rounded-full border px-4 py-2 text-[14px] font-medium ${on ? "border-brand bg-brand text-white" : "border-line hover:border-brand"}`}>
      {label} <span className="ml-0.5 opacity-60">{n}</span>
    </Link>
  );
  return (
    <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-7">
      <SiteSearch lang={lang} />
      <div className="mt-6">
        <SellerFace lang={lang} name={p?.name || items[0]?.contact_name || t.sellerDefault} photo={p?.photo} type={p?.seller_type ?? items[0]?.seller_type ?? "private"} rating={ratingOf(reviews)} phoneOk={!!p?.phone_verified_at} since={since ? boardDay(since, lang) : undefined} big h1 />
      </div>
      <div className="mt-6 flex gap-2">
        {tab(!done, `/${lang}/board/seller/${key}`, PA[lang].active, items.length)}
        {sold.length > 0 && tab(done, `/${lang}/board/seller/${key}?tab=done`, PA[lang].done, sold.length)}
      </div>
      <div className="mt-5">{shown.length ? <BoardGrid items={shown.map(publicItem)} lang={lang} wide /> : <p className="text-[15px] text-muted">{t.found(0)}</p>}</div>
      <section className="mt-10 max-w-3xl border-t border-line pt-6">
        <h2 className="text-[21px] font-bold">{PA[lang].reviews}</h2>
        <ReviewList list={reviews.map(publicReview)} lang={lang} />
        <p className="mt-3 text-[13.5px] text-muted">{PA[lang].reviewWhen}</p>
      </section>
    </div>
  );
}
