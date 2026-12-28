"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CirclePlus, Heart, MessageCircle, Search, UserRound } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { useUnread } from "./use-unread";

const T = {
  ru: ["Поиск", "Избранное", "Разместить", "Сообщения", "Профиль"],
  en: ["Search", "Favourites", "Post an ad", "Messages", "Profile"],
  ka: ["ძებნა", "რჩეულები", "განთავსება", "ჩატი", "პროფილი"],
} as const;

/* Где внизу уже есть своя панель (связаться, отправить) или длинная форма */
const HIDE = /^\/(ru|en|ka)\/(master\/|board\/(item\/|new|login)|request|join|cabinet|login|realty\/(add|my|dev|\w{8}-)|review|recommend|complaint|org|tg)/;

/** Нижняя панель на телефоне: пять главных действий. */
export function BottomNav({ lang }: { lang: Locale }) {
  const path = usePathname();
  const unread = useUnread();
  if (HIDE.test(path)) return null;
  const p = path.slice(3);
  const items = [
    { to: "", icon: Search, on: p === "" || /^\/(search|services|realty)|^\/board(?!\/(my|messages|profile))/.test(p) },
    { to: "/favorites", icon: Heart, on: p === "/favorites" },
    { to: "/board/new", icon: CirclePlus, on: false },
    { to: "/board/messages", icon: MessageCircle, on: p.startsWith("/board/messages") },
    { to: "/board/my", icon: UserRound, on: p === "/my" || /^\/board\/(my|profile)/.test(p) },
  ];
  return (
    // в открытой переписке панель прячется: внизу поле ответа (метку data-chat ставит BoardThread)
    <div className="[[data-chat]_&]:hidden">
      {/* место под панель, чтобы она не закрывала конец страницы */}
      <div aria-hidden className="h-[calc(58px+env(safe-area-inset-bottom))] bg-cream md:hidden" />
      <nav data-sticky-bar aria-label={T[lang].join(", ")} className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        {items.map((x, i) => (
          <Link key={x.to} href={`/${lang}${x.to}`} aria-current={x.on ? "page" : undefined} className={`relative flex h-[57px] flex-col items-center justify-center gap-1 text-[10.5px] font-medium leading-none min-[380px]:text-[11.5px] ${x.on ? "text-brand" : i === 2 ? "text-ink" : "text-[#5f5c54]"}`}>
            <x.icon className={`h-6 w-6 ${i === 2 ? "text-brand" : ""}`} strokeWidth={x.on ? 2.2 : 1.8} aria-hidden />
            {T[lang][i]}
            {i === 3 && unread > 0 && <span className="absolute left-1/2 top-1 ml-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#e0475b] px-1 text-[11px] font-bold text-white">{unread > 99 ? "99+" : unread}</span>}
          </Link>
        ))}
      </nav>
    </div>
  );
}
