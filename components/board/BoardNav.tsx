"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart, LayoutList, MessageCircle, Plus } from "lucide-react";
import { BT } from "@/lib/board-text";
import type { Locale } from "@/lib/i18n/config";

/** Верхняя строка доски: мои объявления, сообщения (с числом непрочитанных), избранное, «Разместить». */
export function BoardNav({ lang, active }: { lang: Locale; active?: "my" | "messages" | "fav" }) {
  const t = BT[lang];
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    let stop = false;
    const load = () =>
      fetch("/api/board/chat", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => !stop && setUnread(d?.unread ?? 0))
        .catch(() => {});
    load();
    window.addEventListener("nm:boardread", load);
    return () => {
      stop = true;
      window.removeEventListener("nm:boardread", load);
    };
  }, []);
  const link = (k: typeof active, path: string, label: string, Icon: typeof Heart, badge = 0) => (
    <Link
      href={`/${lang}/board/${path}`}
      aria-label={label}
      title={label}
      aria-current={active === k ? "page" : undefined}
      className={`relative inline-flex h-11 items-center gap-2 rounded-full px-2 min-[360px]:px-3 text-[14px] font-medium hover:bg-cream ${active === k ? "bg-cream text-ink" : "text-muted hover:text-ink"}`}
    >
      <Icon className="h-5 w-5" strokeWidth={1.75} />
      <span className="hidden whitespace-nowrap lg:inline">{label}</span>
      {badge > 0 && <span className="absolute left-6 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#e0475b] px-1 text-[11px] font-bold text-white">{badge > 99 ? "99+" : badge}</span>}
    </Link>
  );
  return (
    <div className="flex items-center justify-between gap-2">
      <Link href={`/${lang}/board`} className="min-w-0 truncate text-[17px] font-bold leading-snug min-[360px]:text-[20px] hover:text-brand sm:text-[22px]">
        {t.title}
      </Link>
      <nav className="flex items-center gap-0.5 sm:gap-1" aria-label={t.title}>
        {link("fav", "favorites", t.fav, Heart)}
        {link("messages", "messages", t.messages, MessageCircle, unread)}
        {link("my", "my", t.my, LayoutList)}
        <Link href={`/${lang}/board/new`} className="btn-primary ml-0.5 h-11 whitespace-nowrap px-3 min-[360px]:ml-1 min-[360px]:px-3.5 text-[14px] sm:px-5" title={t.add}>
          <Plus className="h-5 w-5" />
          <span className="hidden min-[400px]:inline sm:hidden">{t.addShort}</span>
          <span className="hidden sm:inline">{t.add}</span>
        </Link>
      </nav>
    </div>
  );
}
