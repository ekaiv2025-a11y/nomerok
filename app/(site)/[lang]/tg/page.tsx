import type { Metadata } from "next";
import Script from "next/script";
import { langOf, type LangParams } from "@/lib/i18n/page";
import { TgWebAppLogin } from "@/components/TgWebAppLogin";

const META = {
  ru: ["NomerOk — специалисты по всей Грузии", "Мастера, репетиторы, врачи и другие специалисты в Батуми, Тбилиси и других городах Грузии. Контакты напрямую. Не нашли нужного — оставьте заявку, и специалисты сами напишут."],
  en: ["NomerOk — specialists across Georgia", "Handymen, tutors, doctors and other specialists in Batumi, Tbilisi and other cities of Georgia. Contact them directly or leave a request."],
  ka: ["NomerOk — სპეციალისტები მთელ საქართველოში", "ხელოსნები, რეპეტიტორები, ექიმები და სხვა სპეციალისტები ბათუმში, თბილისში და საქართველოს სხვა ქალაქებში. დაუკავშირდით პირდაპირ."],
} as const;

export async function generateMetadata({ params }: LangParams): Promise<Metadata> {
  const lang = await langOf(params);
  const [title, description] = META[lang];
  return { title: { absolute: title }, description, openGraph: { title, description }, robots: { index: false } };
}

/** Страница, которую открывает кнопка меню бота внутри Telegram: входит без пароля и ведёт в кабинет. */
export default async function TgApp({ params }: LangParams) {
  const lang = await langOf(params);
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <Script src="https://telegram.org/js/telegram-web-app.js" strategy="afterInteractive" />
      <TgWebAppLogin lang={lang} />
    </div>
  );
}
