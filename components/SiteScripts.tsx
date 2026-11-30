"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

export const ADSENSE_CLIENT = "ca-pub-5576253699234226";

// Реклама только на страницах с содержанием: не на входе, в кабинетах, формах и «моих» страницах (правила AdSense)
const NO_ADS = /^\/(ru|en|ka)\/(login|cabinet|my|favorites|request|join|review|complaint|recommend|orders|realty\/(add|my|dev))(\/|$)/;

/** Подключает код Google AdSense (автообъявления) на страницах сайта. Подтверждение сайта — мета-тегом в layout. */
export function AdsLoader() {
  const path = usePathname() ?? "";
  useEffect(() => {
    if (NO_ADS.test(path)) return;
    if (document.querySelector("script[data-nm-ads]")) return;
    const s = document.createElement("script");
    s.async = true;
    s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;
    s.crossOrigin = "anonymous";
    s.setAttribute("data-nm-ads", "1");
    document.head.appendChild(s);
  }, [path]);
  return null;
}
