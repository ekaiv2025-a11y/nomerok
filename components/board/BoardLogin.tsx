import { LoginBox } from "@/components/LoginBox";
import { PhoneAuth } from "@/components/board/PhoneAuth";
import { BT } from "@/lib/board-text";
import type { Locale } from "@/lib/i18n/config";
import { providerEnabled } from "@/lib/oauth";
import { telegramBotId } from "@/lib/telegram";

/** Вход на доску: телефон или почта и пароль, либо одной кнопкой через Telegram. */
export function BoardLogin({ lang, next }: { lang: Locale; next: string }) {
  return (
    <div className="mx-auto mt-8 max-w-md">
      <h1 className="mb-5 text-[26px] font-bold leading-tight">{BT[lang].loginTitle}</h1>
      <PhoneAuth lang={lang} next={next}>
        <LoginBox lang={lang} intent="client" next={next} google={providerEnabled("google")} facebook={providerEnabled("facebook")} tgBotId={telegramBotId()} noEmail />
      </PhoneAuth>
    </div>
  );
}
