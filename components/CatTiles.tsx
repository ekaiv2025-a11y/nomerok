import Link from "next/link";
import type { Locale } from "@/lib/i18n/config";
import type { SiteItem } from "@/lib/site-cats";
import { CatArt } from "./CatArt";

/** Плитка категории: название сверху слева, рисунок снизу справа. */
export function CatTile({ item, className = "", onClick }: { item: SiteItem & { n?: number }; className?: string; onClick?: () => void }) {
  return (
    <Link href={item.href} onClick={onClick} className={`group relative block overflow-hidden rounded-2xl bg-[#f3f1ea] transition-colors hover:bg-[#e9e6dc] ${className}`}>
      <span className="relative z-10 block hyphens-auto px-3 pt-2.5 text-[13.5px] font-medium leading-[1.2] [overflow-wrap:anywhere] sm:px-3.5 sm:text-[14.5px]">{item.label}</span>
      {item.art && <CatArt id={item.art} className="absolute bottom-0 right-0 h-[56%] w-[78%]" />}
    </Link>
  );
}

const ALL = { ru: "Все категории", en: "All categories", ka: "ყველა კატეგორია" } as const;

/** Разделы категории плитками. all — куда ведёт последняя плитка «Все категории». */
export function CatTiles({ items, lang, all }: { items: (SiteItem & { n?: number })[]; lang: Locale; all?: string }) {
  // компьютер: один ряд до шести плиток, дальше два ровных ряда
  const total = items.length + (all ? 1 : 0);
  const per = total <= 6 ? total : Math.min(6, Math.ceil(total / 2));
  return (
    <div className="mt-4 grid grid-cols-2 gap-2 min-[430px]:grid-cols-3 md:flex md:flex-wrap" style={{ "--w": `calc((100% - ${(per - 1) * 8}px) / ${per} - 0.5px)` } as React.CSSProperties}>
      {items.map((x) => (
        <CatTile key={x.href} item={x} className="h-[92px] md:h-[100px] md:min-w-0 md:max-w-[380px] md:grow md:basis-(--w)" />
      ))}
      {all && (
        <a href={all} className="flex h-[92px] rounded-2xl bg-[#f3f1ea] px-3.5 pt-2.5 text-[14px] font-medium leading-tight transition-colors hover:bg-[#e9e6dc] md:h-[100px] md:grow md:basis-(--w)">
          {ALL[lang]}
        </a>
      )}
    </div>
  );
}
