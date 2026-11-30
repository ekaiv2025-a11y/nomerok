"use client";

import { useEffect } from "react";

/** Язык страницы в <html lang> (корневой layout не знает язык у заранее собранных страниц). */
export function HtmlLang({ lang }: { lang: string }) {
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return null;
}
