import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";

const HOME = { ru: "Главная", en: "Home", ka: "მთავარი" } as const;

/** Путь до страницы: Главная → Услуги → … (сама страница названа в заголовке под ним). */
export function Crumbs({ lang, items = [] }: { lang: Locale; items?: { label: string; href: string }[] }) {
  return (
    <nav aria-label="breadcrumbs" className="no-scrollbar mt-1 flex items-center gap-x-1 overflow-x-auto whitespace-nowrap text-[13.5px] text-muted sm:mt-3 sm:text-[14px]">
      {[{ label: HOME[lang], href: `/${lang}` }, ...items].map((x, i) => (
        <span key={x.href} className="inline-flex items-center gap-1">
          {i > 0 && <ChevronRight className="h-3.5 w-3.5" aria-hidden />}
          <Link href={x.href} className="py-1 hover:text-ink">
            {x.label}
          </Link>
        </span>
      ))}
    </nav>
  );
}
