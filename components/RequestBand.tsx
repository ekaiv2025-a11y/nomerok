import Link from "next/link";
import { ClipboardList } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";

const T = {
  ru: { h: "Не нашли подходящего специалиста?", p: "Оставьте заявку: напишите, что нужно сделать. Её получат специалисты этого направления, и те, кто свободен, ответят вам сами.", b: "Оставить заявку" },
  en: { h: "Didn't find the right specialist?", p: "Leave a request: describe what you need. Specialists in this field will get it, and those who are free will message you.", b: "Leave a request" },
  ka: { h: "ვერ იპოვეთ შესაფერისი სპეციალისტი?", p: "დატოვეთ განაცხადი: დაწერეთ, რა უნდა გაკეთდეს. მას მიიღებენ ამ მიმართულების სპეციალისტები და თავისუფლები თავად გიპასუხებენ.", b: "განაცხადის დატოვება" },
} as const;

/** Заявка — запасной путь: показываем после списка специалистов, а не вместо поиска. */
export function RequestBand({ lang, href, className = "" }: { lang: Locale; href: string; className?: string }) {
  const t = T[lang];
  return (
    <div className={`flex flex-col gap-3 rounded-3xl bg-brand-soft p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-8 sm:p-6 ${className}`}>
      <div>
        <p className="text-[18px] font-bold leading-snug text-brand-dark">{t.h}</p>
        <p className="mt-1 max-w-[62ch] text-[14.5px] leading-relaxed text-[#3d5a4c]">{t.p}</p>
      </div>
      <Link href={href} className="btn-primary h-12 shrink-0 px-6 text-[15px]">
        <ClipboardList className="h-5 w-5" aria-hidden /> {t.b}
      </Link>
    </div>
  );
}
