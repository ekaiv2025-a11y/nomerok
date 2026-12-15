import type { Metadata } from "next";
import { langOf, pageMeta, type LangParams } from "@/lib/i18n/page";
import { REMINDERS } from "@/lib/reminders";
import { botUsername } from "@/lib/telegram";

export const revalidate = 3600;

const T = {
  ru: { title: "Напоминания о доме по сезону", desc: "Бесплатные напоминания в Telegram: почистить кондиционер, проверить котёл, помыть окна, заказать уборку к Новому году — раз в год, в нужный месяц.", lead: "Бот NomerOk раз в год напомнит в Telegram о сезонных делах по дому — с кнопкой «Оставить заявку». Бесплатно, без рекламы, отписаться можно одной кнопкой.", btn: "🔔 Напомнить в Telegram", noBot: "Напоминания скоро заработают." },
  en: { title: "Seasonal home reminders", desc: "Free Telegram reminders: service the AC, check the boiler, wash windows, book New Year cleaning — once a year, at the right time.", lead: "The NomerOk bot will remind you in Telegram once a year about seasonal home tasks — with a “Post a request” button. Free, no ads, one tap to unsubscribe.", btn: "🔔 Remind me in Telegram", noBot: "Reminders are coming soon." },
  ka: { title: "სეზონური შეხსენებები სახლისთვის", desc: "უფასო შეხსენებები Telegram-ში: კონდიციონერის გაწმენდა, ქვაბის შემოწმება, ფანჯრების რეცხვა — წელიწადში ერთხელ.", lead: "NomerOk-ის ბოტი წელიწადში ერთხელ შეგახსენებთ სეზონურ საქმეებს — ღილაკით „განაცხადის დატოვება“. უფასოა, რეკლამის გარეშე.", btn: "🔔 შემახსენე Telegram-ში", noBot: "შეხსენებები მალე ჩაირთვება." },
} as const;

export async function generateMetadata({ params }: LangParams): Promise<Metadata> {
  const lang = await langOf(params);
  return pageMeta(lang, "/napominaniya", `${T[lang].title} — NomerOk`, T[lang].desc);
}

export default async function RemindersPage({ params }: LangParams) {
  const lang = await langOf(params);
  const t = T[lang];
  const bot = await botUsername().catch(() => null);
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="text-[28px] font-bold leading-tight sm:text-[34px]">🔔 {t.title}</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-muted">{t.lead}</p>
      <div className="mt-6 space-y-3">
        {REMINDERS.map((r) => (
          <div key={r.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 sm:flex-row sm:items-center">
            <span className="text-[30px]" aria-hidden>
              {r.emoji}
            </span>
            <div className="min-w-0 grow">
              <p className="text-[16px] font-bold">{r.title[lang]}</p>
              <p className="text-[13px] text-muted">{r.when[lang]}</p>
              <p className="mt-1 text-[14px] text-[#3a3935]">{r.text[lang]}</p>
            </div>
            {bot ? (
              <a href={`https://t.me/${bot}?start=rem_${r.id}`} target="_blank" rel="noopener noreferrer" className="btn h-10 shrink-0 bg-[#229ED9] px-4 text-[14px] text-white hover:bg-[#1c89bd]">
                {t.btn}
              </a>
            ) : (
              <span className="text-[13px] text-muted">{t.noBot}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
