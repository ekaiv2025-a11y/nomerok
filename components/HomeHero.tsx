"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import localFont from "next/font/local";
import { ChevronDown, ClipboardList, Plus, Search } from "lucide-react";
import { BoardIcon } from "@/components/board/BoardIcon";
import { CategoryIcon } from "@/lib/category-icons";
import type { Locale } from "@/lib/i18n";

// Заголовок — фирменный Manrope (как в рекламе и сторис), остальной текст — шрифт сайта
const manrope = localFont({
  src: [
    { path: "../app/fonts/manrope-cyrillic-800-normal.woff2", weight: "800" },
    { path: "../app/fonts/manrope-latin-800-normal.woff2", weight: "800" },
  ],
  display: "swap",
});

export type HeroCity = { id: string; label: string; inName: string; count: number };
export type HeroCat = { id: string; label: string; count: number };
export type HeroBoardCat = { href: string; label: string; icon: string; count: number };

const T = {
  ru: {
    h1: "Специалисты и объявления",
    sub: "Найдите мастера, репетитора или врача. Купите нужное, продайте лишнее. Напрямую, без посредников и комиссии.",
    what: "Что ищем",
    spec: "Специалисты",
    ads: "Объявления",
    phSpec: "Например: течёт кран",
    phAds: "Например: диван",
    go: "Найти",
    often: "Часто ищут:",
    chips: ["Течёт кран", "Уборка квартиры", "Сборка мебели", "Чистка кондиционера", "Репетитор английского", "Маникюр", "Психолог"],
    allCats: "Все",
    reqBtn: "Разместить заявку",
    reqText: "Опишите задачу, и свободные специалисты напишут вам сами.",
    adBtn: "Разместить объявление",
    adText: "Бесплатно. Покупатели пишут или звонят вам напрямую.",
    all: "Смотреть все",
    fresh: "Новый раздел",
    cityMenu: "Где ищем?",
  },
  en: {
    h1: "Specialists and classifieds",
    sub: "Find a tradesperson, a tutor or a doctor. Buy what you need, sell what you don't. Directly, no middlemen and no commission.",
    what: "What are you looking for",
    spec: "Specialists",
    ads: "Classifieds",
    phSpec: "E.g. leaking tap",
    phAds: "E.g. sofa",
    go: "Search",
    often: "Popular:",
    chips: ["Leaking tap", "Apartment cleaning", "Furniture assembly", "AC cleaning", "English tutor", "Manicure", "Psychologist"],
    allCats: "All",
    reqBtn: "Post a request",
    reqText: "Describe the task and free specialists will message you.",
    adBtn: "Post an ad",
    adText: "Free. Buyers message or call you directly.",
    all: "See all",
    fresh: "New section",
    cityMenu: "Where?",
  },
  ka: {
    h1: "სპეციალისტები და განცხადებები",
    sub: "იპოვეთ ხელოსანი, რეპეტიტორი ან ექიმი. იყიდეთ საჭირო, გაყიდეთ ზედმეტი. პირდაპირ, შუამავლისა და საკომისიოს გარეშე.",
    what: "რას ეძებთ",
    spec: "სპეციალისტები",
    ads: "განცხადებები",
    phSpec: "მაგ.: ონკანი ჟონავს",
    phAds: "მაგ.: დივანი",
    go: "ძებნა",
    often: "ხშირად ეძებენ:",
    chips: ["სანტექნიკოსი", "დალაგება", "ავეჯის აწყობა", "კონდიციონერი", "ინგლისურის რეპეტიტორი", "მანიკური", "ფსიქოლოგი"],
    allCats: "ყველა",
    reqBtn: "განაცხადის განთავსება",
    reqText: "აღწერეთ ამოცანა და თავისუფალი სპეციალისტები თავად მოგწერენ.",
    adBtn: "განცხადების განთავსება",
    adText: "უფასოდ. მყიდველები პირდაპირ მოგწერენ ან დაგირეკავენ.",
    all: "ყველას ნახვა",
    fresh: "ახალი განყოფილება",
    cityMenu: "სად ვეძებთ?",
  },
} as const;

