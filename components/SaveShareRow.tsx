"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Heart, Link2, Send, Share2 } from "lucide-react";
import { readFavs, writeFavs } from "./FavButton";
import { getDict, type Locale } from "@/lib/i18n";

const T = {
  ru: { save: "Сохранить", saved: "Сохранено", fav: "В избранное на сайте", favOn: "Убрать из избранного", tg: "Прислать контакты в Telegram", share: "Поделиться" },
  en: { save: "Save", saved: "Saved", fav: "Add to favourites", favOn: "Remove from favourites", tg: "Send contacts to Telegram", share: "Share" },
  ka: { save: "შენახვა", saved: "შენახულია", fav: "რჩეულებში", favOn: "რჩეულებიდან ამოღება", tg: "კონტაქტები Telegram-ში", share: "გაზიარება" },
} as const;

/** Одна тихая строка под кнопками связи: «Сохранить» (в избранное или контакты в Telegram) и «Поделиться». */
export function SaveShareRow({ slug, tgHref, url, text, lang }: { slug: string; tgHref: string | null; url: string; text: string; lang: Locale }) {
  const t = T[lang];
  const tc = getDict(lang).share;
  const [open, setOpen] = useState<"" | "save" | "share">("");
  const [fav, setFav] = useState(false);
  const [copied, setCopied] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sync = () => setFav(readFavs().includes(slug));
    sync();
    window.addEventListener("nm:fav", sync);
    return () => window.removeEventListener("nm:fav", sync);
  }, [slug]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen("");
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const toggleFav = () => {
    const list = readFavs();
    const removing = list.includes(slug);
    writeFavs(removing ? list.filter((s) => s !== slug) : [slug, ...list].slice(0, 100));
    fetch("/api/my", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(removing ? { action: "favs", slugs: [], removed: [slug] } : { action: "favs", slugs: [slug] }) }).catch(() => {});
    setOpen("");
  };
  const share = () => {
    if (/Android|iPhone|iPad/i.test(navigator.userAgent) && navigator.share) navigator.share({ url, text }).catch(() => {});
    else setOpen(open === "share" ? "" : "share");
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {}
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const quiet = "flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg text-[14px] font-semibold text-[#3a3935] hover:bg-cream";
  const item = "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[14px] hover:bg-cream";
  return (
    <div ref={box} className="relative flex gap-1">
      <button type="button" onClick={() => (tgHref ? setOpen(open === "save" ? "" : "save") : toggleFav())} aria-expanded={open === "save"} className={quiet}>
        <Heart className={`h-4 w-4 ${fav ? "fill-[#e0475b] text-[#e0475b]" : ""}`} aria-hidden /> {fav ? t.saved : t.save}
      </button>
      <span className="my-2 w-px bg-line" aria-hidden />
      <button type="button" onClick={share} aria-expanded={open === "share"} className={quiet}>
        <Share2 className="h-4 w-4" aria-hidden /> {t.share}
      </button>
      {open && (
        <div className="absolute inset-x-0 top-full z-20 mt-1.5 rounded-xl border border-line bg-white p-1.5 shadow-[0_10px_28px_rgba(28,27,24,0.12)]">
          {open === "save" ? (
            <>
              <button type="button" onClick={toggleFav} className={item}>
                <Heart className={`h-4 w-4 ${fav ? "fill-[#e0475b] text-[#e0475b]" : ""}`} aria-hidden /> {fav ? t.favOn : t.fav}
              </button>
              {tgHref && (
                <a href={tgHref} target="_blank" rel="noopener" className={item} onClick={() => setOpen("")}>
                  <Send className="h-4 w-4 text-[#229ED9]" aria-hidden /> {t.tg}
                </a>
              )}
            </>
          ) : (
            <>
              <button type="button" onClick={copy} className={item}>
                {copied ? <Check className="h-4 w-4 text-brand" /> : <Link2 className="h-4 w-4" />} {copied ? tc.copied : tc.copy}
              </button>
              <a className={item} target="_blank" rel="noopener noreferrer" href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`}>
                <Send className="h-4 w-4 text-[#229ED9]" aria-hidden /> Telegram
              </a>
              <a className={item} target="_blank" rel="noopener noreferrer" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}>
                <span className="flex h-4 w-4 items-center justify-center rounded-sm bg-[#1877F2] text-[10px] font-bold text-white">f</span> Facebook
              </a>
            </>
          )}
        </div>
      )}
    </div>
  );
}
