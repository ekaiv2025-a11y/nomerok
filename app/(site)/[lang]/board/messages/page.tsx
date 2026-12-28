import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { BoardLogin } from "@/components/board/BoardLogin";
import { MyNav } from "@/components/MyNav";
import { BoardThread } from "@/components/board/BoardThread";
import { ReviewForm } from "@/components/board/ReviewForm";
import { Img } from "@/components/Img";
import { boardPrice } from "@/lib/board";
import { boardUser } from "@/lib/board-auth";
import { boardItemsByIds, chatsOf, messagesOf } from "@/lib/board-db";
import { sideOf } from "@/lib/board-notify";
import { myReview } from "@/lib/board-profile";
import { BT, boardWhen } from "@/lib/board-text";
import { langOf, pageMeta, type LangParams } from "@/lib/i18n/page";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: LangParams): Promise<Metadata> {
  const lang = await langOf(params);
  return { ...pageMeta(lang, "/board/messages", BT[lang].messages), robots: { index: false } };
}

export default async function BoardMessages({ params, searchParams }: LangParams & { searchParams: Promise<{ chat?: string }> }) {
  const lang = await langOf(params);
  const t = BT[lang];
  const sp = await searchParams;
  const who = await boardUser();
  if (!who)
    return (
      <div className="mx-auto max-w-6xl px-4 pb-6 pt-2 sm:px-6 sm:pt-4">
        <MyNav lang={lang} active="messages" />
        <BoardLogin lang={lang} next={`/${lang}/board/messages${sp.chat && /^[0-9a-f-]{36}$/.test(sp.chat) ? `?chat=${sp.chat}` : ""}`} />
      </div>
    );
  const chats = await chatsOf(who.chatId);
  const items = new Map((await boardItemsByIds([...new Set(chats.map((c) => c.item_id))])).map((i) => [i.id, i]));
  const cur = chats.find((c) => c.id === sp.chat) ?? null;
  const messages = cur ? await messagesOf(cur.id) : [];
  const curItem = cur ? items.get(cur.item_id) : null;
  // отзыв — после того как продавец ответил, один раз по объявлению
  const canReview = !!cur && sideOf(cur, who.chatId) === "buyer" && messages.some((m) => m.side === "seller") && !(await myReview(who.chatId, cur.item_id));
  const peer = (c: (typeof chats)[number]) => (sideOf(c, who.chatId) === "buyer" ? c.seller_name || t.sellerDefault : c.buyer_name || t.buyer);
  return (
    <div className="mx-auto max-w-6xl px-4 pb-6 pt-2 sm:px-6 sm:pt-4">
      <div className={cur ? "hidden md:block" : ""}>
        <MyNav lang={lang} active="messages" signed />
      </div>
      <h1 className={`mt-6 text-[26px] font-bold ${cur ? "hidden md:block" : ""}`}>{t.messages}</h1>
      {chats.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-line bg-cream px-5 py-10 text-center text-[15px]">{t.chatsEmpty}</p>
      ) : (
        <div className="mt-4 overflow-hidden rounded-2xl border border-line md:grid md:h-[70dvh] md:grid-cols-[320px_1fr]">
          <ul className={`divide-y divide-line overflow-y-auto md:border-r md:border-line ${cur ? "hidden md:block" : ""}`}>
            {chats.map((c) => {
              const i = items.get(c.item_id);
              const unread = c.id === cur?.id ? 0 : sideOf(c, who.chatId) === "buyer" ? c.buyer_unread : c.seller_unread;
              return (
                <li key={c.id}>
                  <Link href={`/${lang}/board/messages?chat=${c.id}`} aria-current={c.id === cur?.id ? "page" : undefined} className={`flex gap-3 px-3 py-3 hover:bg-cream ${c.id === cur?.id ? "bg-brand-soft" : ""}`}>
                    <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-cream">{i?.photos[0] && <Img src={i.photos[0]} alt="" sizes="56px" className="object-cover" />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[15px] font-semibold">{peer(c)}</span>
                        <span className="shrink-0 text-[11.5px] text-muted">{boardWhen(c.last_at, lang)}</span>
                      </span>
                      <span className="block truncate text-[13px] text-muted">{i?.title}</span>
                      <span className="flex items-center gap-2">
                        <span className={`block min-w-0 flex-1 truncate text-[14px] ${unread ? "font-semibold" : ""}`}>{c.last_text}</span>
                        {unread > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#e0475b] px-1.5 text-[11.5px] font-bold text-white">{unread}</span>}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {cur ? (
            <div className="flex h-[calc(100dvh-120px)] min-h-[420px] flex-col md:h-auto md:min-h-0">
              <div className="flex items-center gap-2 border-b border-line px-3 py-2.5">
                <Link href={`/${lang}/board/messages`} aria-label={t.back} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-cream md:hidden">
                  <ChevronLeft className="h-6 w-6" />
                </Link>
                <Link href={`/${lang}/board/item/${cur.item_id}`} className="min-w-0 flex-1 hover:text-brand">
                  <span className="block truncate text-[15px] font-semibold">{peer(cur)}</span>
                  <span className="block truncate text-[13px] text-muted">
                    {curItem?.title}
                    {curItem ? `, ${boardPrice(curItem, lang)}` : ""}
                  </span>
                </Link>
              </div>
              {canReview && <ReviewForm key={`r${cur.id}`} chat={cur.id} lang={lang} />}
              <BoardThread key={cur.id} id={cur.id} lang={lang} side={sideOf(cur, who.chatId)!} active={curItem?.status === "published"} initial={messages.map(({ id, side, text, created_at }) => ({ id, side, text, created_at }))} />
            </div>
          ) : (
            <p className="hidden items-center justify-center text-[15px] text-muted md:flex">{t.chatPick}</p>
          )}
        </div>
      )}
    </div>
  );
}
