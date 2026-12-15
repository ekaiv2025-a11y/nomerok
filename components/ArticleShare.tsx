"use client";

import { useEffect, useState } from "react";
import { Check, Link2, Share2 } from "lucide-react";

/** Кнопки «Поделиться» для статей журнала: Telegram, Facebook, VK, X, копировать ссылку; на телефоне — системное меню. */
export function ArticleShare({ url, title, compact = false }: { url: string; title: string; compact?: boolean }) {
  const [copied, setCopied] = useState(false);
  // меню «Поделиться» телефона есть не везде; узнаём после загрузки, чтобы не было расхождения с сервером
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare(typeof navigator !== "undefined" && !!navigator.share), []);
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  const links = [
    { name: "Telegram", href: `https://t.me/share/url?url=${u}&text=${t}`, cls: "bg-[#229ED9] hover:bg-[#1c89bd]" },
    { name: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}`, cls: "bg-[#1877F2] hover:bg-[#1466d6]" },
    { name: "VK", href: `https://vk.com/share.php?url=${u}&title=${t}`, cls: "bg-[#0077FF] hover:bg-[#0066db]" },
    { name: "X", href: `https://x.com/intent/post?url=${u}&text=${t}`, cls: "bg-[#111] hover:bg-black" },
  ];
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Скопируйте ссылку:", url);
    }
  }
  async function native() {
    try {
      await navigator.share({ title, url });
    } catch {
      /* пользователь закрыл меню */
    }
  }
  const btn = `inline-flex items-center gap-1.5 rounded-full font-semibold text-white transition ${compact ? "h-8 px-3 text-[13px]" : "h-9 px-3.5 text-[14px]"}`;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {!compact && <span className="mr-1 text-[14px] font-semibold">Поделиться:</span>}
      {links.map((l) => (
        <a key={l.name} href={l.href} target="_blank" rel="noopener noreferrer nofollow" className={`${btn} ${l.cls}`} aria-label={`Поделиться в ${l.name}`}>
          {l.name}
        </a>
      ))}
      <button type="button" onClick={copy} className={`${btn} bg-cream !text-ink hover:bg-line`}>
        {copied ? <Check className="h-4 w-4 text-brand" /> : <Link2 className="h-4 w-4" />} {copied ? "Скопировано" : "Ссылка"}
      </button>
      {canShare && (
        <button type="button" onClick={native} className={`${btn} bg-cream !text-ink hover:bg-line sm:hidden`} aria-label="Другие приложения">
          <Share2 className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
