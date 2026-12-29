"use client";

import { useSyncExternalStore } from "react";

/*
 * Поиск один — в шапке. Страница сообщает ему, что на ней открыто: город, запрос, категория (компонент SiteSearch).
 */
export type SearchCtx = {
  /** не указан — страница не зависит от города */
  city?: string;
  q?: string;
  /** открыта категория: ищем внутри неё. action — страница рубрики доски, live — список специалистов на этой же странице (Catalog) */
  scope?: { label: string; action?: string; live?: boolean };
  /** у раздела нет варианта «Вся Грузия» (недвижимость) */
  noAll?: boolean;
};

let cur: SearchCtx | null = null;
const subs = new Set<() => void>();
export function setSearchCtx(x: SearchCtx | null) {
  cur = x;
  subs.forEach((f) => f());
}
export const searchCtx = () => cur;
export function useSearchCtx(): SearchCtx | null {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => cur,
    () => null,
  );
}
