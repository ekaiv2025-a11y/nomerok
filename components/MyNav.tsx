"use client";

import Link from "next/link";
import { useEffect } from "react";
import type { Locale } from "@/lib/i18n/config";
import { markUser, useUnread } from "./use-unread";

const T = {
  ru: { my: "Мои объявления", messages: "Сообщения", fav: "Избранное", req: "Мои заявки", profile: "Профиль", nav: "Личный раздел" },
  en: { my: "My ads", messages: "Messages", fav: "Favourites", req: "My requests", profile: "Profile", nav: "My area" },
  ka: { my: "ჩემი განცხადებები", messages: "შეტყობინებები", fav: "რჩეულები", req: "ჩემი განაცხადები", profile: "პროფილი", nav: "პირადი განყოფილება" },
} as const;
export type MyTab = "my" | "messages" | "fav" | "req" | "profile";
const PATH: Record<MyTab, string> = { my: "/board/my", messages: "/board/messages", fav: "/favorites", req: "/my", profile: "/board/profile" };

/** Личный раздел: всё своё — в одной строке вкладок. signed — вошёл ли человек (для счётчика сообщений в шапке). */
export function MyNav({ lang, active, signed }: { lang: Locale; active: MyTab; signed?: boolean }) {
  const t = T[lang];
  const unread = useUnread();
  useEffect(() => {
    if (signed) markUser(true);
  }, [signed]);
  return (
    <nav aria-label={t.nav} className="no-scrollbar -mx-4 flex gap-5 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:gap-7 sm:px-0">
      {(Object.keys(PATH) as MyTab[]).map((k) => (
        <Link
          key={k}
          href={`/${lang}${PATH[k]}`}
          aria-current={active === k ? "page" : undefined}
          ref={active === k ? (el) => el?.parentElement?.scrollTo({ left: el.offsetLeft - 60 }) : undefined}
          className={`-mb-px inline-flex h-12 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 text-[15px] font-medium ${active === k ? "border-brand text-ink" : "border-transparent text-muted hover:text-ink"}`}
        >
          {t[k]}
          {k === "messages" && unread > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#e0475b] px-1.5 text-[11.5px] font-bold text-white">{unread > 99 ? "99+" : unread}</span>}
        </Link>
      ))}
    </nav>
  );
}