/** Передать поиск или направление в каталог ниже на странице (без перезагрузки). */
function toCatalog(detail: { q?: string; cat?: string }) {
  window.dispatchEvent(new CustomEvent("nm:catalog", { detail }));
  document.getElementById("masters")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** Верх главной: заголовок с городом, один поиск на два раздела, под ним — сами разделы рядом. */
export function HomeHero({ lang, city, cities, specCount, cats, board }: { lang: Locale; city: string; cities: HeroCity[]; specCount: string; cats: HeroCat[]; /** null — доска объявлений закрыта */ board: { cats: HeroBoardCat[]; total: string | null } | null }) {
  const t = T[lang];
  const router = useRouter();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<"spec" | "ads">("spec");
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const here = cities.find((c) => c.id === city) ?? cities[0];
  const cityQs = city !== "all" ? `?city=${city}` : "";

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !menu.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => (document.removeEventListener("mousedown", close), document.removeEventListener("keydown", esc));
  }, [open]);

  const pickCity = (id: string) => {
    setOpen(false);
    try {
      document.cookie = `nm_city=${id}; path=/; max-age=31536000; samesite=lax`;
    } catch {}
    router.push(`/${lang}${id !== "all" ? `?city=${id}` : ""}`);
  };
  const search = () => {
    if (kind === "spec") return toCatalog(q.trim() ? { q: q.trim() } : {});
    const sp = new URLSearchParams();
    if (q.trim()) sp.set("q", q.trim());
    if (city !== "all") sp.set("city", city);
    router.push(`/${lang}/board${sp.size ? `?${sp}` : ""}`);
  };

  const panel = "flex flex-col rounded-3xl bg-white p-3.5 sm:p-6";
  const tile = "flex h-full w-full flex-col items-center gap-1.5 rounded-2xl py-2.5 text-center transition hover:bg-brand-soft";
  const round = "flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand";
  // длинное слово («Недвижимость», грузинские названия) на телефоне пишем мельче, чтобы оно не рвалось
  const name = (label: string) => {
    const long = Math.max(...label.split(" ").map((w) => w.length)) >= 12;
    return `font-semibold leading-tight tracking-[-0.02em] [overflow-wrap:anywhere] sm:tracking-normal ${long ? "text-[9.5px] min-[390px]:text-[10.5px]" : "text-[11px] min-[390px]:text-[12px]"} ${long && lang === "ka" ? "sm:text-[12px]" : "sm:text-[13.5px]"}`;
  };
  const head = "text-[20px] font-bold leading-tight sm:text-[24px]";
  return (
    <section className="border-b border-line bg-cream">
      <div className="mx-auto max-w-6xl px-4 pb-6 pt-7 sm:px-6 sm:pb-10 sm:pt-12">
        <h1 className={`${manrope.className} relative max-w-4xl text-[31px] font-extrabold leading-[1.06] tracking-[-0.03em] sm:text-[52px]`}>
          {board ? t.h1 : t.spec}{" "}
          {/* на телефоне меню открывается от края заголовка, а не от города — иначе уходит за экран */}
          <span ref={menu} className="inline-block whitespace-nowrap sm:relative">
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-haspopup="listbox"
              aria-expanded={open}
              className="inline-flex items-baseline gap-1 rounded-lg text-brand underline decoration-accent decoration-[0.14em] underline-offset-[0.14em] outline-offset-4 hover:text-brand-dark"
            >
              {here.inName}
              <ChevronDown className="-ml-0.5 h-[0.45em] w-[0.45em] self-center" strokeWidth={3} aria-hidden />
            </button>
            {open && (
              <div role="listbox" className="absolute left-0 top-full z-40 mt-2 w-64 rounded-2xl border border-line bg-white p-2 font-sans text-[15px] font-normal tracking-normal text-ink shadow-[0_12px_32px_rgba(28,27,24,0.14)]">
                <p className="px-3 pb-1 pt-1.5 text-[12.5px] text-muted">{t.cityMenu}</p>
                {cities.map((c) => (
                  <button key={c.id} type="button" role="option" aria-selected={c.id === city} onClick={() => pickCity(c.id)} className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-cream ${c.id === city ? "font-semibold text-brand" : ""}`}>
                    {c.label}
                    <span className="text-[13px] text-muted">{c.count}</span>
                  </button>
                ))}
              </div>
            )}
          </span>
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted sm:text-[17px]">{t.sub}</p>

        {/* Один поиск на два раздела: сначала — что ищем */}
        <div className="mt-6 max-w-3xl">
          {board && (
            <div className="mb-2 flex gap-1.5" role="radiogroup" aria-label={t.what}>
              {(["spec", "ads"] as const).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)} className={`h-10 rounded-full px-4 text-[14.5px] font-semibold transition ${kind === k ? "bg-ink text-white" : "text-muted hover:bg-white hover:text-ink"}`}>
                  {t[k]}
                </button>
              ))}
            </div>
          )}
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              search();
            }}
            className="flex h-14 items-center gap-2 rounded-2xl border-2 border-line bg-white pl-4 pr-1.5 focus-within:border-brand sm:h-16"
          >
            <Search className="h-5 w-5 shrink-0 text-muted" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={kind === "ads" ? t.phAds : t.phSpec} aria-label={kind === "ads" ? t.ads : t.spec} enterKeyHint="search" className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted sm:text-[17px]" />
            <button type="submit" className="btn-primary h-11 shrink-0 px-4 text-[15px] sm:h-12 sm:px-6">
              {t.go}
            </button>
          </form>
        </div>
        {kind === "spec" && (
          <div className="no-scrollbar -mx-4 mt-3 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            <span className="shrink-0 text-[13px] text-muted">{t.often}</span>
            {t.chips.map((c) => (
              <button key={c} type="button" onClick={() => (setQ(c), toCatalog({ q: c }))} className="shrink-0 rounded-full border border-line bg-white px-3 py-1.5 text-[13.5px] hover:border-brand hover:text-brand">
                {c}
              </button>
            ))}
          </div>
        )}

        <div className={`mt-7 grid gap-3 sm:gap-4 ${board ? "lg:grid-cols-2" : ""}`}>
          {cats.length > 0 && (
            <section className={panel}>
              <div className="flex items-baseline justify-between gap-3">
                <h2 className={head}>{t.spec}</h2>
                <button type="button" onClick={() => toCatalog({ cat: "all" })} className="shrink-0 text-[14px] text-muted hover:text-brand">
                  {specCount}
                </button>
              </div>
              <ul className={`-mx-1.5 mt-3 grid grid-cols-4 sm:gap-1 ${board ? "" : "lg:grid-cols-8"}`}>
                {cats.map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => toCatalog({ cat: c.id })} className={tile}>
                      <span className={round}>
                        <CategoryIcon id={c.id} className="h-6 w-6" />
                      </span>
                      <span className={name(c.label)}>{c.label}</span>
                    </button>
                  </li>
                ))}
                <li>
                  <button type="button" onClick={() => toCatalog({ cat: "all" })} className={tile}>
                    <span className={round}>
                      <CategoryIcon id="all" className="h-6 w-6" />
                    </span>
                    <span className={name(t.allCats)}>{t.allCats}</span>
                  </button>
                </li>
              </ul>
              <div className="mt-auto flex flex-col gap-2.5 pt-4 sm:flex-row sm:items-center sm:gap-4">
                <Link href={`/${lang}/request${cityQs}`} className="btn-primary h-12 shrink-0 px-5 text-[15px]">
                  <ClipboardList className="h-5 w-5" aria-hidden /> {t.reqBtn}
                </Link>
                <p className="text-[13.5px] leading-snug text-muted">{t.reqText}</p>
              </div>
            </section>
          )}
          {board && (
            <section className={panel}>
              <div className="flex items-baseline justify-between gap-3">
                <h2 className={head}>
                  <Link href={`/${lang}/board${cityQs}`} className="hover:text-brand">
                    {t.ads}
                  </Link>
                </h2>
                <Link href={`/${lang}/board${cityQs}`} className="shrink-0 text-[14px] text-muted hover:text-brand">
                  {board.total ?? t.fresh}
                </Link>
              </div>
              <ul className="-mx-1.5 mt-3 grid grid-cols-4 sm:gap-1">
                {board.cats.map((c) => (
                  <li key={c.href}>
                    <Link href={c.href} className={tile}>
                      <span className={round}>
                        <BoardIcon name={c.icon} className="h-6 w-6" />
                      </span>
                      <span className={name(c.label)}>{c.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="mt-auto flex flex-col gap-2.5 pt-4 sm:flex-row sm:items-center sm:gap-4">
                <Link href={`/${lang}/board/new`} className="btn-primary h-12 shrink-0 px-5 text-[15px]">
                  <Plus className="h-5 w-5" aria-hidden /> {t.adBtn}
                </Link>
                <p className="text-[13.5px] leading-snug text-muted">{t.adText}</p>
              </div>
            </section>
          )}
        </div>
      </div>
    </section>
  );
}
