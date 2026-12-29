"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronDown, MapPin } from "lucide-react";
import { ALL_GEORGIA, CITIES, cityLabel } from "@/lib/cities";
import type { Locale } from "@/lib/i18n/config";
import { useSearchCtx } from "./search-ctx";
import { saveCity, useSavedCity } from "./use-city";

const T = { ru: "Город", en: "City", ka: "ქალაქი" } as const;

/** Город открытой страницы, иначе — город посетителя. null — ещё не знаем (первая отрисовка). */
export function useCity(): string | null {
  const ctx = useSearchCtx();
  const saved = useSavedCity();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ctx?.city ?? saved ?? (ready ? "all" : null);
}

/** Выбор города: в строке поиска (компьютер) и под заголовком списка (телефон). */
export function CityPick({ lang, city: given, className = "" }: { lang: Locale; /** уже известен серверу — без мигания */ city?: string; className?: string }) {
  const router = useRouter();
  const ctx = useSearchCtx();
  const cur = useCity();
  const city = given ?? cur;
  async function pick(v: string) {
    saveCity(v);
    const { cityUrl } = await import("@/lib/site-cats");
    // страница не зависит от города (объявление, продавец) — показываем главную выбранного города
    router.push(given || ctx?.city ? cityUrl(window.location.href, v) : `/${lang}?city=${v}`);
  }
  return (
    <label className={`relative inline-flex min-w-0 cursor-pointer items-center gap-1 hover:text-brand ${className}`}>
      <MapPin className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} aria-hidden />
      <span className="truncate">{city ? cityLabel(city, lang) : "\u00a0"}</span>
      <ChevronDown className="h-4 w-4 shrink-0" aria-hidden />
      <select value={city ?? "all"} onChange={(e) => pick(e.target.value)} aria-label={T[lang]} className="absolute inset-0 h-full w-full cursor-pointer appearance-none text-[16px] opacity-0">
        {!ctx?.noAll && <option value="all">{ALL_GEORGIA.label[lang]}</option>}
        {CITIES.map((c) => (
          <option key={c.id} value={c.id}>
            {c.label[lang]}
          </option>
        ))}
      </select>
    </label>
  );
}
