"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import localFont from "next/font/local";
import { ChevronDown, ClipboardList, Search } from "lucide-react";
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

const T = {
  ru: {
    who: "Кто нужен",
    sub: "Мастера, репетиторы, врачи и другие специалисты: смотрите фото работ, цены и отзывы и пишете напрямую, без посредников.",
    ph: "Например: течёт кран",
    go: "Найти",
    often: "Часто ищут",
    chips: ["Течёт кран", "Уборка квартиры", "Сборка мебели", "Чистка кондиционера", "Репетитор английского", "Маникюр", "Психолог", "Нотариус"],
    reqTitle: "Не хотите искать сами?",
    reqText: "Опишите задачу — её получат специалисты нужного направления, и свободные напишут вам сами.",
    reqBtn: "Разместить заявку",
    reqShort: "Разместите заявку — свободные специалисты напишут сами",
    cats: "Направления",
    allCats: "Все направления",
    cityMenu: "Где ищем?",
  },
  en: {
    who: "Who do you need",
    sub: "Tradespeople, tutors, doctors and other specialists. Compare work photos, prices and reviews — and contact them directly, no middlemen.",
    ph: "E.g. leaking tap",
    go: "Search",
    often: "Popular",
    chips: ["Leaking tap", "Apartment cleaning", "Furniture assembly", "AC cleaning", "English tutor", "Manicure", "Psychologist", "Notary"],
    reqTitle: "Don't want to search?",
    reqText: "Describe the task — specialists in that field get it, and those who are free will message you.",
    reqBtn: "Post a request",
    reqShort: "Post a request — free specialists will message you",
    cats: "Categories",
    allCats: "All categories",
    cityMenu: "Where?",
  },
  ka: {
    who: "ვინ გჭირდებათ",
    sub: "ხელოსნები, რეპეტიტორები, ექიმები და სხვა სპეციალისტები. აირჩიეთ ნამუშევრებით, ფასებითა და შეფასებებით — და დაუკავშირდით პირდაპირ.",
    ph: "მაგ.: ონკანი ჟონავს",
    go: "ძებნა",
    often: "ხშირად ეძებენ",
    chips: ["სანტექნიკოსი", "დალაგება", "ავეჯის აწყობა", "კონდიციონერი", "ინგლისურის რეპეტიტორი", "მანიკური", "ფსიქოლოგი", "ნოტარიუსი"],
    reqTitle: "არ გსურთ თავად ძებნა?",
    reqText: "აღწერეთ ამოცანა — მიიღებენ შესაბამისი სპეციალისტები და თავისუფლები თავად მოგწერენ.",
    reqBtn: "განაცხადის განთავსება",
    reqShort: "განათავსეთ განაცხადი — თავისუფალი სპეციალისტები მოგწერენ",
    cats: "მიმართულებები",
    allCats: "ყველა მიმართულება",
    cityMenu: "სად ვეძებთ?",
  },
} as const;

