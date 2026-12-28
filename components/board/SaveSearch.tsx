"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Bell, BellRing } from "lucide-react";
import { BT } from "@/lib/board-text";
import type { Locale } from "@/lib/i18n/config";

/** «Сообщать о новых»: сохраняет текущий поиск, новые объявления приходят в Telegram. */
export function SaveSearch({ lang, cat, sub, qs }: { lang: Locale; cat?: string; sub?: string; qs: string }) {
  const t = BT[lang];
  const path = usePathname();
  const [state, setState] = useState<"" | "busy" | "ok" | "exists" | "limit" | "fail">("");
  const msg = state === "ok" ? t.saved : state === "exists" ? t.savedAlready : state === "limit" ? t.savedLimit : state === "fail" ? t.phoneFail : "";
  const done = state === "ok" || state === "exists";
  return (
    <button
      type="button"
      disabled={state === "busy" || done}
      title={t.saveHint}
      onClick={async () => {
        setState("busy");
        const r = await fetch("/api/board/alert", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lang, cat, sub, qs }) }).catch(() => null);
        if (r?.status === 401) {
          location.href = `/${lang}/login?as=client&next=${encodeURIComponent(`${path}${qs ? `?${qs}` : ""}`)}`;
          return;
        }
        const d = await r?.json().catch(() => null);
        setState(d?.state ?? "fail");
      }}
      className="btn-ghost h-10 px-4 text-[14px] disabled:opacity-100"
    >
      {done ? <BellRing className="h-4 w-4 text-brand" /> : <Bell className="h-4 w-4" />}
      <span aria-live="polite">{msg || t.saveSearch}</span>
    </button>
  );
}
