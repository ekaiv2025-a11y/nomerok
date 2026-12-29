"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import type { Suggest } from "@/lib/site-suggest";
import { CityPick, useCity } from "./CityPick";
import { useSearchCtx } from "./search-ctx";

const T = {
  ru: { ph: "Поиск услуг и объявлений", short: "Поиск", in: (x: string) => `Поиск в «${x}»`, go: "Найти", clear: "Очистить" },
  en: { ph: "Search services and ads", short: "Search", in: (x: string) => `Search in “${x}”`, go: "Search", clear: "Clear" },
  ka: { ph: "მომსახურება და განცხადებები", short: "ძებნა", in: (x: string) => `ძებნა: «${x}»`, go: "ძებნა", clear: "გასუფთავება" },
} as const;

/** Строка поиска в шапке — одна на весь сайт: ищет услуги и объявления, внутри открытой категории — только в ней. */
export function HeaderSearch({ lang, onEmpty }: { lang: Locale; /** нажали «Найти» с пустой строкой */ onEmpty: () => void }) {
  const t = T[lang];
  const router = useRouter();
  const ctx = useSearchCtx();
  const city = useCity() ?? "all";
  const scope = ctx?.scope;
  const q = ctx?.q ?? "";
  const [text, setText] = useState("");
  const [hints, setHints] = useState<Suggest[]>([]);
  const [focus, setFocus] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => setText(scope?.live ? (new URLSearchParams(window.location.search).get("q") ?? "") : q), [q, scope?.live, scope?.label]);
  // список специалистов на странице фильтруется, пока человек печатает; запрос остаётся в адресе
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
    if (!v && !scope) return onEmpty();
    const sp = new URLSearchParams();
    if (v) sp.set("q", v);
    if (city !== "all") sp.set("city", city);
    router.push(`${scope?.action ?? `/${lang}/search`}${sp.size ? `?${sp}` : ""}`);
  }
  const ph = scope ? t.in(scope.label) : t.ph;
  return (
    <div ref={box} className="relative min-w-0 flex-1">
      <form role="search" action={scope?.action ?? `/${lang}/search`} onSubmit={submit} className="flex h-11 items-center rounded-2xl border-2 border-transparent bg-[#f1efe8] pl-3 focus-within:border-brand focus-within:bg-white md:h-12 md:border-brand md:bg-white">
        <Search className="h-5 w-5 shrink-0 text-muted" strokeWidth={1.75} aria-hidden />
        <input
          ref={input}
          name="q"
          value={text}
          onChange={(e) => type(e.target.value)}
          onFocus={() => setFocus(true)}
          onKeyDown={(e) => e.key === "Escape" && setFocus(false)}
          placeholder={ph}
          aria-label={ph}
          maxLength={80}
          autoComplete="off"
          enterKeyHint="search"
          className="h-full min-w-0 flex-1 text-ellipsis bg-transparent pl-2 text-[16px] outline-none placeholder:text-muted"
        />
        {text && (
          <button type="button" onClick={() => (type(""), input.current?.focus())} aria-label={t.clear} className="flex h-full w-9 shrink-0 items-center justify-center text-muted hover:text-ink">
            <X className="h-4 w-4" />
          </button>
        )}
        <span className="hidden h-full md:block">
          <CityPick lang={lang} className="h-full max-w-[210px] px-3 text-[15px]" />
        </span>
        {text && (
          <button type="submit" className="mr-1 hidden h-9 shrink-0 items-center rounded-xl bg-brand px-4 text-[14.5px] font-semibold text-white hover:bg-brand-dark md:inline-flex">
            {t.go}
          </button>
        )}
      </form>
      {focus && hints.length > 0 && (
        <ul className="absolute inset-x-0 top-full z-50 mt-1.5 overflow-hidden rounded-2xl border border-line bg-white py-1.5 shadow-[0_12px_32px_rgba(28,27,24,0.14)] max-md:-left-12 max-md:-right-11">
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
  );
}
