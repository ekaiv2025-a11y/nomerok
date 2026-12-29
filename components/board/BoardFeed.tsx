import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { BOARD_PAGE, boardHref, catOf, nf, publicItem, subOf, type BoardFilter } from "@/lib/board";
import { boardCounts, listBoard } from "@/lib/board-db";
import { BT } from "@/lib/board-text";
import { BOARD_DEMO, demoFeed } from "@/lib/board-demo";
import { cityIn } from "@/lib/cities";
import type { Locale } from "@/lib/i18n/config";
import { siteCats } from "@/lib/site-cats";
import { ratingsByKey } from "@/lib/board-profile";
import { CatTiles } from "../CatTiles";
import { CityPick } from "../CityPick";
import { Crumbs } from "../Crumbs";
import { SiteSearch } from "../SiteSearch";
import { BoardGrid } from "./BoardCard";
import { BoardFilters, BoardFiltersPhone } from "./BoardFilters";
import { BoardResults } from "./BoardResults";

const T = {
  ru: { all: "Все категории", everywhere: "Искать во всех категориях" },
  en: { all: "All categories", everywhere: "Search all categories" },
  ka: { all: "ყველა კატეგორია", everywhere: "ძებნა ყველა კატეგორიაში" },
} as const;

/** Лента доски: все объявления, категория или раздел — с поиском и фильтрами. */
export async function BoardFeed({ lang, f, demo }: { lang: Locale; f: BoardFilter; demo: boolean }) {
  const t = BT[lang];
  const cat = catOf(f.cat);
  const sub = subOf(f.cat, f.sub);
  const base: BoardFilter = { cat: f.cat, sub: f.sub };
  const { page: _pg, sort: _s, cat: _c, sub: _sb, city: _ct, q: _q, attrs, ...rest } = f;
  void _pg; void _s; void _c; void _sb; void _ct; void _q;
  const active = Object.values(rest).filter((v) => v != null && v !== false).length + Object.keys(attrs ?? {}).length;
  const home = !cat && !f.q && !active;
  const city = f.city ?? "all";
  const [{ items, total }, counts] = demo ? demoFeed(f) : await Promise.all([listBoard(f), boardCounts(f.city)]);
  const page = f.page ?? 1;
  const pages = Math.max(1, Math.ceil(total / BOARD_PAGE));
  const d = (u: string) => (demo ? `${u}${u.includes("?") ? "&" : "?"}demo=1` : u);
  const action = boardHref(lang, base);
  const qs = boardHref(lang, { ...f, page: 1, sort: undefined }).split("?")[1] ?? "";
  const h1 = f.q ? `«${f.q}»` : sub ? sub.label[lang] : cat ? cat.label[lang] : t.title;
  const n = (id: string) => (counts[id] ? <span className="font-normal text-muted">{nf(counts[id])}</span> : null);
  // раздел с маркой или типом: варианты сразу под заголовком, как «Мебель → Диваны, Шкафы…»
  const pickAttr = sub?.attrs?.find((a) => a.type === "select" && a.filter && (a.k === "kind" || a.k === "brand"));
  const options = pickAttr && !f.attrs?.[pickAttr.k] && !f.q ? pickAttr.options! : [];
  const pager = (p: number, label: string) => (
    <Link href={d(boardHref(lang, f, { page: p }))} className="btn-ghost h-11 px-6" rel={p > page ? "next" : "prev"}>
      {label}
    </Link>
  );
  const list = items.map((i) => (BOARD_DEMO.includes(i) ? i : publicItem(i)));
  const ratings = demo || home ? {} : await ratingsByKey(items.map((i) => i.seller_key));
  const empty = (
    <div className="rounded-2xl bg-cream px-5 py-10 text-center">
      <p className="text-[17px] font-bold">{home || (!active && !f.q && !f.city) ? t.emptyBoard : t.emptyTitle}</p>
      {(active > 0 || f.q || f.city) && <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-muted">{t.emptyText}</p>}
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {cat && f.q && (
          <Link href={`/${lang}/search?${new URLSearchParams({ q: f.q, ...(f.city ? { city: f.city } : {}) })}`} className="btn-ghost">
            {T[lang].everywhere}
          </Link>
        )}
        <Link href={`/${lang}/board/new${f.cat ? `?cat=${f.cat}${f.sub ? `&sub=${f.sub}` : ""}` : ""}`} className="btn-primary">
          {t.add}
        </Link>
      </div>
    </div>
  );
  const filterProps = { lang, f, action, active, reset: d(boardHref(lang, { ...base, q: f.q, city: f.city })) };
  // Категория целиком — плитки разделов и лента под ними; раздел или поиск — список с фильтрами
  const landing = home || (cat && !sub && !f.q && !active);
  const back = "-ml-5 flex items-center gap-1 py-1 hover:text-brand";

  return (
    <div className="mx-auto max-w-6xl px-4 pb-5 pt-1 sm:px-6 sm:pb-7">
      <SiteSearch city={city} q={f.q} scope={cat ? { label: (sub ?? cat).label[lang], action } : undefined} />
      <Crumbs lang={lang} items={[...(home || cat ? [] : [{ label: t.title, href: d(boardHref(lang, { city: f.city })) }]), ...(cat && sub ? [{ label: cat.label[lang], href: d(boardHref(lang, { cat: cat.id, city: f.city })) }] : [])]} />
      <h1 className="mt-1 text-[24px] font-bold leading-tight [overflow-wrap:anywhere] sm:text-[32px]">
        {h1} {f.city ? cityIn(f.city, lang) : null} {total > 0 && <span className="font-normal text-muted">{nf(total)}</span>}
      </h1>

      {home && <CatTiles lang={lang} items={siteCats(lang, city).map((c) => ({ label: c.label, href: d(c.href), art: c.id }))} />}
      {landing && cat && <CatTiles lang={lang} items={cat.subs.map((s) => ({ label: s.label[lang], href: d(boardHref(lang, { cat: cat.id, sub: s.id, city: f.city })), art: `${cat.id}/${s.id}` }))} />}

      {landing ? (
        <>
          <div className="mb-4 mt-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
            <h2 className="text-[22px] font-bold sm:text-[24px]">{t.fresh}</h2>
            <CityPick lang={lang} city={city} className="h-9 text-[14.5px] md:hidden" />
            {home && (
              <div className="flex gap-5 text-[14.5px]">
                <Link href={d(boardHref(lang, { free: true, city: f.city }))} className="inline-flex h-9 items-center hover:text-brand">
                  {t.freebies}
                </Link>
                <Link href={d(boardHref(lang, { ship: true, city: f.city }))} className="inline-flex h-9 items-center hover:text-brand">
                  {t.withShip}
                </Link>
              </div>
            )}
          </div>
          {list.length ? <BoardGrid items={list} lang={lang} wide /> : empty}
        </>
      ) : (
        <div className="mt-3 lg:mt-6 lg:grid lg:grid-cols-[264px_minmax(0,1fr)] lg:gap-8">
          <aside className="hidden lg:block">
            {/* дерево категорий, под ним фильтры */}
            <nav className="mb-7 text-[15px]" aria-label={T[lang].all}>
              <Link href={d(boardHref(lang, { city: f.city }))} className={back}>
                <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden /> {T[lang].all}
              </Link>
              {cat && sub && (
                <Link href={d(boardHref(lang, { cat: cat.id, city: f.city }))} className={back}>
                  <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden /> {cat.label[lang]}
                </Link>
              )}
              {cat && !sub && <p className="py-1 font-bold">{cat.label[lang]}</p>}
              {cat && (
                <ul className={sub ? "" : "pl-3.5"}>
                  {cat.subs.map((s) => (
                    <li key={s.id}>
                      <Link href={d(boardHref(lang, { cat: cat.id, sub: s.id, city: f.city }))} aria-current={sub?.id === s.id ? "page" : undefined} className={`flex justify-between gap-2 py-1 hover:text-brand ${sub?.id === s.id ? "font-bold" : ""}`}>
                        {s.label[lang]} {n(`${cat.id}/${s.id}`)}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </nav>
            <BoardFilters {...filterProps} />
          </aside>
          <section className="min-w-0">
            <div className="flex items-center justify-between gap-3 lg:hidden">
              <CityPick lang={lang} city={city} className="h-9 text-[14.5px]" />
              <BoardFiltersPhone {...filterProps} />
            </div>
            {options.length > 0 && (
              <ul className="no-scrollbar -mx-4 mt-1.5 flex gap-1.5 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:mb-3 lg:mt-0 lg:flex-wrap lg:px-0">
                {options.map(([k, l]) => (
                  <li key={k} className="shrink-0">
                    <Link href={d(boardHref(lang, { cat: cat!.id, sub: sub!.id, city: f.city, attrs: { [pickAttr!.k]: k } }))} className="inline-flex h-9 items-center whitespace-nowrap rounded-xl bg-[#f1efe8] px-3.5 text-[14px] hover:bg-[#e6e3d8]">
                      {l[lang]}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <BoardResults
              lang={lang}
              items={list}
              ratings={ratings}
              sort={f.sort ?? ""}
              hrefs={{ "": d(boardHref(lang, f, { sort: undefined, page: 1 })), cheap: d(boardHref(lang, f, { sort: "cheap", page: 1 })), expensive: d(boardHref(lang, f, { sort: "expensive", page: 1 })) }}
              save={demo ? null : { cat: f.cat, sub: f.sub, qs }}
              empty={empty}
            />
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
