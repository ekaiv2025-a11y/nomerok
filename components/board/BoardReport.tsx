"use client";

import { useState } from "react";
import { BT } from "@/lib/board-text";
import type { Locale } from "@/lib/i18n/config";

/** «Пожаловаться» на объявление. */
export function BoardReport({ id, lang }: { id: string; lang: Locale }) {
  const t = BT[lang];
  const [done, setDone] = useState(false);
  if (done) return <p className="text-[14px] text-muted">{t.reportThanks}</p>;
  return (
    <details className="text-[14px]">
      <summary className="cursor-pointer text-muted hover:text-ink">{t.report}</summary>
      <p className="mt-3 font-semibold">{t.reportWhy}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {Object.entries(t.reasons).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={async () => {
              setDone(true);
              await fetch("/api/board/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, reason: k }) }).catch(() => null);
            }}
            className="rounded-full border border-line px-3 py-1.5 hover:border-ink"
          >
            {label}
          </button>
        ))}
      </div>
    </details>
  );
}
