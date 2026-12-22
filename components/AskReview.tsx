"use client";

import { useState } from "react";
import { ASK_REVIEW, askReviewShare } from "@/lib/ask-review";
import type { Locale } from "@/lib/i18n/config";

/** Кабинет → «Отзывы»: готовое сообщение клиенту со ссылкой на отзыв. */
export function AskReview({ lang, reviewUrl }: { lang: Locale; reviewUrl: string }) {
  const t = ASK_REVIEW[lang];
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-4 rounded-2xl border border-brand/25 bg-brand-soft p-4">
      <h3 className="text-[16px] font-bold">⭐ {t.title}</h3>
      <p className="mt-1 text-[14px] leading-relaxed text-[#3d5a4c]">{t.hint}</p>
      <p className="mt-3 rounded-xl bg-white p-3 text-[14px] leading-relaxed [overflow-wrap:anywhere]">
        {t.msg}
        <br />
        <span className="text-brand">{reviewUrl}</span>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href={askReviewShare(lang, reviewUrl)} target="_blank" rel="noopener noreferrer" className="btn-primary h-11 px-5 text-[14.5px]">
          {t.send}
        </a>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(`${t.msg}\n${reviewUrl}`);
              setCopied(true);
            } catch {}
          }}
          className="btn-ghost h-11 bg-white px-5 text-[14.5px]"
        >
          {copied ? t.copied : t.copy}
        </button>
      </div>
    </div>
  );
}
