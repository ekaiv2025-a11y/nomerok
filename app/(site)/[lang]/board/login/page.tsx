import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BoardLogin } from "@/components/board/BoardLogin";
import { BoardNav } from "@/components/board/BoardNav";
import { safeNext } from "@/lib/account-auth";
import { boardUser } from "@/lib/board-auth";
import { langOf, pageMeta, type LangParams } from "@/lib/i18n/page";
import { PA } from "@/lib/phone-text";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: LangParams): Promise<Metadata> {
  const lang = await langOf(params);
  return { ...pageMeta(lang, "/board/login", PA[lang].login), robots: { index: false } };
}

export default async function BoardLoginPage({ params, searchParams }: LangParams & { searchParams: Promise<{ next?: string }> }) {
  const lang = await langOf(params);
  const next = safeNext((await searchParams).next, lang) ?? `/${lang}/board/my`;
  if (await boardUser()) redirect(next);
  return (
    <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-7">
      <BoardNav lang={lang} />
      <BoardLogin lang={lang} next={next} />
    </div>
  );
}
