import { LoginBox } from "@/components/LoginBox";
import { BT } from "@/lib/board-text";
import type { Locale } from "@/lib/i18n/config";
import { providerEnabled } from "@/lib/oauth";
import { telegramBotId } from "@/lib/telegram";

/** Вход перед подачей объявления и перепиской. */
export function BoardLogin({ lang, next }: { lang: Locale; next: string }) {
  const t = BT[lang];
  return (
    <div className="mx-auto mt-8 max-w-md">
      <h1 className="text-[26px] font-bold leading-tight">{t.loginTitle}</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-muted">{t.loginHint}</p>
      <div className="mt-6">
        <LoginBox lang={lang} intent="client" next={next} google={providerEnabled("google")} facebook={providerEnabled("facebook")} tgBotId={telegramBotId()} />
      </div>
    </div>
  );
}
