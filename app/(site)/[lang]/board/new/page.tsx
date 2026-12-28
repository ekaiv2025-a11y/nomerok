import type { Metadata } from "next";
import { cookies } from "next/headers";
import { BoardEditor } from "@/components/board/BoardEditor";
import { BoardLogin } from "@/components/board/BoardLogin";
import { PostPicker } from "@/components/board/PostPicker";
import { subOf } from "@/lib/board";
import { boardMe, phoneReady } from "@/lib/board-auth";
import { boardOfOwner } from "@/lib/board-db";
import { BT } from "@/lib/board-text";
import { cityOf } from "@/lib/cities";
import { langOf, pageMeta, type LangParams } from "@/lib/i18n/page";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: LangParams): Promise<Metadata> {
  const lang = await langOf(params);
  return { ...pageMeta(lang, "/board/new", BT[lang].newTitle), robots: { index: false } };
}

export default async function BoardNew({ params, searchParams }: LangParams & { searchParams: Promise<{ cat?: string; sub?: string }> }) {
  const lang = await langOf(params);
  const sp = await searchParams;
  const s = subOf(sp.cat, sp.sub);
  // сначала категория и раздел (их видят и гости), потом вход и форма
  if (!s) return <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-9"><PostPicker lang={lang} cat={sp.cat} /></div>;
  const who = await boardMe();
  const next = `/${lang}/board/new?cat=${sp.cat}&sub=${sp.sub}`;
  // город — из прошлого объявления, если оно было
  const last = who ? (await boardOfOwner(who.chatId).catch(() => []))[0] : null;
  return (
    <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-7">
      {!who ? (
        <BoardLogin lang={lang} next={next} />
      ) : (
        <div className="max-w-3xl">
          <h1 className="mb-6 text-[26px] font-bold">{BT[lang].newTitle}</h1>
          <BoardEditor
            lang={lang}
            start={{ cat: sp.cat!, sub: s.id, city: last?.city ?? cityOf((await cookies()).get("nm_city")?.value) }}
            contact={{ name: who.name, phone: phoneReady(who.profile) ? who.profile.phone : null }}
          />
        </div>
      )}
    </div>
  );
}
