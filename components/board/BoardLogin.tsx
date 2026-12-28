import { LoginBox } from "@/components/LoginBox";
import { PhoneAuth } from "@/components/board/PhoneAuth";
import { BT } from "@/lib/board-text";
import type { Locale } from "@/lib/i18n/config";
import { providerEnabled } from "@/lib/oauth";
import { PA } from "@/lib/phone-text";
import { telegramBotId } from "@/lib/telegram";

/** Вход на доску: по номеру телефона, запасные способы — Telegram и почта. */
export function BoardLogin({ lang, next }: { lang: Locale; next: string }) {
  return (
    <div className="mx-auto mt-8 max-w-md">
      <h1 className="mb-5 text-[26px] font-bold leading-tight">{BT[lang].loginTitle}</h1>
      <PhoneAuth lang={lang} next={next}>
        <LoginBox lang={lang} intent="client" next={next} google={providerEnabled("google")} facebook={providerEnabled("facebook")} tgBotId={telegramBotId()} />
      </PhoneAuth>
    </div>
  );
}

/** Вошёл через Telegram, почту или кабинет, но номер ещё не подтверждён. */
export function BoardPhone({ lang, next }: { lang: Locale; next: string }) {
  const t = PA[lang];
  return (
    <div className="mx-auto mt-8 max-w-md">
      <h1 className="text-[26px] font-bold leading-tight">{t.bindTitle}</h1>
      <p className="mb-5 mt-2 text-[15px] leading-relaxed text-muted">{t.bindHint}</p>
      <PhoneAuth lang={lang} next={next} mode="bind" />
    </div>
  );
}
