import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { ChevronRight, MapPin, ShieldCheck, Truck } from "lucide-react";
import { BoardGrid } from "@/components/board/BoardCard";
import { BoardContact } from "@/components/board/BoardContact";
import { BoardFav } from "@/components/board/BoardFav";
import { BoardGallery } from "@/components/board/BoardGallery";
import { SiteSearch } from "@/components/SiteSearch";
import { BoardReport } from "@/components/board/BoardReport";
import { SellerFace } from "@/components/board/SellerFace";
import { ShareButton } from "@/components/ShareButton";
import { BOARD_OPEN, attrRows, boardMoney, boardPrice, catOf, publicItem, subOf } from "@/lib/board";
import { boardUser } from "@/lib/board-auth";
import { boardIndexable, boardOfSeller, countBoard, getBoardItem, listBoard } from "@/lib/board-db";
import { BOARD_DEMO } from "@/lib/board-demo";
import { profileOf, ratingOf, reviewsOf } from "@/lib/board-profile";
import { BT, boardDay, boardWhen } from "@/lib/board-text";
import { cityLabel } from "@/lib/cities";
import { langOf, pageMeta } from "@/lib/i18n/page";
import { visitorId } from "@/lib/request-info";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ lang: string; id: string }>; searchParams: Promise<{ demo?: string }> };

