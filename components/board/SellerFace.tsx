import { BadgeCheck } from "lucide-react";
import { Img } from "@/components/Img";
import { SELLER } from "@/lib/board";
import type { Rating } from "@/lib/board-profile";
import type { Locale } from "@/lib/i18n/config";
import { PA } from "@/lib/phone-text";
import { Stars } from "./Stars";

/** Кто продаёт: фото, имя, рейтинг, подтверждён ли телефон, с какого числа на доске. */
export function SellerFace({ lang, name, photo, type, rating, phoneOk, since, big, h1 }: { lang: Locale; name: string; photo?: string | null; type: "private" | "company"; rating: Rating | null; phoneOk: boolean; since?: string; big?: boolean; h1?: boolean }) {
  const t = PA[lang];
  const Name = h1 ? "h1" : "p";
  return (
    <div className="flex items-start gap-3.5">
      <span className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-soft font-bold text-brand-dark ${big ? "h-20 w-20 text-[30px]" : "h-14 w-14 text-[21px]"}`}>
        {photo ? <Img src={photo} alt="" sizes={big ? "80px" : "56px"} className="object-cover" /> : (name.trim()[0] ?? "?").toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <Name className={`font-bold leading-snug [overflow-wrap:anywhere] ${big ? "text-[24px]" : "text-[16px]"}`}>{name}</Name>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[14px]">
          {rating ? (
            <>
              <b>{rating.avg.toLocaleString(lang === "en" ? "en" : "ru", { minimumFractionDigits: 1 })}</b>
              <Stars n={rating.avg} />
              <span className="text-muted">{t.reviewsN(rating.count)}</span>
            </>
          ) : (
            <span className="text-muted">{t.noReviews}</span>
          )}
        </p>
        <p className="mt-0.5 text-[13.5px] text-muted">
          {SELLER[type][lang]}
          {since && <span className="block">{t.since(since)}</span>}
        </p>
        {phoneOk && (
          <p className="mt-0.5 flex items-center gap-1 text-[13.5px] text-brand">
            <BadgeCheck className="h-4 w-4 shrink-0" /> {t.phoneOk}
          </p>
        )}
      </div>
    </div>
  );
}