/** Передать поиск или направление в каталог ниже на странице (без перезагрузки). */
function toCatalog(detail: { q?: string; cat?: string }) {
  window.dispatchEvent(new CustomEvent("nm:catalog", { detail }));
  document.getElementById("masters")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function HomeHero({ lang, city, cities, countLabel, cats, keep }: { lang: Locale; city: string; cities: HeroCity[]; countLabel: string; cats: HeroCat[]; keep?: string }) {
  const t = T[lang];
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const here = cities.find((c) => c.id === city) ?? cities[0];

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
    const sp = new URLSearchParams();
    if (id !== "all") sp.set("city", id);
    if (keep) sp.set("design", keep);
    router.push(`/${lang}${sp.toString() ? `?${sp}` : ""}`);
  };

  return (
    <section className="border-b border-line bg-cream">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 pb-8 pt-7 sm:px-6 sm:pb-10 sm:pt-12 lg:grid-cols-[1fr_300px] lg:gap-12">
        <div className="min-w-0">
          <h1 className={`${manrope.className} text-[32px] font-extrabold leading-[1.04] tracking-[-0.03em] sm:text-[54px]`}>
            {t.who}{" "}
            <span className="whitespace-nowrap">
            <span ref={menu} className="relative inline-block">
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
                    <button
                      key={c.id}
                      type="button"
                      role="option"
                      aria-selected={c.id === city}
                      onClick={() => pickCity(c.id)}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-cream ${c.id === city ? "font-semibold text-brand" : ""}`}
                    >
                      {c.label}
                      <span className="text-[13px] text-muted">{c.count}</span>
                    </button>
                  ))}
                </div>
              )}
            </span>
            ?
            </span>
          </h1>
          <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted sm:text-[17px]">{t.sub}</p>

          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              if (q.trim()) toCatalog({ q: q.trim() });
              else toCatalog({});
            }}
            className="mt-6 flex h-14 max-w-2xl items-center gap-2 rounded-2xl border-2 border-line bg-white pl-4 pr-1.5 focus-within:border-brand sm:h-16"
          >
            <Search className="h-5 w-5 shrink-0 text-muted" aria-hidden />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t.ph}
              aria-label={t.ph}
              enterKeyHint="search"
              className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted sm:text-[17px]"
            />
            <button type="submit" className="btn-primary h-11 shrink-0 px-4 text-[15px] sm:h-12 sm:px-6">
              {t.go}
            </button>
          </form>

          <div className="mt-3 flex max-w-3xl items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible">
            <span className="shrink-0 text-[13px] text-muted">{t.often}:</span>
            {t.chips.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => (setQ(c), toCatalog({ q: c }))}
                className="shrink-0 rounded-full border border-line bg-white px-3 py-1.5 text-[13.5px] hover:border-brand hover:text-brand"
              >
                {c}
              </button>
            ))}
          </div>
          <p className="mt-4 text-[13.5px] text-muted">
            <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-brand align-middle" aria-hidden />
            {countLabel}
          </p>
        </div>

        <aside className="hidden self-end rounded-2xl bg-brand p-5 text-white lg:block">
          <ClipboardList className="h-6 w-6 text-accent" aria-hidden />
          <p className="mt-3 text-[18px] font-bold leading-snug">{t.reqTitle}</p>
          <p className="mt-1.5 text-[14px] leading-relaxed text-[#cfe6da]">{t.reqText}</p>
          <Link href={`/${lang}/request${city !== "all" ? `?city=${city}` : ""}`} className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-full bg-accent px-5 text-[15px] font-bold text-ink hover:brightness-105">
            {t.reqBtn}
          </Link>
        </aside>
      </div>

      {cats.length > 0 && (
        <div className="mx-auto max-w-6xl px-4 pb-4 sm:px-6 lg:pb-8">
          <h2 className="sr-only">{t.cats}</h2>
          <ul className="grid grid-cols-4 gap-2 lg:grid-cols-8">
            {cats.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => toCatalog({ cat: c.id })}
                  className="flex h-full w-full flex-col items-center gap-1.5 rounded-2xl bg-white px-1 py-3 text-center hover:bg-brand-soft"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand">
                    <CategoryIcon id={c.id} className="h-5 w-5" />
                  </span>
                  <span className="text-[12.5px] font-semibold leading-tight sm:text-[13.5px]">{c.label}</span>
                  <span className="text-[11.5px] text-muted">{c.count}</span>
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => toCatalog({ cat: "all" })}
                className="flex h-full w-full flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-line px-1 py-3 text-center hover:border-brand"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-brand">
                  <CategoryIcon id="all" className="h-5 w-5" />
                </span>
                <span className="text-[12.5px] font-semibold leading-tight sm:text-[13.5px]">{t.allCats}</span>
              </button>
            </li>
          </ul>
        </div>
      )}
      <div className="mx-auto max-w-6xl px-4 pb-6 lg:hidden">
        <Link href={`/${lang}/request${city !== "all" ? `?city=${city}` : ""}`} className="flex items-center gap-3 rounded-2xl bg-brand px-4 py-3.5 text-white">
          <ClipboardList className="h-6 w-6 shrink-0 text-accent" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold leading-snug">{t.reqTitle}</span>
            <span className="block text-[13px] leading-snug text-[#cfe6da]">{t.reqShort}</span>
          </span>
        </Link>
      </div>
    </section>
  );
}
