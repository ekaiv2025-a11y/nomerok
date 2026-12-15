import "server-only";
import { supabase } from "./db";
import { sendTo } from "./telegram";
import { SITE_URL } from "./site";
import { categoryLabel, categoryPlural, CATEGORIES } from "./categories";
import { cityIn, isCity } from "./cities";
import type { Master } from "./types";
import type { Locale } from "./i18n/config";

/*
 * «Сообщить, когда появится специалист»: подписка в боте на раздел (+ город).
 * Когда админ публикует анкету в этом разделе, подписчикам приходит сообщение со ссылкой (не чаще раза в 3 дня).
 */

const lg = (l: string): Locale => (l === "en" || l === "ka" ? l : "ru");
const T = {
  ru: { ok: (what: string) => `✅ Готово! Как только появится новый специалист — ${what}, — напишем сюда.`, off: "🔕 Отписаться", offDone: "🔕 Больше не пишем об этом разделе.", fresh: (name: string, what: string) => `🆕 Новый специалист: <b>${name}</b> — ${what}.`, open: "👤 Открыть анкету", all: "🔎 Все специалисты раздела" },
  en: { ok: (what: string) => `✅ Done! We'll message you here as soon as a new specialist appears — ${what}.`, off: "🔕 Unsubscribe", offDone: "🔕 We won't message you about this section.", fresh: (name: string, what: string) => `🆕 New specialist: <b>${name}</b> — ${what}.`, open: "👤 Open profile", all: "🔎 All specialists" },
  ka: { ok: (what: string) => `✅ მზადაა! ახალი სპეციალისტი რომ გამოჩნდება — ${what}, — აქ მოგწერთ.`, off: "🔕 გამოწერის გაუქმება", offDone: "🔕 ამ განყოფილებაზე აღარ მოგწერთ.", fresh: (name: string, what: string) => `🆕 ახალი სპეციალისტი: <b>${name}</b> — ${what}.`, open: "👤 ანკეტის გახსნა", all: "🔎 ყველა სპეციალისტი" },
};
export const alertTexts = (l: string) => T[lg(l)];

const what = (cat: string, city: string, l: Locale) => `${categoryPlural(cat, l).toLowerCase()}${isCity(city) ? ` ${cityIn(city, l)}` : ""}`;

/** Разобрать «plumber_tbilisi» из ссылки бота. */
export function parseAlert(s: string): { cat: string; city: string } | null {
  const [cat, city = "all"] = s.split("_");
  if (!CATEGORIES.some((c) => c.id === cat)) return null;
  return { cat, city: isCity(city) ? city : "all" };
}

export async function subscribeAlert(chatId: number, cat: string, city: string, lang: string): Promise<{ text: string; buttons: { text: string; callback_data: string }[][] } | null> {
  const sb = supabase();
  if (!sb) return null;
  const r = await sb.from("category_alerts").upsert({ chat_id: chatId, cat, city, lang: lg(lang) }, { onConflict: "chat_id,cat,city" });
  if (r.error) return null;
  const l = lg(lang);
  return { text: T[l].ok(what(cat, city, l)), buttons: [[{ text: T[l].off, callback_data: `cax:${cat}_${city}` }]] };
}

export async function unsubscribeAlert(chatId: number, key: string) {
  const a = parseAlert(key);
  if (a) await supabase()?.from("category_alerts").delete().eq("chat_id", chatId).eq("cat", a.cat).eq("city", a.city);
}

/** Анкету опубликовали — пишем подписчикам её разделов (основного и дополнительных) в её городе и «во всех городах». */
export async function notifyCategoryAlerts(m: Master): Promise<number> {
  const sb = supabase();
  if (!sb || m.slug.startsWith("demo-")) return 0;
  const cats = [m.category, ...(m.extra_categories ?? [])].filter((c, i, a) => c && c !== "other" && a.indexOf(c) === i);
  const city = m.city ?? "batumi";
  const since = new Date(Date.now() - 3 * 86400_000).toISOString();
  const q = await sb.from("category_alerts").select("chat_id, cat, city, lang, notified_at").in("cat", cats).in("city", [city, "all"]).limit(1000);
  if (q.error) return 0;
  const done = new Set<number>();
  let sent = 0;
  for (const a of q.data as { chat_id: number; cat: string; city: string; lang: string; notified_at: string | null }[]) {
    if (done.has(a.chat_id) || (a.notified_at && a.notified_at > since) || a.chat_id === m.tg_chat_id) continue;
    done.add(a.chat_id);
    const l = lg(a.lang);
    const ok = await sendTo(a.chat_id, T[l].fresh(m.name.replace(/[<>&]/g, ""), `${categoryLabel(m.category, l).toLowerCase()} ${cityIn(city, l)}`), [
      [{ text: T[l].open, url: `${SITE_URL}/${l}/master/${m.slug}` }],
      [{ text: T[l].all, url: `${SITE_URL}/${l}?city=${city}&cat=${a.cat}#masters` }],
      [{ text: T[l].off, callback_data: `cax:${a.cat}_${a.city}` }],
    ]).catch(() => null);
    await sb.from("category_alerts").update({ notified_at: new Date().toISOString() }).eq("chat_id", a.chat_id).eq("cat", a.cat).eq("city", a.city);
    if (ok) sent++;
  }
  return sent;
}
