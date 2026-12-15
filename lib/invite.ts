/* «Пригласить коллегу»: готовое сообщение, которое специалист сам отправляет знакомым мастерам (не реклама и не рассылка). */
import type { Locale } from "./i18n/config";

const SITE = "https://nomerok.ge";
export const inviteLink = (lang: Locale) => `${SITE}/${lang}/join`;

export const INVITE_TEXT: Record<Locale, string> = {
  ru: "Привет! Я размещаю свои услуги на NomerOk.ge — это каталог специалистов по всей Грузии. Клиенты звонят и пишут напрямую, заявки приходят в Telegram, без комиссии. Размещение бесплатное. Если интересно — анкета заполняется за пару минут:",
  en: "Hi! I list my services on NomerOk.ge — a catalog of specialists across Georgia. Clients call and message directly, requests come to Telegram, no commission. Listing is free. If you're interested, the form takes a couple of minutes:",
  ka: "გამარჯობა! ჩემს მომსახურებას NomerOk.ge-ზე ვათავსებ — ეს სპეციალისტების კატალოგია მთელ საქართველოში. კლიენტები პირდაპირ რეკავენ და წერენ, განაცხადები Telegram-ში მოდის, საკომისიოს გარეშე. განთავსება უფასოა. თუ დაგაინტერესებთ — ანკეტის შევსებას რამდენიმე წუთი სჭირდება:",
};

/** Ссылка «Отправить в Telegram»: откроется выбор чата, сообщение уйдёт от имени самого специалиста. */
export const inviteShareUrl = (lang: Locale) => `https://t.me/share/url?url=${encodeURIComponent(inviteLink(lang))}&text=${encodeURIComponent(INVITE_TEXT[lang])}`;

export const INVITE_UI: Record<Locale, { btn: string; title: string; lead: string; send: string; copy: string; copied: string; share: string; cmd: string }> = {
  ru: {
    btn: "🤝 Пригласить коллегу",
    title: "🤝 Пригласите коллегу",
    lead: "Знаете хорошего мастера, которому пригодятся клиенты? Отправьте ему это сообщение — от своего имени, его можно поправить перед отправкой. Чем больше на сайте специалистов, тем чаще сюда приходят клиенты.",
    send: "📨 Отправить в Telegram",
    copy: "Скопировать текст",
    copied: "Скопировано ✓",
    share: "Поделиться…",
    cmd: "Пригласить коллегу",
  },
  en: {
    btn: "🤝 Invite a colleague",
    title: "🤝 Invite a colleague",
    lead: "Know a good specialist who could use more clients? Send them this message from your own account — you can edit it first. The more specialists on the site, the more clients come.",
    send: "📨 Send in Telegram",
    copy: "Copy text",
    copied: "Copied ✓",
    share: "Share…",
    cmd: "Invite a colleague",
  },
  ka: {
    btn: "🤝 კოლეგის მოწვევა",
    title: "🤝 მოიწვიეთ კოლეგა",
    lead: "იცნობთ კარგ სპეციალისტს, რომელსაც კლიენტები გამოადგება? გაუგზავნეთ ეს შეტყობინება საკუთარი სახელით — გაგზავნამდე შეგიძლიათ შეცვალოთ.",
    send: "📨 Telegram-ში გაგზავნა",
    copy: "ტექსტის კოპირება",
    copied: "დაკოპირდა ✓",
    share: "გაზიარება…",
    cmd: "კოლეგის მოწვევა",
  },
};
