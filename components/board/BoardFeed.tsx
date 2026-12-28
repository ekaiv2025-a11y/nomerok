import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { BOARD_PAGE, boardHref, catOf, nf, publicItem, subOf, type BoardFilter } from "@/lib/board";
import { boardCounts, listBoard } from "@/lib/board-db";
import { BT } from "@/lib/board-text";
import { BOARD_DEMO, demoFeed } from "@/lib/board-demo";
import { cityIn } from "@/lib/cities";
import type { Locale } from "@/lib/i18n/config";
import { siteCats } from "@/lib/site-cats";
import { Crumbs } from "../Crumbs";
import { SiteSearch } from "../SiteSearch";
import { BoardGrid } from "./BoardCard";
import { BoardFilters, BoardSort } from "./BoardFilters";
import { BoardIcon } from "./BoardIcon";
import { SaveSearch } from "./SaveSearch";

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
  const sort = <BoardSort lang={lang} value={f.sort ?? ""} hrefs={{ "": d(boardHref(lang, f, { sort: undefined, page: 1 })), cheap: d(boardHref(lang, f, { sort: "cheap", page: 1 })), expensive: d(boardHref(lang, f, { sort: "expensive", page: 1 })) }} />;
  const grid = items.length ? (
    <BoardGrid items={items.map((i) => (BOARD_DEMO.includes(i) ? i : publicItem(i)))} lang={lang} wide={home} rows={!home} />
  ) : (
    <div className="rounded-2xl border border-dashed border-line bg-cream px-5 py-10 text-center">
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

  return (
    <div className="mx-auto max-w-6xl px-4 pb-5 pt-4 sm:px-6 sm:pb-7 sm:pt-6">
      <SiteSearch lang={lang} city={city} q={f.q} scope={cat ? { label: (sub ?? cat).label[lang], action } : undefined} />
      <Crumbs lang={lang} items={[...(home ? [] : [{ label: t.title, href: d(boardHref(lang, { city: f.city })) }]), ...(cat && sub ? [{ label: cat.label[lang], href: d(boardHref(lang, { cat: cat.id, city: f.city })) }] : [])]} />
      <h1 className="mt-1.5 text-[26px] font-bold leading-tight [overflow-wrap:anywhere] sm:text-[32px]">
        {h1} {f.city ? cityIn(f.city, lang) : null} {total > 0 && <span className="font-normal text-muted">{nf(total)}</span>}
      </h1>

      {home && (
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
          {siteCats(lang, city).map((c) => (
            <Link key={c.id} href={d(c.href)} className="flex min-h-[56px] items-center gap-2.5 rounded-2xl bg-cream px-3 py-2.5 text-[13.5px] font-semibold leading-tight transition hover:bg-brand-soft sm:min-h-[64px] sm:gap-3 sm:px-3.5 sm:text-[14.5px]">
              <BoardIcon name={c.icon} className="h-7 w-7 shrink-0 text-brand" />
              <span className="min-w-0">
                {c.label}
                {counts[c.id] ? <span className="block text-[12.5px]">{n(c.id)}</span> : null}
              </span>
            </Link>
          ))}
        </div>
      )}
      {cat && !sub && !f.q && !active && (
        <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
          {cat.subs.map((s) => (
            <li key={s.id}>
              <Link href={d(boardHref(lang, { cat: cat.id, sub: s.id, city: f.city }))} className="flex h-full min-h-[56px] items-center justify-between gap-2 rounded-2xl bg-cream px-4 py-3 text-[14.5px] font-semibold leading-tight transition hover:bg-brand-soft sm:text-[15px]">
                {s.label[lang]} {n(`${cat.id}/${s.id}`)}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {options.length > 0 && (
        <ul className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {options.map(([k, l]) => (
            <li key={k} className="shrink-0">
              <Link href={d(boardHref(lang, { cat: cat!.id, sub: sub!.id, city: f.city, attrs: { [pickAttr!.k]: k } }))} className="inline-flex h-10 items-center whitespace-nowrap rounded-full bg-cream px-4 text-[14px] font-medium hover:bg-brand-soft">
                {l[lang]}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {home ? (
        <>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[22px] font-bold">{t.fresh}</h2>
            <div className="flex flex-wrap gap-2">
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
          </div>
          <div className="mt-4">{grid}</div>
        </>
      ) : (
        <div className="mt-5 grid gap-x-8 gap-y-4 lg:grid-cols-[240px_minmax(0,1fr)]">
          <aside>
            {/* компьютер: дерево категорий слева, под ним фильтры */}
            <nav className="mb-6 hidden text-[14.5px] lg:block" aria-label={T[lang].all}>
              <Link href={d(boardHref(lang, { city: f.city }))} className="-ml-1 inline-flex items-center gap-0.5 py-1 text-muted hover:text-brand">
                <ChevronLeft className="h-4 w-4" aria-hidden /> {T[lang].all}
              </Link>
              {cat && (
                <>
                  <Link href={d(boardHref(lang, { cat: cat.id, city: f.city }))} className={`block py-1 hover:text-brand ${sub ? "" : "font-bold"}`}>
                    {cat.label[lang]}
                  </Link>
                  <ul className="pl-4">
                    {cat.subs.map((s) => (
                      <li key={s.id}>
                        <Link href={d(boardHref(lang, { cat: cat.id, sub: s.id, city: f.city }))} aria-current={sub?.id === s.id ? "page" : undefined} className={`flex justify-between gap-2 py-1 hover:text-brand ${sub?.id === s.id ? "font-bold" : ""}`}>
                          {s.label[lang]} {n(`${cat.id}/${s.id}`)}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </nav>
            <BoardFilters lang={lang} f={f} action={action} active={active} reset={d(boardHref(lang, { ...base, q: f.q, city: f.city }))} sort={sort} />
          </aside>
          <section className="min-w-0">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <div className="hidden lg:block">{sort}</div>
              {!demo && <SaveSearch key={`${f.cat}${f.sub}${qs}`} lang={lang} cat={f.cat} sub={f.sub} qs={qs} />}
            </div>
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
