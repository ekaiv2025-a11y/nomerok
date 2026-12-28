import type { Metadata } from "next";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { BoardEditor } from "@/components/board/BoardEditor";
import { BoardLogin, BoardPhone } from "@/components/board/BoardLogin";
import { BoardNav } from "@/components/board/BoardNav";
import { ConfirmSubmit } from "@/components/board/ConfirmSubmit";
import { SellerFace } from "@/components/board/SellerFace";
import { Img } from "@/components/Img";
import { boardHref, boardPrice, subOf, type BoardItem } from "@/lib/board";
import { boardMe, phoneReady } from "@/lib/board-auth";
import { boardAlerts, boardOfOwner, nextBump } from "@/lib/board-db";
import { ratingOf, reviewsOf } from "@/lib/board-profile";
import { BT, boardDay } from "@/lib/board-text";
import { langOf, pageMeta, type LangParams } from "@/lib/i18n/page";
import { PA } from "@/lib/phone-text";
import { boardAction } from "./actions";

export const dynamic = "force-dynamic";
type SP = { edit?: string; saved?: string; tab?: string };

export async function generateMetadata({ params }: LangParams): Promise<Metadata> {
  const lang = await langOf(params);
  return { ...pageMeta(lang, "/board/my", BT[lang].my), robots: { index: false } };
}

const TAB: Record<BoardItem["status"], "active" | "closed" | "draft"> = { published: "active", pending: "active", hidden: "active", archived: "closed", sold: "closed", draft: "draft" };

