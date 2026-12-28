import type { Metadata } from "next";
import Link from "next/link";
import { getDict, href } from "@/lib/i18n";
import { langOf, pageMeta, type LangParams } from "@/lib/i18n/page";

/* Объявления и кнопка «Выбрать услугу»: сначала ищем сами, заявка — если не нашли. */
const ADS = {
  ru: { h: "Купить и продать", li: ["Откройте «Объявления», выберите категорию, город и фильтры. Напишите продавцу на сайте или откройте его телефон.", "Чтобы продать своё, нажмите «Разместить объявление», выберите категорию и войдите по почте. Мы посмотрим объявление и опубликуем его, обычно в течение дня. Это бесплатно."], cta: "Выбрать услугу", board: "Смотреть объявления" },
  en: { h: "Buy and sell", li: ["Open “Classifieds”, choose a category, a city and filters. Message the seller on the site or open their phone number.", "To sell something, tap “Post an ad”, choose a category and sign in with your email. We look at the ad and publish it, usually within a day. It's free."], cta: "Choose a service", board: "Browse ads" },
  ka: { h: "ყიდვა და გაყიდვა", li: ["გახსენით «განცხადებები», აირჩიეთ კატეგორია, ქალაქი და ფილტრები. მიწერეთ გამყიდველს საიტზე ან გახსენით მისი ტელეფონი.", "გასაყიდად დააჭირეთ «განცხადების განთავსებას», აირჩიეთ კატეგორია და შედით ელფოსტით. განცხადებას ვნახავთ და გამოვაქვეყნებთ, ჩვეულებრივ ერთ დღეში. უფასოა."], cta: "მომსახურების არჩევა", board: "განცხადებების ნახვა" },
} as const;

export async function generateMetadata({ params }: LangParams): Promise<Metadata> {
  const lang = await langOf(params);
  return pageMeta(lang, "/how", getDict(lang).meta.how);
}

export default async function HowPage({ params }: LangParams) {
  const lang = await langOf(params);
  const t = getDict(lang).how;
  return (
    <div className="prose-page mx-auto max-w-2xl px-4 py-8 sm:py-12">
      <h1 className="text-[26px] font-bold sm:text-[32px]">{t.title}</h1>
      <h2>{t.clientsTitle}</h2>
      <ul>
        {t.clients.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ul>
      <h2>{ADS[lang].h}</h2>
      <ul>
        {ADS[lang].li.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
      <h2 id="specialists">{t.specialistsTitle}</h2>
      <ul>
        {t.specialists.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ul>
      <h2>{t.reviewsTitle}</h2>
      <p>{t.reviews}</p>
      <div className="mt-8 flex flex-wrap gap-2">
        <Link href={href(lang, "/services")} className="btn-primary">
          {ADS[lang].cta}
        </Link>
        <Link href={href(lang, "/board")} className="btn-ghost">
          {ADS[lang].board}
        </Link>
        <Link href={href(lang, "/join")} className="btn-ghost">
          {t.ctaJoin}
        </Link>
      </div>
    </div>
  );
}
