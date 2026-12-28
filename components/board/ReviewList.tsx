"use client";

import { useState } from "react";
import type { PublicReview } from "@/lib/board-profile";
import { boardDay } from "@/lib/board-text";
import type { Locale } from "@/lib/i18n/config";
import { PA } from "@/lib/phone-text";
import { Stars } from "./Stars";

/** Отзывы о продавце. mine — его собственная страница: можно ответить. */
export function ReviewList({ list, lang, mine }: { list: PublicReview[]; lang: Locale; mine?: boolean }) {
  const t = PA[lang];
  if (!list.length) return <p className="mt-2 text-[15px] text-muted">{t.noReviews}</p>;
  return (
    <ul className="mt-2 divide-y divide-line">
      {list.map((r) => (
        <li key={r.id} className="py-4">
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <b className="text-[15px]">{r.author_name || "—"}</b>
            <span role="img" aria-label={`${r.stars}/5`}>
              <Stars n={r.stars} />
            </span>
            <span className="text-[13px] text-muted">{boardDay(r.created_at, lang)}</span>
          </p>
          <p className="mt-0.5 text-[13.5px] text-muted">
            {t.outcome[r.outcome]}
            {r.item_title ? `: ${r.item_title}` : ""}
          </p>
          {r.text && <p className="mt-1.5 max-w-[68ch] whitespace-pre-line text-[15px] leading-relaxed [overflow-wrap:anywhere]">{r.text}</p>}
          {mine ? (
            <Reply id={r.id} was={r.reply} lang={lang} />
          ) : (
            r.reply && (
              <div className="mt-2.5 max-w-[68ch] rounded-xl bg-cream p-3">
                <p className="text-[13px] font-semibold">{t.sellerReply}</p>
                <p className="mt-0.5 whitespace-pre-line text-[14.5px] [overflow-wrap:anywhere]">{r.reply}</p>
              </div>
            )
          )}
        </li>
      ))}
    </ul>
  );
}

function Reply({ id, was, lang }: { id: string; was: string | null; lang: Locale }) {
  const t = PA[lang];
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(was ?? "");
  const [saved, setSaved] = useState(was);
  const [err, setErr] = useState(false);
  async function send() {
    setErr(false);
    const r = await fetch("/api/board/review", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, reply: text }) })
      .then((x) => x.json())
      .catch(() => null);
    if (!r?.ok) return setErr(true);
    setSaved(text.trim() || null);
    setOpen(false);
  }
  if (!open)
    return (
      <div className="mt-2">
        {saved && <p className="mb-1.5 max-w-[68ch] whitespace-pre-line rounded-xl bg-cream p-3 text-[14.5px] [overflow-wrap:anywhere]">{saved}</p>}
        <button type="button" onClick={() => setOpen(true)} className="text-[14px] font-semibold text-brand hover:underline">
          {saved ? t.editReply : t.reply}
        </button>
      </div>
    );
  return (
    <div className="mt-2 max-w-[68ch]">
      <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={600} rows={3} placeholder={t.replyPh} aria-label={t.reply} className="field" autoFocus />
      {err && <p className="mt-1 text-[13.5px] text-danger">{t.err.net}</p>}
      <button type="button" onClick={send} className="btn-primary mt-2 h-10 px-5 text-[14px]">
        {t.save}
      </button>
    </div>
  );
}
