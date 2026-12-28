import Link from "next/link";
import localFont from "next/font/local";
import { BoardIcon } from "@/components/board/BoardIcon";
import { SiteSearch } from "@/components/SiteSearch";
import { cityIn, type CityScope } from "@/lib/cities";
import type { Locale } from "@/lib/i18n";
import { serviceHref, siteCats } from "@/lib/site-cats";

// Заголовок — фирменный Manrope (как в рекламе и сторис), остальной текст — шрифт сайта
const manrope = localFont({
  src: [
    { path: "../app/fonts/manrope-cyrillic-800-normal.woff2", weight: "800" },
    { path: "../app/fonts/manrope-latin-800-normal.woff2", weight: "800" },
  ],
  display: "swap",
});

const T = {
  ru: { h1: "Услуги и объявления", spec: (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? "специалист" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "специалиста" : "специалистов"}`, all: "Все услуги" },
  en: { h1: "Services and classifieds", spec: (n: number) => `${n} specialists`, all: "All services" },
  ka: { h1: "მომსახურება და განცხადებები", spec: (n: number) => `${n} სპეციალისტი`, all: "ყველა მომსახურება" },
} as const;

/** Верх главной: где ищем, строка поиска и категории. Каждая плитка открывает свою страницу. */
export function HomeTop({ lang, city, count, top, counts }: { lang: Locale; city: CityScope; count: number; top: { id: string; label: string }[]; counts: Record<string, number> }) {
  const t = T[lang];
  const [services, ...rest] = siteCats(lang, city);
  return (
    <section className="border-b border-line bg-cream">
      <div className="mx-auto max-w-6xl px-4 pb-6 pt-5 sm:px-6 sm:pb-9 sm:pt-8">
        <h1 className={`${manrope.className} mb-4 text-[25px] font-extrabold leading-[1.12] tracking-[-0.025em] sm:mb-5 sm:text-[38px]`}>
          {t.h1} <span className="inline-block text-brand">{cityIn(city, lang)}</span>
        </h1>
        <SiteSearch lang={lang} city={city} />
        <div className="mt-4 grid grid-cols-3 gap-2 sm:mt-6 sm:gap-3 lg:grid-cols-[1.75fr_repeat(5,1fr)] lg:grid-rows-2">
          <div className="col-span-3 flex flex-col rounded-2xl bg-white p-4 lg:col-span-1 lg:row-span-2 lg:p-5">
            <Link href={services.href} className="group flex items-center gap-3">
              <BoardIcon name={services.icon} className="h-8 w-8 shrink-0 text-brand" />
              <span>
                <span className="block text-[19px] font-bold leading-tight group-hover:text-brand">{services.label}</span>
                {count > 0 && <span className="text-[13.5px] text-muted">{t.spec(count)}</span>}
              </span>
            </Link>
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-0.5 text-[14.5px] lg:mt-4">
              {top.map((c) => (
                <li key={c.id}>
                  <Link href={serviceHref(lang, c.id, city)} className="inline-block py-1.5 hover:text-brand">
                    {c.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link href={services.href} className="inline-block py-1.5 font-semibold text-brand hover:underline">
                  {t.all}
                </Link>
              </li>
            </ul>
          </div>
          {rest.map((c, i) => (
            <Link key={c.id} href={c.href} className={`flex min-h-[86px] flex-col justify-between gap-2 rounded-2xl bg-white p-2.5 transition min-[400px]:p-3 hover:bg-brand-soft lg:min-h-[104px] lg:p-4 ${i === rest.length - 1 && rest.length % 5 ? "lg:col-span-2" : ""}`}>
              <span className="flex items-start justify-between gap-1">
                <BoardIcon name={c.icon} className="h-7 w-7 text-brand" />
                {counts[c.id] ? <span className="text-[12.5px] text-muted">{counts[c.id]}</span> : null}
              </span>
              <span className={`font-semibold leading-tight tracking-[-0.01em] ${lang === "ka" ? "text-[10.5px] min-[400px]:text-[11.5px] sm:text-[13.5px]" : "text-[12px] min-[400px]:text-[13px] sm:text-[15px]"}`}>{c.label}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