const load = async (id: string) => (BOARD_OPEN ? null : (BOARD_DEMO.find((x) => x.id === id) ?? null)) ?? (await getBoardItem(id));
const visible = (s: string) => s === "published" || s === "sold" || s === "archived";

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const lang = await langOf(params);
  const i = await load((await params).id);
  if (!i || !visible(i.status)) return { robots: { index: false } };
  const base = pageMeta(lang, `/board/item/${i.id}`, `${i.title}: ${boardPrice(i, lang)}, ${cityLabel(i.city, lang)}`, (i.description ?? "").replace(/\s+/g, " ").slice(0, 160));
  return {
    ...base,
    openGraph: { ...base.openGraph, images: i.photos[0]?.startsWith("http") ? [i.photos[0]] : undefined },
    // пока раздел не открыт, и у снятых или совсем коротких объявлений — не в поиск
    ...(i.status !== "published" || (i.description?.length ?? 0) < 120 || !(await boardIndexable()) ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function BoardItemPage({ params }: P) {
  const lang = await langOf(params);
  const t = BT[lang];
  const i = await load((await params).id);
  if (!i) notFound();
  const me = i.demo ? null : await boardUser();
  const own = !!me && me.chatId === i.owner_chat_id;
  if (!visible(i.status) && !own) notFound();
  const cat = catOf(i.cat)!;
  const sub = subOf(i.cat, i.sub);
  const [sameSeller, sameSub, seller, reviews] = i.demo
    ? [[], { items: BOARD_DEMO.filter((x) => x.cat === i.cat && x.id !== i.id), total: 0 }, null, []]
    : await Promise.all([boardOfSeller(i.seller_key).catch(() => []), listBoard({ cat: i.cat, sub: i.sub }, 9).catch(() => ({ items: [], total: 0 })), profileOf(i.owner_chat_id), reviewsOf(i.owner_chat_id)]);
  const rating = ratingOf(reviews);
  const since = i.demo ? undefined : [seller?.created_at, i.created_at, ...sameSeller.map((x) => x.created_at)].filter((x): x is string => !!x).sort()[0];
  const similar = sameSub.items.filter((x) => x.id !== i.id).slice(0, 8);
  const rows = attrRows(i, lang);
  const job = i.cat === "jobs";
  const live = i.status === "published";
  if (live && !own && !i.demo && rateLimit(`bview:${await visitorId()}:${i.id}`, 1, 6 * 3600_000)) after(() => countBoard(i.id, "views").catch(() => null));
  const name = i.contact_name || t.sellerDefault;
  const flags = [i.haggle && t.haggle, i.swap && t.swap].filter(Boolean) as string[];
  const ld = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: i.title,
    description: i.description ?? undefined,
    image: i.photos.filter((p) => p.startsWith("http")).slice(0, 5),
    offers: { "@type": "Offer", price: i.price_kind === "free" ? 0 : i.price, priceCurrency: i.currency, availability: "https://schema.org/InStock", ...(i.condition ? { itemCondition: `https://schema.org/${i.condition === "new" ? "New" : "Used"}Condition` } : {}) },
  };
  const crumb = "hover:text-ink";
  const aside = (
    <div className="space-y-4">
      <div>
        <p className="flex flex-wrap items-baseline gap-x-3">
          <span className={`text-[28px] font-bold leading-tight ${i.price_kind === "free" ? "text-brand" : ""}`}>{boardPrice(i, lang)}</span>
          {i.old_price != null && i.price != null && i.old_price > i.price && <s className="text-[16px] text-muted">{boardMoney(i.old_price, i.currency)}</s>}
        </p>
        {flags.length > 0 && <p className="mt-1 text-[14px] text-muted">{flags.join(". ")}</p>}
      </div>
      {live && !own && !i.demo && <BoardContact id={i.id} lang={lang} mode={i.contact_mode} job={job} />}
      {i.demo && (
        <div className="space-y-2">
          <span className="btn-primary h-12 w-full cursor-default">{t.showPhone}</span>
          <span className="btn-ghost h-12 w-full cursor-default">{job ? t.writeJob : t.write}</span>
          <p className="text-[13px] text-muted">Это пример: кнопки заработают в настоящих объявлениях.</p>
        </div>
      )}
      {own && (
        <p className="rounded-xl bg-cream p-3 text-[14px]">
          {live ? t.own : t.onReview}{" "}
          <Link href={`/${lang}/board/my`} className="font-semibold text-brand underline">
            {t.my}
          </Link>
        </p>
      )}
      {!i.demo && (
        <div className="flex gap-2">
          <BoardFav id={i.id} lang={lang} inline />
          <ShareButton title={i.title} label={t.share} done={t.copied} className="btn-ghost h-11 px-4 text-[14px]" />
        </div>
      )}
      <div className="rounded-2xl border border-line p-4">
        <SellerFace lang={lang} name={name} photo={seller?.photo} type={i.seller_type} rating={rating} phoneOk={!!seller?.phone_verified_at} since={since ? boardDay(since, lang) : undefined} />
        {!i.demo && (
          <Link href={`/${lang}/board/seller/${i.seller_key}`} className="mt-3 inline-block text-[14px] font-semibold text-brand hover:underline">
            {sameSeller.length > 1 ? t.otherOfSeller(sameSeller.length) : t.sellerPage}
          </Link>
        )}
      </div>
      {!job && (
        <div className="rounded-2xl bg-[#fdf6e6] p-4">
          <p className="flex items-center gap-2 text-[14.5px] font-bold">
            <ShieldCheck className="h-5 w-5 text-accent" /> {t.safetyTitle}
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[13.5px] leading-snug text-[#5a4410]">
            {t.safety.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
  return (
    <div className="mx-auto max-w-6xl px-4 pb-28 pt-5 sm:px-6 sm:pt-7 lg:pb-10">
      {live && !i.demo && !job && i.price_kind !== "ask" && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />}
      <SiteSearch lang={lang} />
      <nav className="mt-4 flex flex-wrap items-center gap-1 text-[13.5px] text-muted" aria-label="breadcrumbs">
        <Link href={`/${lang}/board`} className={crumb}>
          {t.title}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link href={`/${lang}/board/${cat.id}`} className={crumb}>
          {cat.label[lang]}
        </Link>
        {sub && (
          <>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link href={`/${lang}/board/${cat.id}/${sub.id}`} className={crumb}>
              {sub.label[lang]}
            </Link>
          </>
        )}
      </nav>
      {!live && visible(i.status) && <p className="mt-4 rounded-xl bg-[#fdf6e6] p-3 text-[15px] font-semibold">{i.status === "sold" ? t.sold : t.archived}</p>}
      {/* Телефон: фото → цена и связь → подробности. Компьютер: цена и связь справа, рядом с фото и описанием */}
      <div className="mt-4 grid gap-x-8 gap-y-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr]">
        <div className="min-w-0">
          {i.photos.length > 0 && <BoardGallery photos={i.photos} title={i.title} />}
          <h1 className={`${i.photos.length ? "mt-4" : ""} text-[23px] font-bold leading-tight [overflow-wrap:anywhere] sm:text-[28px]`}>{i.title}</h1>
        </div>
        <aside className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="lg:sticky lg:top-20">{aside}</div>
        </aside>
        <div className="min-w-0 lg:col-start-1">
          {rows.length > 0 && (
            <section>
              <h2 className="text-[19px] font-bold">{t.params}</h2>
              <dl className="mt-2 grid gap-x-8 sm:grid-cols-2">
                {rows.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 border-b border-line py-2 text-[15px]">
                    <dt className="text-muted">{k}</dt>
                    <dd className="text-right font-medium [overflow-wrap:anywhere]">{v}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          {i.description && (
            <section className="mt-6">
              <h2 className="text-[19px] font-bold">{t.desc}</h2>
              <p className="mt-2 max-w-[68ch] whitespace-pre-line text-[16px] leading-relaxed text-[#3a3935] [overflow-wrap:anywhere]">{i.description}</p>
            </section>
          )}
          <section className="mt-6">
            <h2 className="text-[19px] font-bold">{t.where}</h2>
            <p className="mt-2 flex items-center gap-2 text-[15px]">
              <MapPin className="h-5 w-5 shrink-0 text-brand" strokeWidth={1.75} /> {[cityLabel(i.city, lang), i.district].filter(Boolean).join(", ")}
            </p>
            {i.ship && (
              <p className="mt-1.5 flex items-center gap-2 text-[15px]">
                <Truck className="h-5 w-5 shrink-0 text-brand" strokeWidth={1.75} /> {t.ship}
              </p>
            )}
          </section>
          <p className="mt-6 text-[13.5px] text-muted">
            № {i.id.slice(0, 8).toUpperCase()}. {t.posted}: {boardWhen(i.published_at ?? i.created_at, lang)}. {t.views(i.views)}
          </p>
          {!own && !i.demo && (
            <div className="mt-3">
              <BoardReport id={i.id} lang={lang} />
            </div>
          )}
        </div>
      </div>
      {similar.length > 0 && (
        <section className="mt-12 border-t border-line pt-6">
          <h2 className="mb-4 text-[21px] font-bold">{t.similar}</h2>
          <BoardGrid items={similar.map((x) => (x.demo ? x : publicItem(x)))} lang={lang} wide />
        </section>
      )}
    </div>
  );
}
