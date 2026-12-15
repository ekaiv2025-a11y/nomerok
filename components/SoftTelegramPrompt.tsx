"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";

/*
 * Мягкая подсказка подключить Telegram. Не при входе и не всплывающим окном:
 * только когда человек дочитал статью (70%) или посмотрел 3 анкеты за визит.
 * Закрыл — не показываем месяц; подключил — полгода. Специалистам не показываем.
 */
const KEY = "nm_tgp_until";
const SEEN = "nm_tgp_masters";
const SKIP = /\/(tg|cabinet|join|request|admin|my|message)(\/|$)/;

const T = {
  ru: {
    guide: { title: "📬 Полезное — в Telegram", text: "Сезонные напоминания по дому и ответы специалистов на ваши заявки. Бесплатно, без спама." },
    master: { title: "📲 Не потеряйте найденных специалистов", text: "Сохраняйте контакты в Telegram и получайте там же ответы на заявки." },
    go: "Подключить Telegram",
    later: "Не сейчас",
  },
  en: {
    guide: { title: "📬 Useful stuff in Telegram", text: "Seasonal home reminders and specialists' replies to your requests. Free, no spam." },
    master: { title: "📲 Don't lose the specialists you found", text: "Save contacts to Telegram and get replies to your requests there." },
    go: "Connect Telegram",
    later: "Not now",
  },
  ka: {
    guide: { title: "📬 სასარგებლო — Telegram-ში", text: "სეზონური შეხსენებები და სპეციალისტების პასუხები. უფასოდ, სპამის გარეშე." },
    master: { title: "📲 ნუ დაკარგავთ ნაპოვნ სპეციალისტებს", text: "შეინახეთ კონტაქტები Telegram-ში და იქვე მიიღეთ პასუხები." },
    go: "Telegram-ის დაკავშირება",
    later: "ახლა არა",
  },
} as const;

const get = (k: string, s: Storage) => {
  try {
    return s.getItem(k);
  } catch {
    return null;
  }
};
const put = (k: string, v: string, s: Storage) => {
  try {
    s.setItem(k, v);
  } catch {}
};

export function SoftTelegramPrompt({ lang }: { lang: Locale }) {
  const path = usePathname() ?? "";
  const [kind, setKind] = useState<"guide" | "master" | null>(null);

  useEffect(() => {
    setKind(null);
    if (SKIP.test(path) || document.cookie.includes("nm_is_spec=1")) return;
    if (Number(get(KEY, localStorage) ?? 0) > Date.now()) return;
    if (/\/master\/[^/]+$/.test(path)) {
      const seen = new Set((get(SEEN, sessionStorage) ?? "").split(",").filter(Boolean));
      seen.add(path);
      put(SEEN, [...seen].join(","), sessionStorage);
      if (seen.size >= 3) {
        const t = setTimeout(() => setKind("master"), 4000);
        return () => clearTimeout(t);
      }
      return;
    }
    if (/\/guide\/[^/]+$/.test(path)) {
      const onScroll = () => {
        const h = document.documentElement;
        if ((h.scrollTop + window.innerHeight) / h.scrollHeight >= 0.7) {
          setKind("guide");
          window.removeEventListener("scroll", onScroll);
        }
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      return () => window.removeEventListener("scroll", onScroll);
    }
  }, [path]);

  if (!kind) return null;
  const t = T[lang];
  const close = (days: number) => {
    put(KEY, String(Date.now() + days * 86400_000), localStorage);
    setKind(null);
  };
  return (
    <div role="dialog" aria-label={t[kind].title} className="fixed inset-x-3 bottom-24 z-40 mx-auto max-w-sm rounded-2xl border border-line bg-white p-4 shadow-[0_10px_40px_rgba(0,0,0,0.15)] sm:inset-x-auto sm:bottom-6 sm:right-6 lg:bottom-6">
      <button type="button" onClick={() => close(30)} className="absolute right-2 top-2 rounded-full p-1.5 text-muted hover:bg-cream" aria-label={t.later}>
        <X className="h-4 w-4" />
      </button>
      <p className="pr-6 text-[15px] font-bold">{t[kind].title}</p>
      <p className="mt-1 text-[13.5px] text-muted">{t[kind].text}</p>
      <div className="mt-3 flex items-center gap-3">
        <a href="/api/tg-start?p=site" target="_blank" rel="noopener" onClick={() => close(180)} className="btn h-10 bg-[#229ED9] px-4 text-[14px] text-white hover:bg-[#1c89bd]">
          {t.go}
        </a>
        <button type="button" onClick={() => close(30)} className="text-[13px] text-muted underline">
          {t.later}
        </button>
      </div>
    </div>
  );
}
