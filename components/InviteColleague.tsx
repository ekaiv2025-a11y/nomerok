"use client";

import { useState } from "react";
import { INVITE_TEXT, INVITE_UI, inviteLink, inviteShareUrl } from "@/lib/invite";
import type { Locale } from "@/lib/i18n";

/** Кабинет → «Продвижение»: пригласить знакомого мастера (сообщение уходит от имени специалиста). */
export function InviteColleague({ lang }: { lang: Locale }) {
  const t = INVITE_UI[lang];
  const full = `${INVITE_TEXT[lang]} ${inviteLink(lang)}`;
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator !== "undefined" && "share" in navigator;
  return (
    <section id="invite" className="rounded-2xl border border-line bg-white p-5">
      <h2 className="text-[18px] font-bold">{t.title}</h2>
      <p className="mt-1 text-[14px] leading-relaxed text-muted">{t.lead}</p>
      <p className="mt-3 whitespace-pre-line rounded-xl bg-cream p-3 text-[14px] leading-relaxed">{full}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href={inviteShareUrl(lang)} target="_blank" rel="noopener noreferrer" data-ev="invite_tg" className="btn h-10 bg-[#229ED9] px-4 text-[14px] text-white hover:bg-[#1c89bd]">
          {t.send}
        </a>
        <button
          type="button"
          className="btn-ghost h-10 px-4 text-[14px]"
          onClick={() => {
            navigator.clipboard?.writeText(full).then(() => setCopied(true)).catch(() => {});
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? t.copied : t.copy}
        </button>
        {canShare && (
          <button type="button" className="btn-ghost h-10 px-4 text-[14px]" onClick={() => navigator.share({ text: full }).catch(() => {})}>
            {t.share}
          </button>
        )}
      </div>
    </section>
  );
}
