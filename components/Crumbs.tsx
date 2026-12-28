import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";

const HOME = { ru: "Главная", en: "Home", ka: "მთავარი" } as const;

/** Путь до страницы: Главная → Услуги → … (сама страница названа в заголовке под ним). */
export function Crumbs({ lang, items = [] }: { lang: Locale; items?: { label: string; href: string }[] }) {
  return (
    <nav aria-label="breadcrumbs" className="mt-4 flex flex-wrap items-center gap-x-1 text-[14px] text-muted sm:mt-5">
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
