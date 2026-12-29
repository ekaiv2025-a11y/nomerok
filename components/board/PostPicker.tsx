import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { catOf } from "@/lib/board";
import type { Locale } from "@/lib/i18n/config";
import { siteCats } from "@/lib/site-cats";
import { CatArt } from "../CatArt";

const T = {
  ru: { h: "Что размещаете?", free: "Бесплатно. Сначала выберите категорию.", services: "Анкета специалиста с ценами, фото работ и отзывами", realty: "Сдать или продать квартиру, дом, участок", back: "Все категории", pick: "Выберите раздел" },
  en: { h: "What are you posting?", free: "It's free. Choose a category first.", services: "A specialist profile with prices, work photos and reviews", realty: "Rent out or sell a flat, a house or land", back: "All categories", pick: "Choose a section" },
  ka: { h: "რას ათავსებთ?", free: "უფასოა. ჯერ აირჩიეთ კატეგორია.", services: "სპეციალისტის ანკეტა ფასებით, ნამუშევრებითა და შეფასებებით", realty: "ბინის, სახლის ან მიწის გაქირავება და გაყიდვა", back: "ყველა კატეგორია", pick: "აირჩიეთ განყოფილება" },
} as const;

/** «Разместить объявление», первый шаг: категория, потом её раздел. Услуги — это анкета, недвижимость — своя форма. */
export function PostPicker({ lang, cat: id }: { lang: Locale; cat?: string }) {
  const t = T[lang];
  const cat = catOf(id);
  const row = "flex min-h-[60px] items-center gap-4 px-4 py-3 hover:bg-cream";
  if (cat)
    return (
      <div className="mx-auto max-w-2xl">
        <Link href={`/${lang}/board/new`} className="-ml-1 inline-flex items-center gap-0.5 py-1 text-[14.5px] text-muted hover:text-brand">
          <ChevronLeft className="h-4 w-4" aria-hidden /> {t.back}
        </Link>
        <h1 className="mt-1 text-[26px] font-bold leading-tight sm:text-[32px]">{cat.label[lang]}</h1>
        <p className="mt-1.5 text-[15px] text-muted">{t.pick}</p>
        <ul className="mt-5 divide-y divide-line overflow-hidden rounded-2xl border border-line">
          {cat.subs.map((s) => (
            <li key={s.id}>
              <Link href={`/${lang}/board/new?cat=${cat.id}&sub=${s.id}`} className={`${row} text-[16px] font-medium`}>
                <CatArt id={`${cat.id}/${s.id}`} className="h-9 w-12 shrink-0" />
                <span className="flex-1">{s.label[lang]}</span>
                <ChevronRight className="h-5 w-5 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-[26px] font-bold leading-tight sm:text-[32px]">{t.h}</h1>
      <p className="mt-1.5 text-[15px] text-muted">{t.free}</p>
      <ul className="mt-5 divide-y divide-line overflow-hidden rounded-2xl border border-line">
        {siteCats(lang, "all").map((c) => {
          const note = c.id === "services" ? t.services : c.id === "realty" ? t.realty : null;
          return (
            <li key={c.id}>
              <Link href={c.id === "services" ? `/${lang}/join` : c.id === "realty" ? `/${lang}/realty/add` : `/${lang}/board/new?cat=${c.id}`} className={row}>
                <CatArt id={c.id} className="h-9 w-12 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-semibold leading-snug">{c.label}</span>
                  {note && <span className="block text-[13.5px] leading-snug text-muted">{note}</span>}
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
