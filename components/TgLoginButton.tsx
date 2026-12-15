"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import type { Locale } from "@/lib/i18n";

type TgAuthUser = Record<string, string | number>;
declare global {
  interface Window {
    Telegram?: { Login?: { auth: (o: { bot_id: string; request_access?: string; lang?: string }, cb: (u: TgAuthUser | false) => void) => void } };
  }
}

const TG_PATH = "M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z";
const ERR = { ru: "Не получилось войти через Telegram — попробуйте ещё раз или войдите через бота ниже.", en: "Telegram login failed — try again or use the bot below.", ka: "Telegram-ით შესვლა ვერ მოხერხდა — სცადეთ ხელახლა ან ბოტით." } as const;

let loading: Promise<void> | null = null;
function loadScript(): Promise<void> {
  if (window.Telegram?.Login) return Promise.resolve();
  loading ??= new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = "https://telegram.org/js/telegram-widget.js?22";
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => fail(new Error("tg"));
    document.head.appendChild(s);
  });
  return loading;
}

/**
 * «Войти через Telegram» в одно касание: открывается окно Telegram «Разрешить вход на nomerok.ge»,
 * человек подтверждает — и он уже вошёл. Без перехода в бота и без ссылок.
 */
export function TgLoginButton({ botId, lang, intent, next, claim, label, className }: { botId: string; lang: Locale; intent: string; next?: string | null; claim?: string | null; label: string; className?: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);

  async function go() {
    setErr(false);
    setBusy(true);
    try {
      await loadScript();
      window.Telegram!.Login!.auth({ bot_id: botId, request_access: "write", lang }, async (user) => {
        if (!user) return setBusy(false);
        const r = await fetch("/api/auth/telegram", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user, intent, lang, next, claim }) }).catch(() => null);
        const j = r ? await r.json().catch(() => null) : null;
        if (j?.ok && j.url) window.location.href = j.url;
        else {
          setErr(true);
          setBusy(false);
        }
      });
    } catch {
      setErr(true);
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" onClick={go} disabled={busy} data-ev={intent === "join" ? "join_tg_oneclick" : undefined} className={className ?? "btn h-12 w-full gap-2.5 rounded-2xl bg-[#229ED9] text-[15px] text-white hover:bg-[#1c89bd]"}>
        {busy ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
            <path d={TG_PATH} />
          </svg>
        )}
        {label}
      </button>
      {err && <p className="rounded-xl bg-[#fdecea] p-3 text-[14px] text-danger">{ERR[lang]}</p>}
    </>
  );
}
