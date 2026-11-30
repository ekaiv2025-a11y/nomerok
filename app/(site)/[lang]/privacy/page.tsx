import type { Metadata } from "next";
import { langOf, pageMeta, type LangParams } from "@/lib/i18n/page";
import { PRIVACY_PAGE } from "@/lib/legal-text";
import { LegalDoc } from "@/components/LegalDoc";

export async function generateMetadata({ params }: LangParams): Promise<Metadata> {
  const lang = await langOf(params);
  return pageMeta(lang, "/privacy", PRIVACY_PAGE[lang].title, PRIVACY_PAGE[lang].desc);
}

export default async function PrivacyPage({ params }: LangParams) {
  const lang = await langOf(params);
  return <LegalDoc lang={lang} doc={PRIVACY_PAGE[lang]} self="/privacy" />;
}
