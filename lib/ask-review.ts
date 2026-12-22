import type { Locale } from "./i18n/config";

/** «Попросить отзыв»: готовое сообщение, которое специалист сам пересылает прошлым клиентам. */
export const ASK_REVIEW = {
  ru: {
    title: "Попросите отзыв у прошлых клиентов",
    hint: "Перешлите это сообщение двум-трём клиентам, которые остались довольны. Они откроют бота, нажмут одну кнопку и напишут пару слов. От одного человека — один отзыв.",
    msg: "Здравствуйте! Если вам понравилась моя работа, оставьте, пожалуйста, короткий отзыв на NomerOk. Это займёт пару минут, а мне очень поможет 🙏",
    send: "Отправить в Telegram",
    copy: "Скопировать текст",
    copied: "Скопировано ✓",
    btn: "⭐ Попросить отзыв у клиента",
  },
  en: {
    title: "Ask past clients for a review",
    hint: "Forward this message to two or three clients who were happy with your work. They open the bot, tap one button and write a few words. One review per person.",
    msg: "Hello! If you liked my work, please leave a short review on NomerOk. It takes a couple of minutes and helps me a lot 🙏",
    send: "Send in Telegram",
    copy: "Copy the text",
    copied: "Copied ✓",
    btn: "⭐ Ask a client for a review",
  },
  ka: {
    title: "სთხოვეთ შეფასება წინა კლიენტებს",
    hint: "გადაუგზავნეთ ეს შეტყობინება ორ-სამ კმაყოფილ კლიენტს. ისინი გახსნიან ბოტს, დააჭერენ ერთ ღილაკს და დაწერენ რამდენიმე სიტყვას. ერთი ადამიანი — ერთი შეფასება.",
    msg: "გამარჯობა! თუ ჩემი ნამუშევარი მოგეწონათ, გთხოვთ, დატოვოთ მოკლე შეფასება NomerOk-ზე. ამას რამდენიმე წუთი სჭირდება და ძალიან დამეხმარება 🙏",
    send: "გაგზავნა Telegram-ში",
    copy: "ტექსტის კოპირება",
    copied: "დაკოპირდა ✓",
    btn: "⭐ შეფასების თხოვნა კლიენტისთვის",
  },
} as const;

export const askReviewText = (lang: string) => ASK_REVIEW[(lang in ASK_REVIEW ? lang : "ru") as Locale];
export const askReviewShare = (lang: string, reviewUrl: string) => `https://t.me/share/url?url=${encodeURIComponent(reviewUrl)}&text=${encodeURIComponent(askReviewText(lang).msg)}`;
