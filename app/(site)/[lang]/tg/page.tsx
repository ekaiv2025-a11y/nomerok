import type { Metadata } from "next";
import Script from "next/script";
import { langOf, type LangParams } from "@/lib/i18n/page";
import { TgWebAppLogin } from "@/components/TgWebAppLogin";

export const metadata: Metadata = { robots: { index: false } };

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
