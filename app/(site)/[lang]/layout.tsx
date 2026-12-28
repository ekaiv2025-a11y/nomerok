import type { Metadata } from "next";
import { BottomNav } from "@/components/BottomNav";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { BackToTop } from "@/components/BackToTop";
import { VisitTracker } from "@/components/VisitTracker";
import { FunnelTracker } from "@/components/FunnelTracker";
import { getDict, LOCALES, OG_LOCALE } from "@/lib/i18n";
import { langOf, type LangParams } from "@/lib/i18n/page";
import { ADSENSE_CLIENT, SITE_NAME } from "@/lib/site";
import { Analytics } from "@vercel/analytics/next";
import { AdsLoader } from "@/components/SiteScripts";
import { HtmlLang } from "@/components/HtmlLang";
import { SoftTelegramPrompt } from "@/components/SoftTelegramPrompt";

// Счётчики: номер Яндекс Метрики и идентификатор Google Analytics 4 (G-…) — задаются в Vercel → Settings → Environment Variables
const YM_ID = process.env.NEXT_PUBLIC_YM_ID?.replace(/\D/g, "") || "";
const GA_ID = /^G-[A-Z0-9]+$/.test(process.env.NEXT_PUBLIC_GA_ID ?? "") ? process.env.NEXT_PUBLIC_GA_ID! : "";

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LangParams): Promise<Metadata> {
  const lang = await langOf(params);
  const t = getDict(lang).meta;
  return {
    title: { default: t.title(SITE_NAME), template: `%s — ${SITE_NAME}` },
    description: t.description,
    openGraph: { siteName: SITE_NAME, locale: OG_LOCALE[lang], type: "website" },
    // подтверждение сайта для Google AdSense — на всех страницах сайта
    other: { "google-adsense-account": ADSENSE_CLIENT },
  };
}

export default async function LangLayout({ children, params }: { children: React.ReactNode } & LangParams) {
  const lang = await langOf(params);
  return (
    <>
      <Header lang={lang} />
      <main>{children}</main>
      <Footer lang={lang} />
      {/* на телефоне: поиск, избранное, разместить, сообщения, профиль */}
      <BottomNav lang={lang} />
      <BackToTop label={getDict(lang).nav.toTop} />
      <SoftTelegramPrompt lang={lang} />
      <VisitTracker />
      <FunnelTracker lang={lang} />
      <HtmlLang lang={lang} />
      <AdsLoader />
      {/* Счётчики посещений и реклама — только на страницах сайта, не в админке */}
      <Analytics />
      {YM_ID && (
        <>
          <script
            dangerouslySetInnerHTML={{
              __html: `(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();for(var j=0;j<document.scripts.length;j++){if(document.scripts[j].src===r){return;}}k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})(window,document,"script","https://mc.yandex.ru/metrika/tag.js","ym");ym(${YM_ID},"init",{clickmap:true,trackLinks:true,accurateTrackBounce:true,webvisor:true});`,
            }}
          />
          <noscript>
            <div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`https://mc.yandex.ru/watch/${YM_ID}`} style={{ position: "absolute", left: "-9999px" }} alt="" />
            </div>
          </noscript>
        </>
      )}
      {GA_ID && (
        <>
          <script async src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} />
          <script dangerouslySetInnerHTML={{ __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}');` }} />
        </>
      )}
    </>
  );
}
