"use client";

import { useEffect, useState } from "react";

type App = { shareToStory?: (url: string, p?: { text?: string }) => void };

/** Кабинет, открытый внутри Telegram: выложить свою карточку в сторис Telegram. */
export function TgStoryButton({ media, text, label }: { media: string; text: string; label: string }) {
  const [app, setApp] = useState<App | null>(null);
  useEffect(() => {
    let n = 0;
    const t = setInterval(() => {
      const a = (window as unknown as { Telegram?: { WebApp?: App & { initData?: string } } }).Telegram?.WebApp;
      if (a?.shareToStory && a.initData !== undefined) {
        setApp(a);
        clearInterval(t);
      } else if (++n > 20) clearInterval(t);
    }, 200);
    return () => clearInterval(t);
  }, []);
  if (!app?.shareToStory) return null;
  return (
    <button type="button" onClick={() => app.shareToStory?.(media, { text: text.slice(0, 200) })} className="btn h-11 w-full bg-[#229ED9] text-[15px] text-white hover:bg-[#1c89bd]">
      📸 {label}
    </button>
  );
}
