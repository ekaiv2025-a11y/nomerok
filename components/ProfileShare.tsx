"use client";

import { useEffect, useState } from "react";
import { Check, Link2, Share2 } from "lucide-react";
import { getDict, type Locale } from "@/lib/i18n";

/** «Поделиться» в карточке контактов: на телефоне — системное меню, на компьютере — ссылка, Telegram, Facebook. */
export function ProfileShare({ url, text, lang }: { url: string; text: string; lang: Locale }) {
  const t = getDict(lang).share;
  const [open, setOpen] = useState(false);
  const [native, setNative] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => setNative(typeof navigator !== "undefined" && !!navigator.share && /Android|iPhone|iPad/i.test(navigator.userAgent)), []);
  const label = lang === "ka" ? "გაზიარება" : lang === "en" ? "Share" : "Поделиться";
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {}
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }
  const item = "flex h-9 items-center gap-2 rounded-lg px-3 text-[14px] hover:bg-cream";
  return (
    <div className="relative flex-1">
      <button
        type="button"
        onClick={() => (native ? navigator.share({ url, text }).catch(() => {}) : setOpen((v) => !v))}
        aria-expanded={open}
        className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-white text-[14px] font-semibold hover:bg-cream"
      >
        <Share2 className="h-4 w-4" aria-hidden /> {label}
      </button>
      {open && (
        <div className="absolute right-0 top-full z-20 mt-1.5 w-52 rounded-xl border border-line bg-white p-1.5 shadow-[0_10px_28px_rgba(28,27,24,0.12)]">
          <button type="button" onClick={copy} className={`${item} w-full`}>
            {copied ? <Check className="h-4 w-4 text-brand" /> : <Link2 className="h-4 w-4" />} {copied ? t.copied : t.copy}
          </button>
          <a className={item} target="_blank" rel="noopener noreferrer" href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`}>
            Telegram
          </a>
          <a className={item} target="_blank" rel="noopener noreferrer" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}>
            Facebook
          </a>
        </div>
      )}
    </div>
  );
}
