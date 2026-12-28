"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LayoutGrid, MapPin, Search, X } from "lucide-react";
import { ALL_GEORGIA, CITIES } from "@/lib/cities";
import type { Locale } from "@/lib/i18n/config";
import type { Suggest } from "@/lib/site-suggest";
import { saveCity, useSavedCity } from "./use-city";

// Дерево категорий и словарь подсказок грузятся, только когда понадобились
const CategoryMenu = dynamic(() => import("./CategoryMenu").then((m) => m.CategoryMenu), { ssr: false });

export const SS = {
  ru: { cats: "Все категории", short: "Категории", ph: "Сантехник, диван, велосипед", in: (x: string) => `Поиск в «${x}»`, go: "Найти", clear: "Очистить", city: "Город" },
  en: { cats: "All categories", short: "Categories", ph: "Plumber, sofa, bike", in: (x: string) => `Search in “${x}”`, go: "Search", clear: "Clear", city: "City" },
  ka: { cats: "ყველა კატეგორია", short: "კატეგორიები", ph: "მომსახურება ან ნივთი", in: (x: string) => `ძებნა: «${x}»`, go: "ძებნა", clear: "გასუფთავება", city: "ქალაქი" },
} as const;

/**
 * Главная строка сайта: «Все категории», поиск сразу по услугам и объявлениям, город.
 * scope — открыта категория: ищем внутри неё. action — страница рубрики доски; live — список специалистов на этой же странице (Catalog).
 * noAll — у раздела нет варианта «Вся Грузия» (недвижимость).
 */
export function SiteSearch({ lang, city: given, q = "", scope, noAll = false }: { lang: Locale; /** не указан — город посетителя */ city?: string; q?: string; scope?: { label: string; action?: string; live?: boolean }; noAll?: boolean }) {
  const t = SS[lang];
  const router = useRouter();
  const saved = useSavedCity();
  const city = given ?? saved ?? "all";
  const [text, setText] = useState(q);
  const [menu, setMenu] = useState(false);
  const [hints, setHints] = useState<Suggest[]>([]);
  const [focus, setFocus] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => setText(scope?.live ? (new URLSearchParams(window.location.search).get("q") ?? "") : q), [q, scope?.live]);
  // список специалистов ниже фильтруется, пока человек печатает; запрос остаётся в адресе
  const type = (v: string) => {
    setText(v);
    if (!scope?.live) return;
    window.dispatchEvent(new CustomEvent("nm:catalog", { detail: { q: v } }));
    const u = new URL(window.location.href);
    if (v.trim()) u.searchParams.set("q", v.trim());
    else u.searchParams.delete("q");
    window.history.replaceState(null, "", u);
  };

  useEffect(() => {
    if (!focus || text.trim().length < 2) return setHints([]);
    let stop = false;
    const id = setTimeout(() => import("@/lib/site-suggest").then((m) => !stop && setHints(m.suggestCats(text, lang, city).filter((h) => h.href.split("?")[0] !== window.location.pathname))), 120);
    return () => {
      stop = true;
      clearTimeout(id);
    };
  }, [text, focus, lang, city]);
  useEffect(() => {
    if (!focus) return;
    const out = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setFocus(false);
    document.addEventListener("mousedown", out);
    return () => document.removeEventListener("mousedown", out);
  }, [focus]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = text.trim();
    setFocus(false);
    input.current?.blur();
    if (scope?.live) return document.getElementById("masters")?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (!v && !scope) return setMenu(true);
    const sp = new URLSearchParams();
    if (v) sp.set("q", v);
    if (city !== "all") sp.set("city", city);
    router.push(`${scope?.action ?? `/${lang}/search`}${sp.size ? `?${sp}` : ""}`);
  }
  async function pickCity(v: string) {
    saveCity(v);
    const { cityUrl } = await import("@/lib/site-cats");
    // страница не зависит от города (объявление, продавец) — показываем главную выбранного города
    router.push(given ? cityUrl(window.location.href, v) : `/${lang}?city=${v}`);
  }
  const catsBtn = (
    <button type="button" onClick={() => setMenu((v) => !v)} aria-expanded={menu} aria-haspopup="dialog" className="btn-primary h-12 shrink-0 gap-2 whitespace-nowrap px-4 text-[15px] max-md:w-full sm:px-5">
      {menu ? <X className="h-5 w-5" aria-hidden /> : <LayoutGrid className="h-5 w-5" aria-hidden />}
      <span className="md:hidden">{t.short}</span>
      <span className="hidden md:inline">{t.cats}</span>
    </button>
  );
  return (
    <div className="relative z-30">
      <div className="flex flex-col gap-2 md:flex-row md:items-center">
        <div className="hidden md:block">{catsBtn}</div>
        <div ref={box} className="relative min-w-0 md:flex-1">
          <form role="search" action={scope?.action ?? `/${lang}/search`} onSubmit={submit} className="flex h-12 items-center rounded-full border-2 border-brand bg-white pl-4">
            <input
              ref={input}
              name="q"
              value={text}
              onChange={(e) => type(e.target.value)}
              onFocus={() => setFocus(true)}
              onKeyDown={(e) => e.key === "Escape" && setFocus(false)}
              placeholder={scope ? t.in(scope.label) : t.ph}
              aria-label={scope ? t.in(scope.label) : t.ph}
              maxLength={80}
              autoComplete="off"
              enterKeyHint="search"
              className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted"
            />
            {text && (
              <button type="button" onClick={() => (type(""), input.current?.focus())} aria-label={t.clear} className="flex h-11 w-10 shrink-0 items-center justify-center text-muted hover:text-ink">
                <X className="h-4 w-4" />
              </button>
            )}
            <button type="submit" aria-label={t.go} className="flex h-full shrink-0 items-center gap-2 rounded-r-full bg-brand px-4 text-[15px] font-semibold text-white hover:bg-brand-dark sm:px-6">
              <Search className="h-5 w-5 sm:hidden" aria-hidden />
              <span className="hidden sm:inline">{t.go}</span>
            </button>
          </form>
          {focus && hints.length > 0 && (
            <ul className="absolute inset-x-0 top-full z-40 mt-1.5 overflow-hidden rounded-2xl border border-line bg-white py-1.5 shadow-[0_12px_32px_rgba(28,27,24,0.14)]">
              {hints.map((h) => (
                <li key={h.href}>
                  <Link href={h.href} onClick={() => setFocus(false)} className="flex items-baseline gap-2 px-4 py-2.5 text-[15px] hover:bg-cream">
                    <span className="font-semibold">{h.label}</span>
                    <span className="truncate text-[13px] text-muted">{h.parent}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex gap-2">
          <div className="min-w-0 flex-1 md:hidden">{catsBtn}</div>
          <label className="relative flex h-12 min-w-0 items-center rounded-full border border-line bg-white pl-3.5 text-[15px] font-medium max-md:flex-1 hover:border-ink">
            <MapPin className="h-4 w-4 shrink-0 text-brand" aria-hidden />
            <span className="sr-only">{t.city}</span>
            <select value={city} onChange={(e) => pickCity(e.target.value)} className="h-full min-w-0 flex-1 cursor-pointer appearance-none bg-transparent pl-2 pr-4 outline-none">
              {!noAll && <option value="all">{ALL_GEORGIA.label[lang]}</option>}
              {CITIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label[lang]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      {menu && <CategoryMenu lang={lang} city={city} onClose={() => setMenu(false)} />}
    </div>
  );
}
