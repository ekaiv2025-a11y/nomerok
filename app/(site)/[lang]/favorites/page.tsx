import type { Metadata } from "next";
import { Favorites } from "@/components/Favorites";
import { MyNav } from "@/components/MyNav";
import { slimMaster } from "@/lib/catalog-slim";
import { langOf, pageMeta, type LangParams } from "@/lib/i18n/page";
import { publicCatalog } from "@/lib/public-catalog";
import { SOCIAL } from "@/lib/social-text";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: LangParams): Promise<Metadata> {
  const lang = await langOf(params);
  return { ...pageMeta(lang, "/favorites", SOCIAL[lang].fav), robots: { index: false } };
}

export default async function FavoritesPage({ params }: LangParams) {
  const lang = await langOf(params);
  const t = SOCIAL[lang];
  const masters = (await publicCatalog(lang).catch(() => [])).map(slimMaster);
  return (
    <div className="mx-auto max-w-6xl px-4 pb-6 pt-2 sm:px-6 sm:pt-4">
      <MyNav lang={lang} active="fav" />
      <h1 className="mt-6 text-[26px] font-bold">{t.fav}</h1>
      <p className="mt-1 text-[14px] text-muted">{t.favHint}</p>
      <Favorites masters={masters} lang={lang} />
    </div>
  );
}
