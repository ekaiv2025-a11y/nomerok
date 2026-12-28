import "server-only";
import { supabase } from "./db";
import { sendTo } from "./telegram";
import { SITE_URL } from "./site";

/*
 * Сезонные напоминания клиентам в Telegram. Клиент подписывается сам (ссылка t.me/бот?start=rem_вид),
 * раз в год в нужный месяц бот напоминает и даёт кнопку «Оставить заявку». Отписка — кнопкой.
 */

type L = { ru: string; en: string; ka: string };
export type Reminder = { id: string; month: number; day: number; cat: string; guide: string | null; emoji: string; title: L; when: L; text: L };

export const REMINDERS: Reminder[] = [
  {
    id: "windows", month: 3, day: 20, cat: "cleaning", guide: null, emoji: "🪟",
    title: { ru: "Помыть окна после зимы", en: "Wash windows after winter", ka: "ფანჯრების რეცხვა ზამთრის შემდეგ" },
    when: { ru: "в конце марта", en: "in late March", ka: "მარტის ბოლოს" },
    text: { ru: "Весна — время помыть окна и балкон после зимы. Клининг лучше заказать заранее, до тёплых выходных.", en: "Spring is the time to wash windows and the balcony after winter. Book cleaning before the warm weekends.", ka: "გაზაფხულია — დროა ფანჯრები და აივანი ზამთრის შემდეგ გაირეცხოს. დალაგება წინასწარ დაჯავშნეთ." },
  },
  {
    id: "aircon", month: 4, day: 15, cat: "aircon", guide: "chistka-kondicionera", emoji: "❄️",
    title: { ru: "Почистить кондиционер перед жарой", en: "Service the air conditioner before summer", ka: "კონდიციონერის გაწმენდა სიცხემდე" },
    when: { ru: "в середине апреля", en: "in mid-April", ka: "აპრილის შუა რიცხვებში" },
    text: { ru: "Скоро жара. Кондиционер лучше почистить и проверить заранее, пока у мастеров есть свободное время: летом спрос выше, а грязный фильтр — это запах и лишние счета за свет.", en: "Summer is coming. Service the AC early, while technicians have free time: demand grows in summer, and a dirty filter means smells and higher bills.", ka: "მალე სიცხე იქნება. კონდიციონერი წინასწარ გაწმინდეთ, სანამ ხელოსნებს თავისუფალი დრო აქვთ." },
  },
  {
    id: "boiler", month: 10, day: 1, cat: "plumber", guide: "gazovyy-kotel-zima-gruziya", emoji: "🔥",
    title: { ru: "Проверить газовый котёл перед отоплением", en: "Check the gas boiler before heating season", ka: "გაზის ქვაბის შემოწმება გათბობის სეზონამდე" },
    when: { ru: "в начале октября", en: "in early October", ka: "ოქტომბრის დასაწყისში" },
    text: { ru: "Скоро отопительный сезон. Котёл лучше проверить и обслужить до холодов, пока у мастеров меньше заказов. Если пахнет газом — не включайте котёл и звоните в газовую службу.", en: "Heating season is near. Service the boiler before it gets cold, while technicians are less busy. If you smell gas, don't switch it on — call the gas service.", ka: "მალე გათბობის სეზონია. ქვაბი სიცივემდე შეამოწმეთ. თუ გაზის სუნია — ნუ ჩართავთ და დარეკეთ გაზის სამსახურში." },
  },
  {
    id: "mold", month: 11, day: 15, cat: "repair", guide: "plesen-v-kvartire-batumi", emoji: "💧",
    title: { ru: "Проверить углы и окна на плесень", en: "Check corners and windows for mould", ka: "კუთხეებისა და ფანჯრების შემოწმება ობზე" },
    when: { ru: "в середине ноября", en: "in mid-November", ka: "ნოემბრის შუა რიცხვებში" },
    text: { ru: "С началом отопления на окнах и в углах появляется конденсат. Проверьте откосы, углы за шкафами и санузел — плесень проще убрать в самом начале.", en: "When heating starts, condensation appears on windows and in corners. Check them now — mould is easier to stop early.", ka: "გათბობის დაწყებისას ფანჯრებზე და კუთხეებში კონდენსატი ჩნდება. ახლავე შეამოწმეთ." },
  },
  {
    id: "newyear", month: 12, day: 5, cat: "cleaning", guide: "uborka-pered-novym-godom-batumi-2026", emoji: "🎄",
    title: { ru: "Уборка перед Новым годом", en: "Cleaning before New Year", ka: "დალაგება ახალ წლამდე" },
    when: { ru: "в начале декабря", en: "in early December", ka: "დეკემბრის დასაწყისში" },
    text: { ru: "Перед праздниками спрос на уборку растёт, и удобные даты занимают заранее. Лучше записаться сейчас.", en: "Demand for cleaning grows before the holidays and convenient dates get booked early. Book now.", ka: "დღესასწაულების წინ დალაგებაზე მოთხოვნა იზრდება — ჯობს ახლავე დაჯავშნოთ." },
  },
];

