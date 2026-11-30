import type { Metadata } from "next";
import { langOf, pageMeta, type LangParams } from "@/lib/i18n/page";
import { ABOUT_PAGE } from "@/lib/legal-text";
import { LegalDoc } from "@/components/LegalDoc";

export async function generateMetadata({ params }: LangParams): Promise<Metadata> {
  const lang = await langOf(params);
  return pageMeta(lang, "/about", ABOUT_PAGE[lang].title, ABOUT_PAGE[lang].desc);
}

export default async function AboutPage({ params }: LangParams) {
  const lang = await langOf(params);
  return <LegalDoc lang={lang} doc={ABOUT_PAGE[lang]} self="/about" />;
}
