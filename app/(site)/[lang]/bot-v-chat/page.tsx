import type { Metadata } from "next";
import { langOf, pageMeta, type LangParams } from "@/lib/i18n/page";
import { botUsername } from "@/lib/telegram";

export const revalidate = 3600;

const T = {
  ru: {
    title: "Бот NomerOk для чата дома или ЖК",
    desc: "Бесплатный бот для Telegram-чатов домов и ЖК: когда соседи спрашивают «посоветуйте сантехника», он отвечает ссылкой на специалистов с отзывами и ценами.",
    lead: "Соседи часто спрашивают в чате: «посоветуйте сантехника», «кто знает электрика?». Бот отвечает на такие вопросы одной ссылкой на специалистов с ценами, фото работ и отзывами — и кнопкой «Оставить заявку». Бесплатно.",
    rules: ["Отвечает только на вопросы «посоветуйте / ищу / нужен мастер», на объявления и обычные разговоры — нет.", "На одну тему — не чаще раза в 6 часов, всего не больше 6 ответов в день.", "Не пишет рекламу, не пишет в личку участникам и не собирает номера.", "Админ чата выключает ответы командой /nomerok_off и включает снова /nomerok_on."],
    how: "Как подключить",
    steps: ["Нажмите «Добавить в чат» и выберите чат дома или ЖК (нужно быть админом чата).", "Сделайте бота администратором: в настройках чата → Администраторы → добавьте NomerOk. Права можно не давать — так бот просто видит вопросы.", "Готово. Бот поздоровается в чате и объяснит, как его выключить."],
    btn: "➕ Добавить в чат",
    noBot: "Бот скоро будет доступен.",
  },
  en: {
    title: "NomerOk bot for your building chat",
    desc: "A free bot for building and residential complex Telegram chats: when neighbours ask “can anyone recommend a plumber?”, it replies with a link to specialists with reviews and prices.",
    lead: "Neighbours often ask in the chat: “can anyone recommend a plumber?”. The bot replies with one link to specialists with prices, work photos and reviews — and a “Post a request” button. Free.",
    rules: ["Replies only to “recommend / looking for / need a” questions — not to ads or chit-chat.", "No more than once every 6 hours per topic and 6 replies a day.", "No ads, no private messages to members, no collecting numbers.", "Chat admins turn it off with /nomerok_off and back on with /nomerok_on."],
    how: "How to connect",
    steps: ["Tap “Add to chat” and choose your building chat (you need to be a chat admin).", "Make the bot an admin: chat settings → Administrators → add NomerOk. No permissions needed — this just lets it see questions.", "Done. The bot will say hello and explain how to turn it off."],
    btn: "➕ Add to chat",
    noBot: "The bot will be available soon.",
  },
  ka: {
    title: "NomerOk-ის ბოტი სახლის ან კომპლექსის ჩატისთვის",
    desc: "უფასო ბოტი Telegram-ის ჩატებისთვის: როცა მეზობლები კითხულობენ „ვინ იცის კარგი სანტექნიკოსი?“, ის პასუხობს ბმულით სპეციალისტებზე.",
    lead: "მეზობლები ხშირად კითხულობენ ჩატში: „ვინ იცის კარგი ელექტრიკოსი?“. ბოტი პასუხობს ერთი ბმულით სპეციალისტებზე ფასებით, ფოტოებით და შეფასებებით. უფასოა.",
    rules: ["პასუხობს მხოლოდ კითხვებზე „მირჩიეთ / ვეძებ / მჭირდება“.", "ერთ თემაზე — არაუმეტეს 6 საათში ერთხელ, დღეში მაქსიმუმ 6 პასუხი.", "რეკლამას არ წერს და ნომრებს არ აგროვებს.", "ადმინი გამორთავს: /nomerok_off, ჩართავს: /nomerok_on."],
    how: "როგორ დავაკავშიროთ",
    steps: ["დააჭირეთ „ჩატში დამატება“ და აირჩიეთ ჩატი (უნდა იყოთ ადმინი).", "გახადეთ ბოტი ადმინისტრატორი — უფლებები საჭირო არ არის.", "მზადაა. ბოტი მიესალმება ჩატს."],
    btn: "➕ ჩატში დამატება",
    noBot: "ბოტი მალე იქნება ხელმისაწვდომი.",
  },
} as const;

export async function generateMetadata({ params }: LangParams): Promise<Metadata> {
  const lang = await langOf(params);
  return pageMeta(lang, "/bot-v-chat", `${T[lang].title} — NomerOk`, T[lang].desc);
}

export default async function BotForChat({ params }: LangParams) {
  const lang = await langOf(params);
  const t = T[lang];
  const bot = await botUsername().catch(() => null);
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="text-[28px] font-bold leading-tight sm:text-[34px]">🤖 {t.title}</h1>
      <p className="mt-3 text-[16px] leading-relaxed text-[#3a3935]">{t.lead}</p>
      <ul className="mt-4 space-y-1.5 rounded-2xl bg-cream p-4 text-[14.5px]">
        {t.rules.map((r) => (
          <li key={r}>✓ {r}</li>
        ))}
      </ul>
      <h2 className="mt-8 text-[21px] font-bold">{t.how}</h2>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-[15px]">
        {t.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      {bot ? (
        <a href={`https://t.me/${bot}?startgroup=nomerok`} target="_blank" rel="noopener noreferrer" className="btn mt-6 h-12 bg-[#229ED9] px-6 text-[16px] text-white hover:bg-[#1c89bd]">
          {t.btn}
        </a>
      ) : (
        <p className="mt-6 text-muted">{t.noBot}</p>
      )}
    </div>
  );
}