export const reminderById = (id: string) => REMINDERS.find((r) => r.id === id) ?? null;
const lg = (l: string): keyof L => (l === "en" || l === "ka" ? l : "ru");

export async function subscribeReminder(chatId: number, kind: string, lang: string): Promise<boolean> {
  const sb = supabase();
  if (!sb || !reminderById(kind)) return false;
  const r = await sb.from("client_reminders").upsert({ chat_id: chatId, kind, lang: lg(lang) }, { onConflict: "chat_id,kind" });
  return !r.error;
}

export async function unsubscribeReminder(chatId: number, kind: string): Promise<void> {
  await supabase()?.from("client_reminders").delete().eq("chat_id", chatId).eq("kind", kind);
}

const BTN = {
  ru: { req: "📝 Оставить заявку", read: "📖 Советы и цены", off: "🔕 Не напоминать", ok: (t: string, w: string) => `✅ Готово! Напомним «${t}» ${w}. Отписаться можно кнопкой ниже.`, offDone: "🔕 Больше не напоминаем." },
  en: { req: "📝 Leave a request", read: "📖 Tips and prices", off: "🔕 Stop reminding", ok: (t: string, w: string) => `✅ Done! We'll remind you: “${t}” ${w}. You can unsubscribe with the button below.`, offDone: "🔕 Reminder turned off." },
  ka: { req: "📝 განაცხადის დატოვება", read: "📖 რჩევები და ფასები", off: "🔕 აღარ შემახსენო", ok: (t: string, w: string) => `✅ მზადაა! შეგახსენებთ: „${t}“ ${w}. გამოწერის გაუქმება ქვემოთ ღილაკით შეიძლება.`, offDone: "🔕 შეხსენება გამორთულია." },
};
export const reminderTexts = (lang: string) => BTN[lg(lang)];

export function reminderConfirm(kind: string, lang: string): { text: string; buttons: { text: string; callback_data: string }[][] } | null {
  const r = reminderById(kind);
  if (!r) return null;
  const l = lg(lang);
  return { text: BTN[l].ok(r.title[l], r.when[l]), buttons: [[{ text: BTN[l].off, callback_data: `rmx:${r.id}` }]] };
}

/** Раз в день (cron): в нужный месяц, начиная с нужного дня, — одно напоминание в год каждому подписчику. */
export async function runReminders(): Promise<number> {
  const sb = supabase();
  if (!sb) return 0;
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Tbilisi" }));
  const year = now.getFullYear();
  let sent = 0;
  for (const r of REMINDERS.filter((x) => x.month === now.getMonth() + 1 && now.getDate() >= x.day)) {
    const q = await sb.from("client_reminders").select("chat_id, lang, last_sent_year").eq("kind", r.id).or(`last_sent_year.is.null,last_sent_year.lt.${year}`).limit(500);
    for (const s of (q.data ?? []) as { chat_id: number; lang: string }[]) {
      const l = lg(s.lang);
      const buttons = [
        [{ text: BTN[l].req, url: `${SITE_URL}/${l}/request?category=${r.cat}` }],
        ...(r.guide && l === "ru" ? [[{ text: BTN[l].read, url: `${SITE_URL}/ru/guide/${r.guide}` }]] : []),
        [{ text: BTN[l].off, callback_data: `rmx:${r.id}` }],
      ];
      const ok = await sendTo(s.chat_id, `${r.emoji} <b>${r.title[l]}</b>\n\n${r.text[l]}`, buttons).catch(() => null);
      // и при ошибке (человек заблокировал бота) отмечаем год — чтобы не стучаться каждый день
      await sb.from("client_reminders").update({ last_sent_year: year }).eq("chat_id", s.chat_id).eq("kind", r.id);
      if (ok) sent++;
    }
  }
  return sent;
}
