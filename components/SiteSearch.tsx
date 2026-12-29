"use client";

import { useEffect } from "react";
import { setSearchCtx, searchCtx, type SearchCtx } from "./search-ctx";

/** Ничего не рисует: говорит поиску в шапке, что открыто на этой странице. */
export function SiteSearch({ city, q, scope, noAll }: SearchCtx) {
  const { label, action, live } = scope ?? {};
  useEffect(() => {
    const x: SearchCtx = { city, q, noAll, scope: label ? { label, action, live } : undefined };
    setSearchCtx(x);
    return () => {
      if (searchCtx() === x) setSearchCtx(null);
    };
  }, [city, q, noAll, label, action, live]);
  return null;
}
