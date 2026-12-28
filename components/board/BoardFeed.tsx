import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { BOARD_CATS, BOARD_PAGE, boardHref, catOf, nf, publicItem, subOf, type BoardFilter } from "@/lib/board";
import { boardCounts, listBoard } from "@/lib/board-db";
import { BT } from "@/lib/board-text";
import { BOARD_DEMO, demoFeed } from "@/lib/board-demo";
import { cityIn } from "@/lib/cities";
import type { Locale } from "@/lib/i18n/config";
import { BoardGrid } from "./BoardCard";
import { BoardFilters, BoardSearch, BoardSort } from "./BoardFilters";
import { BoardIcon } from "./BoardIcon";
import { BoardNav } from "./BoardNav";
import { SaveSearch } from "./SaveSearch";

/** Лента доски: главная раздела, рубрика или подрубрика — с поиском и фильтрами. */
export async function BoardFeed({ lang, f, demo }: { lang: Locale; f: BoardFilter; demo: boolean }) {
  const t = BT[lang];
  const cat = catOf(f.cat);
  const sub = subOf(f.cat, f.sub);
  const base: BoardFilter = { cat: f.cat, sub: f.sub };
  const { page: _pg, sort: _s, cat: _c, sub: _sb, city: _ct, q: _q, attrs, ...rest } = f;
  void _pg; void _s; void _c; void _sb; void _ct; void _q;
  const active = Object.values(rest).filter((v) => v != null && v !== false).length + Object.keys(attrs ?? {}).length;
  const home = !cat && !f.q && !active;
  const [{ items, total }, counts] = demo ? demoFeed(f) : await Promise.all([listBoard(f), boardCounts(f.city)]);
  const page = f.page ?? 1;
  const pages = Math.max(1, Math.ceil(total / BOARD_PAGE));
  const d = (u: string) => (demo ? `${u}${u.includes("?") ? "&" : "?"}demo=1` : u);
  const action = boardHref(lang, base);
  const qs = boardHref(lang, { ...f, page: 1, sort: undefined }).split("?")[1] ?? "";
  const h1 = f.q ? `«${f.q}»` : sub ? sub.label[lang] : cat ? cat.label[lang] : active ? t.title : t.fresh;
  const tile = "flex min-h-[56px] items-center gap-2.5 rounded-2xl bg-cream px-3 py-2.5 text-[13.5px] font-semibold leading-tight transition hover:bg-brand-soft sm:min-h-[64px] sm:gap-3 sm:px-3.5 sm:py-3 sm:text-[14.5px]";
  const pager = (p: number, label: string) => (
    <Link href={d(boardHref(lang, f, { page: p }))} className="btn-ghost h-11 px-6" rel={p > page ? "next" : "prev"}>
      {label}
    </Link>
  );
  const grid = items.length ? (
    <BoardGrid items={items.map((i) => (BOARD_DEMO.includes(i) ? i : publicItem(i)))} lang={lang} wide={home} />
  ) : (
    <div className="rounded-2xl border border-dashed border-line bg-cream px-5 py-10 text-center">
      <p className="text-[17px] font-bold">{home || (!active && !f.q && !f.city) ? t.emptyBoard : t.emptyTitle}</p>
      {(active > 0 || f.q || f.city) && <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-muted">{t.emptyText}</p>}
      <Link href={`/${lang}/board/new${f.cat ? `?cat=${f.cat}${f.sub ? `&sub=${f.sub}` : ""}` : ""}`} className="btn-primary mt-5">
        {t.add}
      </Link>
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-7">
      <BoardNav lang={lang} />
      <div className="mt-4">
        <BoardSearch lang={lang} f={f} action={action} />
      </div>

      {home && (
        <>
          <p className="mt-4 text-[15px] text-muted">{t.lead}</p>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
            {BOARD_CATS.map((c) => (
              <Link key={c.id} href={d(boardHref(lang, { cat: c.id, city: f.city }))} className={tile}>
                <BoardIcon name={c.icon} className="h-7 w-7 shrink-0 text-brand" />
                <span className="min-w-0">
                  {c.label[lang]}
                  {counts[c.id] ? <span className="block text-[12.5px] font-normal text-muted">{nf(counts[c.id])}</span> : null}
                </span>
              </Link>
            ))}
            {/* Недвижимость и услуги — готовые разделы сайта, на доске их не дублируем */}
            <Link href={`/${lang}/realty`} className={tile}>
              <BoardIcon name="building" className="h-7 w-7 shrink-0 text-brand" />
              {t.realty}
            </Link>
            <Link href={`/${lang}${f.city ? `?city=${f.city}` : "?city=all"}#masters`} className={tile}>
              <BoardIcon name="wrench" className="h-7 w-7 shrink-0 text-brand" />
              {t.services}
            </Link>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {(
              [
                [{ free: true }, t.freebies],
                [{ ship: true }, t.withShip],
              ] as [BoardFilter, string][]
            ).map(([x, label]) => (
              <Link key={label} href={d(boardHref(lang, { ...x, city: f.city }))} className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-white px-4 text-[14px] font-medium hover:border-brand">
                {x.free && <BoardIcon name="gift" className="h-4 w-4 text-brand" />}
                {label}
              </Link>
            ))}
          </div>
        </>
      )}

      {cat && (
        <>
          <nav className="mt-4 flex flex-wrap items-center gap-1 text-[13.5px] text-muted" aria-label="breadcrumbs">
            <Link href={d(boardHref(lang, { city: f.city }))} className="hover:text-ink">
              {t.title}
            </Link>
            {sub && (
              <>
                <ChevronRight className="h-3.5 w-3.5" />
                <Link href={d(boardHref(lang, { cat: cat.id, city: f.city }))} className="hover:text-ink">
                  {cat.label[lang]}
                </Link>
              </>
            )}
          </nav>
        </>
      )}

      <div className={`mt-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 ${home ? "sm:mt-8" : ""}`}>
        <h1 className="text-[24px] font-bold leading-tight sm:text-[28px]">
          {h1} {f.city ? <span className="text-muted">{cityIn(f.city, lang)}</span> : null}
        </h1>
        {!home && (
          <div className="flex flex-wrap items-center gap-2">
            {!demo && <SaveSearch key={`${f.cat}${f.sub}${qs}`} lang={lang} cat={f.cat} sub={f.sub} qs={qs} />}
            <BoardSort lang={lang} value={f.sort ?? ""} hrefs={{ "": d(boardHref(lang, f, { sort: undefined, page: 1 })), cheap: d(boardHref(lang, f, { sort: "cheap", page: 1 })), expensive: d(boardHref(lang, f, { sort: "expensive", page: 1 })) }} />
          </div>
        )}
      </div>

      {cat && (
        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          <Link href={d(boardHref(lang, { cat: cat.id, city: f.city, q: f.q }))} aria-current={!sub ? "page" : undefined} className={`whitespace-nowrap rounded-full border px-3.5 py-2 text-[14px] font-medium ${!sub ? "border-brand bg-brand text-white" : "border-line bg-white hover:border-brand"}`}>
            {t.anyOne}
          </Link>
          {cat.subs.map((s) => (
            <Link key={s.id} href={d(boardHref(lang, { cat: cat.id, sub: s.id, city: f.city, q: f.q }))} aria-current={sub?.id === s.id ? "page" : undefined} className={`whitespace-nowrap rounded-full border px-3.5 py-2 text-[14px] font-medium ${sub?.id === s.id ? "border-brand bg-brand text-white" : "border-line bg-white hover:border-brand"}`}>
              {s.label[lang]}
              {counts[`${cat.id}/${s.id}`] ? <span className="ml-1.5 opacity-60">{nf(counts[`${cat.id}/${s.id}`])}</span> : null}
            </Link>
          ))}
        </div>
      )}

      {home ? (
        <div className="mt-4">{grid}</div>
      ) : (
        <div className="mt-4 grid gap-6 lg:grid-cols-[260px_1fr]">
          <aside>
            <BoardFilters lang={lang} f={f} action={action} active={active} reset={d(boardHref(lang, { ...base, q: f.q, city: f.city }))} />
          </aside>
          <section className="min-w-0">
            {items.length > 0 && <p className="mb-3 text-[14px] text-muted">{t.found(total)}</p>}
            {grid}
          </section>
        </div>
      )}

      {pages > 1 && (
        <div className="mt-8 flex items-center justify-center gap-3">
          {page > 1 && pager(page - 1, t.back)}
          <span className="text-[14px] text-muted">{t.page(page, pages)}</span>
          {page < pages && pager(page + 1, t.more)}
        </div>
      )}
      <p className="mt-10 text-center text-[13px] text-muted">
        <Link href={`/${lang}/board/rules`} className="underline hover:text-ink">
          {t.rules}
        </Link>
      </p>
    </div>
  );
}