export default async function BoardMy({ params, searchParams }: LangParams & { searchParams: Promise<SP> }) {
  const lang = await langOf(params);
  const t = BT[lang];
  const sp = await searchParams;
  const who = await boardMe();
  const wrap = (children: React.ReactNode) => (
    <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-7">
      <BoardNav lang={lang} active="my" />
      <div className="max-w-3xl">{children}</div>
    </div>
  );
  if (!who) return wrap(<BoardLogin lang={lang} next={`/${lang}/board/my${sp.edit && /^[0-9a-f-]{36}$/.test(sp.edit) ? `?edit=${sp.edit}` : ""}`} />);
  const [list, searches, reviews] = await Promise.all([boardOfOwner(who.chatId), boardAlerts(who.chatId), reviewsOf(who.chatId)]);
  const p = who.profile;

  const edit = sp.edit ? list.find((i) => i.id === sp.edit) : null;
  if (edit && !phoneReady(p)) return wrap(<BoardPhone lang={lang} next={`/${lang}/board/my?edit=${edit.id}`} />);
  if (edit && phoneReady(p))
    return wrap(
      <>
        <h1 className="mb-6 mt-6 text-[26px] font-bold">{t.editTitle}</h1>
        <BoardEditor lang={lang} initial={edit} start={{ cat: edit.cat, sub: edit.sub, city: edit.city }} contact={{ name: who.name, phone: p.phone }} />
      </>,
    );

  const tab = sp.tab === "closed" || sp.tab === "draft" ? sp.tab : "active";
  const shown = list.filter((i) => TAB[i.status] === tab);
  const small = "btn h-9 border border-line bg-white px-3.5 text-[13.5px] hover:border-ink";
  const form = (i: { id: string }, act: string, button: React.ReactNode, key?: string) => (
    <form action={boardAction} key={key ?? act}>
      <input type="hidden" name="id" value={i.id} />
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="act" value={act} />
      {button}
    </form>
  );
  const color: Record<BoardItem["status"], string> = { published: "text-brand", pending: "text-[#8a6410]", hidden: "text-danger", archived: "text-muted", sold: "text-muted", draft: "text-muted" };
  return wrap(
    <>
      <div className="mt-6 flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-line p-4">
        <SellerFace lang={lang} name={who.name || t.sellerDefault} photo={p?.photo} type={p?.seller_type ?? "private"} rating={ratingOf(reviews)} phoneOk={phoneReady(p)} />
        <Link href={`/${lang}/board/profile`} className={small}>
          {PA[lang].settings}
        </Link>
      </div>
      {who.chatId < 0 && !p?.notify_chat_id && (
        <p className="mt-3 rounded-xl bg-[#fdf6e6] p-3 text-[14.5px] text-[#5a4410]">
          {PA[lang].notifyNone}{" "}
          <Link href={`/${lang}/board/profile`} className="font-semibold underline">
            {PA[lang].tgConnect}
          </Link>
        </p>
      )}
      <h1 className="mt-6 text-[26px] font-bold">{t.my}</h1>
      {sp.saved && (
        <p className="mt-3 rounded-xl bg-brand-soft p-3 text-[14.5px] text-brand-dark" role="status">
          {sp.saved === "pending" ? t.mySent : t.mySaved}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {(["active", "closed", "draft"] as const).map((k) => {
          const n = list.filter((i) => TAB[i.status] === k).length;
          return (
            <Link key={k} href={`/${lang}/board/my${k === "active" ? "" : `?tab=${k}`}`} aria-current={tab === k ? "page" : undefined} className={`rounded-full border px-4 py-2 text-[14px] font-medium ${tab === k ? "border-brand bg-brand text-white" : "border-line hover:border-brand"}`}>
              {t.tabs[k]}
              {n > 0 && <span className="ml-1.5 opacity-60">{n}</span>}
            </Link>
          );
        })}
      </div>
      <div className="mt-4 divide-y divide-line">
        {shown.length === 0 && (
          <div className="rounded-2xl border border-dashed border-line bg-cream px-5 py-10 text-center">
            <p className="text-[15px]">{t.myEmpty}</p>
            {tab === "active" && (
              <Link href={`/${lang}/board/new`} className="btn-primary mt-4">
                {t.add}
              </Link>
            )}
          </div>
        )}
        {shown.map((i) => {
          const live = i.status === "published";
          const canBump = live && nextBump(i) <= Date.now();
          return (
            <article key={i.id} className="py-4 first:pt-0">
              <div className="flex gap-3">
                <Link href={live || i.status === "pending" ? `/${lang}/board/item/${i.id}` : `/${lang}/board/my?edit=${i.id}`} className="relative h-24 w-28 shrink-0 overflow-hidden rounded-xl bg-cream sm:w-32">
                  {i.photos[0] && <Img src={i.photos[0]} alt="" sizes="128px" className="object-cover" />}
                </Link>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-[16px] font-semibold leading-snug [overflow-wrap:anywhere]">{i.title}</p>
                  <p className="mt-0.5 text-[15px] font-bold">{boardPrice(i, lang)}</p>
                  <p className="mt-0.5 text-[13px] text-muted">
                    <span className={`font-semibold ${color[i.status]}`}>{t.status[i.status]}</span>
                    {live && i.expires_at ? `, ${t.until(boardDay(i.expires_at, lang))}` : ""}
                    <span className="block">{live || i.published_at ? t.stats(i.views, i.contacts) : subOf(i.cat, i.sub)?.label[lang]}</span>
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {(i.status === "archived" || i.status === "sold") && form(i, "renew", <button className="btn-primary h-9 px-4 text-[13.5px]">{t.renew}</button>)}
                {canBump && form(i, "bump", <button className="btn-primary h-9 px-4 text-[13.5px]">{t.bump}</button>)}
                {live && i.expire_warned_at && form(i, "extend", <button className={small}>{t.extend}</button>)}
                <Link href={`/${lang}/board/my?edit=${i.id}`} className={small}>
                  {t.edit}
                </Link>
                {live && (
                  <details className="group relative">
                    <summary className={`${small} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>{t.close}</summary>
                    <div className="absolute left-0 top-full z-20 mt-1 w-60 rounded-2xl border border-line bg-white p-1.5 shadow-lg">
                      {(
                        [
                          ["close:here", t.closeSold],
                          ["close:elsewhere", t.closeElse],
                          ["close:changed", t.closeChanged],
                        ] as const
                      ).map(([a, label]) => form(i, a, <button className="w-full rounded-xl px-3 py-2.5 text-left text-[14.5px] hover:bg-cream">{label}</button>))}
                    </div>
                  </details>
                )}
                {!live && form(i, "delete", <ConfirmSubmit label={t.del} ask={t.delSure} className={small} />)}
                {live && !canBump && <span className="text-[13px] text-muted">{t.bumpAt(boardDay(nextBump(i), lang))}</span>}
              </div>
            </article>
          );
        })}
      </div>
      {searches.length > 0 && (
        <section className="mt-10">
          <h2 className="text-[19px] font-bold">{t.searches}</h2>
          <ul className="mt-2 divide-y divide-line">
            {searches.map((a) => (
              <li key={a.id} className="flex items-center gap-3 py-2.5">
                <Link href={boardHref(lang, a.query)} className="min-w-0 flex-1 text-[15px] hover:text-brand">
                  {a.label}
                </Link>
                {form(
                  a,
                  "unsearch",
                  <button aria-label={t.del} title={t.del} className="flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-cream hover:text-danger">
                    <Trash2 className="h-4 w-4" />
                  </button>,
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>,
  );
}
