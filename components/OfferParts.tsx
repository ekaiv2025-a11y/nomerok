"use client";

import Link from "next/link";
import { useState } from "react";
import { Loader2, MapPin } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { formatPhone } from "@/lib/phone";
import { Img } from "./Img";

/* Общие части карточек специалиста и объявления: в списках они выглядят одинаково. */

const T = {
  ru: { phone: "Показать телефон", write: "Написать", none: "Нет отзывов" },
  en: { phone: "Show phone", write: "Message", none: "No reviews yet" },
  ka: { phone: "ტელეფონის ჩვენება", write: "მიწერა", none: "შეფასებები არ არის" },
} as const;
const btn = "flex h-10 w-full items-center justify-center rounded-xl bg-[#f1efe8] px-2 text-center text-[14px] font-medium leading-tight transition-colors hover:bg-[#e6e3d8]";

/** Анкета из открытого реестра: телефоны и так видны на её странице. */
export function RowPhoneLink({ href, lang }: { href: string; lang: Locale }) {
  return (
    <Link href={href} className={btn}>
      {T[lang].phone}
    </Link>
  );
}

/** «Показать телефон» прямо в списке: номер приходит только по нажатию. Не вышло — открываем саму страницу. */
export function RowPhone({ kind, id, lang, page }: { kind: "master" | "ad" | "flat"; id: string; lang: Locale; page: string }) {
  const [tel, setTel] = useState<{ tel: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  if (tel)
    return (
      <a href={`tel:${tel.tel}`} className={`${btn} !bg-brand-soft font-semibold text-brand-dark`}>
        {tel.text}
      </a>
    );
  return (
    <button
      type="button"
      disabled={busy}
      className={btn}
      onClick={async () => {
        setBusy(true);
        const d = await (kind === "master" ? fetch("/api/contacts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ masterId: id, lang }) }) : fetch(`/api/${kind === "flat" ? "realty" : "board"}/contact?id=${id}`))
          .then((r) => r.json())
          .catch(() => null);
        setBusy(false);
        if (d?.ok && d.phone) setTel(kind === "master" ? { tel: d.phone, text: formatPhone(d.phone) } : { tel: d.tel ?? d.phone.replace(/[^\d+]/g, ""), text: d.phone });
        // номера нет, есть Telegram или Instagram — они на странице специалиста
        else window.location.href = `${page}#contact`;
      }}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-label={T[lang].phone} /> : T[lang].phone}
    </button>
  );
}

export function RowWrite({ href, lang }: { href: string; lang: Locale }) {
  return (
    <Link href={href} className={btn}>
      {T[lang].write}
    </Link>
  );
}

const Star = () => (
  <svg viewBox="0 0 20 20" className="inline h-[15px] w-[15px] -translate-y-px text-[#e5a50a]" aria-hidden>
    <path fill="currentColor" d="M10 1.500l2.600 5.300 5.900.9-4.200 4.100 1 5.800L10 14.900l-5.300 2.700 1-5.800L1.500 7.700l5.900-.9L10 1.500z" />
  </svg>
);

/** «Олег ★ 5,0 (6)» — под ценой в плитке. */
export function Who({ name, rating, lang }: { name: string; rating?: { avg: number; count: number } | null; lang: Locale }) {
  return (
    <span className="flex min-w-0 items-baseline gap-1.5 text-[13.5px] leading-snug">
      <span className="truncate">{name}</span>
      {rating && (
        <span className="shrink-0">
          <Star /> {rating.avg.toLocaleString(lang === "en" ? "en" : "ru", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} <span className="text-muted">({rating.count})</span>
        </span>
      )}
    </span>
  );
}

/** Колонка справа в строке списка: кто предлагает, оценка, кнопки. */
export function RowSide({ name, href, rating, note, lang, children, plain = false }: { name: string; href: string; /** без строки об отзывах */ plain?: boolean; rating?: { avg: number; count: number } | null; note?: string | null; lang: Locale; children?: React.ReactNode }) {
  return (
    <div className="hidden w-[190px] shrink-0 lg:block">
      <Link href={href} className="line-clamp-2 text-[15px] font-medium leading-snug [overflow-wrap:anywhere] hover:text-brand">
        {name}
      </Link>
      {!plain && <p className="mt-0.5 text-[14px]">
        {rating ? (
          <>
            <Star /> <b>{rating.avg.toLocaleString(lang === "en" ? "en" : "ru", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</b> <span className="text-muted">({rating.count})</span>
          </>
        ) : (
          <span className="text-muted">{T[lang].none}</span>
        )}
      </p>}
      {note && <p className="mt-1 inline-block rounded-md bg-brand-soft px-2 py-0.5 text-[13px] leading-snug text-brand-dark">{note}</p>}
      {children && <div className="mt-3 space-y-2">{children}</div>}
    </div>
  );
}

export function Place({ children, icon = true }: { children: React.ReactNode; icon?: boolean }) {
  return (
    <span className="mt-0.5 flex items-start gap-1 text-[13.5px] leading-snug text-muted">
      {icon && <MapPin className="mt-[2px] h-[14px] w-[14px] shrink-0" strokeWidth={1.75} aria-hidden />}
      <span className="line-clamp-2 [overflow-wrap:anywhere]">{children}</span>
    </span>
  );
}

/** Две маленькие фотографии под главной — в строке списка на компьютере. */
export function RowThumbs({ photos }: { photos: string[] }) {
  if (photos.length < 2) return null;
  return (
    <span className="mt-1.5 hidden grid-cols-2 gap-1.5 lg:grid" aria-hidden>
      {photos.slice(0, 2).map((u, i) => (
        <span key={u} className={`relative block aspect-square overflow-hidden bg-cream ${i ? "rounded-br-2xl" : "rounded-bl-2xl"}`}>
          <Img src={u} alt="" sizes="110px" className="object-cover" />
        </span>
      ))}
    </span>
  );
}
