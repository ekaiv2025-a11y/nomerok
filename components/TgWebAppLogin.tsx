"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";

type TgWebApp = { initData: string; initDataUnsafe?: { user?: { language_code?: string } }; ready: () => void; expand: () => void; checkHomeScreenStatus?: (cb: (s: string) => void) => void; addToHomeScreen?: () => void };

const T = {
  ru: { wait: "Входим в NomerOk…", outside: "Эта страница открывается из бота NomerOk в Telegram: нажмите кнопку меню слева от поля сообщения.", fail: "Не получилось войти автоматически.", open: "Открыть сайт" },
  en: { wait: "Signing you in to NomerOk…", outside: "This page opens from the NomerOk bot in Telegram: tap the menu button next to the message field.", fail: "Couldn't sign you in automatically.", open: "Open the site" },
  ka: { wait: "შესვლა NomerOk-ში…", outside: "ეს გვერდი NomerOk-ის ბოტიდან იხსნება Telegram-ში: დააჭირეთ მენიუს ღილაკს.", fail: "ავტომატურად შესვლა ვერ მოხერხდა.", open: "საიტის გახსნა" },
} as const;

/** Внутри Telegram: берём подписанные данные пользователя, сервер проверяет их и ставит вход. */
export function TgWebAppLogin({ lang }: { lang: Locale }) {
  const t = T[lang];
  const [state, setState] = useState<"wait" | "outside" | "fail">("wait");
  useEffect(() => {
    let tries = 0;
    const go = async () => {
      const app = (window as unknown as { Telegram?: { WebApp?: TgWebApp } }).Telegram?.WebApp;
      if (!app) {
        if (++tries < 20) return void setTimeout(go, 150);
        return setState("outside");
      }
      app.ready();
      app.expand();
      if (!app.initData) return setState("outside");
      try {
        // язык — как в Telegram у человека (кнопка меню одна для всех)
        const lc = (app.initDataUnsafe?.user?.language_code ?? "").slice(0, 2);
        const l = lc === "ka" || lc === "en" ? lc : lc === "ru" ? "ru" : lang;
        const r = await fetch("/api/tg-webapp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ initData: app.initData, lang: l }) });
        const d = await r.json().catch(() => ({}));
        if (d.ok && d.to) {
          const go = () => window.location.replace(d.to);
          // один раз предлагаем значок на главном экране телефона (Telegram сам покажет системное окно)
          let asked = "1";
          try {
            asked = localStorage.getItem("nm_hs_asked") ?? "";
            localStorage.setItem("nm_hs_asked", "1");
          } catch {}
          if (!asked && app.checkHomeScreenStatus && app.addToHomeScreen) {
            let done = false;
            app.checkHomeScreenStatus((st) => {
              if (st === "missing") app.addToHomeScreen?.();
              done = true;
              setTimeout(go, 400);
            });
            return void setTimeout(() => !done && go(), 1500);
          }
          return go();
        }
      } catch {}
      setState("fail");
    };
    go();
  }, [lang]);
  if (state === "wait")
    return (
      <p className="flex items-center justify-center gap-2 text-[16px] text-muted">
        <Loader2 className="h-5 w-5 animate-spin" /> {t.wait}
      </p>
    );
  return (
    <div>
      <p className="text-[16px]">{state === "outside" ? t.outside : t.fail}</p>
      <a href={`/${lang}`} className="btn-primary mt-4 h-11 px-6">
        {t.open}
      </a>
    </div>
  );
}
