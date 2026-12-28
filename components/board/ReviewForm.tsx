"use client";

import { useState } from "react";
import { Loader2, Star } from "lucide-react";
import type { ReviewOutcome } from "@/lib/board-profile";
import type { Locale } from "@/lib/i18n/config";
import { PA } from "@/lib/phone-text";

/** Отзыв о продавце — из переписки, после его ответа. */
export function ReviewForm({ chat, lang }: { chat: string; lang: Locale }) {
  const t = PA[lang];
  const [stars, setStars] = useState(0);
  const [outcome, setOutcome] = useState<ReviewOutcome>("deal");
  const [text, setText] = useState("");
  const [state, setState] = useState<"" | "busy" | "done" | "err">("");
  async function send() {
    setState("busy");
    const r = await fetch("/api/board/review", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat, stars, outcome, text }) })
      .then((x) => x.json())
      .catch(() => null);
    setState(r?.ok ? "done" : "err");
  }
  if (state === "done")
    return (
      <p className="border-b border-line bg-brand-soft px-4 py-3 text-[14.5px] text-brand-dark" role="status">
        {t.reviewSent}
      </p>
    );
  return (
    <details className="border-b border-line">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2.5 text-[14px] font-semibold text-brand hover:bg-cream [&::-webkit-details-marker]:hidden">
        <Star className="h-4 w-4" /> {t.leave}
      </summary>
      <div className="max-h-[50dvh] space-y-3 overflow-y-auto px-4 pb-4 pt-1">
        <div className="flex flex-wrap items-center gap-x-3" role="radiogroup" aria-label={t.stars}>
          <span className="flex">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n}: ${t.starN[n - 1]}`} onClick={() => setStars(n)} className="flex h-11 w-10 items-center justify-center">
                <Star className={`h-7 w-7 ${n <= stars ? "fill-accent text-accent" : "text-muted"}`} strokeWidth={1.5} />
              </button>
            ))}
          </span>
          {stars > 0 && <span className="text-[14px] text-muted">{t.starN[stars - 1]}</span>}
        </div>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t.how}>
          {(["deal", "nodeal", "talk"] as const).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={outcome === k} onClick={() => setOutcome(k)} className={`rounded-full border px-3.5 py-2 text-[13.5px] font-medium ${outcome === k ? "border-brand bg-brand text-white" : "border-line hover:border-brand"}`}>
              {t.outcome[k]}
            </button>
          ))}
        </div>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={1500} placeholder={t.reviewPh} aria-label={t.reviewPh} className="field" />
        {state === "err" && <p className="text-[13.5px] text-danger">{t.err.net}</p>}
        <button type="button" onClick={send} disabled={!stars || state === "busy"} className="btn-primary h-11 px-5 text-[14px]">
          {state === "busy" && <Loader2 className="h-4 w-4 animate-spin" />} {t.sendReview}
        </button>
      </div>
    </details>
  );
}
