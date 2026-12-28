"use client";

import { useEffect, useState } from "react";
import { isCity } from "@/lib/cities";

/** Город, который посетитель выбрал раньше (или который сайт определил при первом заходе). null — ещё не знаем. */
export function useSavedCity(): string | null {
  const [city, setCity] = useState<string | null>(null);
  useEffect(() => {
    const read = () => {
      try {
        const v = document.cookie.match(/(?:^|; )nm_city=([\w-]+)/)?.[1];
        if (v && (v === "all" || isCity(v))) setCity(v);
      } catch {}
    };
    read();
    window.addEventListener("nm:city", read);
    return () => window.removeEventListener("nm:city", read);
  }, []);
  return city;
}

/** Запомнить выбранный город: главная и ссылки в шапке потом откроются на нём. */
export function saveCity(v: string) {
  try {
    document.cookie = `nm_city=${v}; path=/; max-age=31536000; samesite=lax`;
  } catch {}
  window.dispatchEvent(new Event("nm:city"));
}
