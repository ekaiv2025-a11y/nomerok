"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ADSENSE_CLIENT } from "@/lib/site";


// Реклама только на страницах с содержанием: не на входе, в кабинетах, формах и «моих» страницах (правила AdSense)
const NO_ADS = /^\/(ru|en|ka)\/(login|cabinet|my|favorites|request|join|review|complaint|recommend|orders|tg|contacts|napominaniya|bot-v-chat|realty\/(add|my|dev)|board\/(new|my|messages|favorites|rules|login|profile))(\/|$)/;

/** Подключает код Google AdSense (автообъявления) на страницах сайта. Подтверждение сайта — мета-тегом в layout. */
// Реклама только там, где есть что читать: не на страницах, закрытых от поиска (noindex), и не там, где мало текста
const MIN_WORDS = 300;
function richPage(): boolean {
  if (/noindex/i.test(document.querySelector('meta[name="robots"]')?.getAttribute("content") ?? "")) return false;
  const main = document.querySelector("main");
  if (!main) return false;
  const words = (main.innerText || "").split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).length;
  return words >= MIN_WORDS;
}

export function AdsLoader() {
  const path = usePathname() ?? "";
  useEffect(() => {
    if (NO_ADS.test(path)) return;
    if (document.querySelector("script[data-nm-ads]")) return;
    // ждём, пока страница дорисуется (каталог и метатеги обновляются после перехода)
    const timer = setTimeout(() => {
      if (!richPage() || document.querySelector("script[data-nm-ads]")) return;
      const s = document.createElement("script");
      s.async = true;
      s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;
      s.crossOrigin = "anonymous";
      s.setAttribute("data-nm-ads", "1");
      document.head.appendChild(s);
    }, 1500);
    return () => clearTimeout(timer);
  }, [path]);
  return null;
}
