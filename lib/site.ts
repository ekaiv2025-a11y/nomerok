/** Название сайта. Меняется одной переменной NEXT_PUBLIC_SITE_NAME в Vercel. */
const RAW_NAME = process.env.NEXT_PUBLIC_SITE_NAME || "NomerOk";
// NomerOk = «номерок» + «номер — ОК». Старое написание из настроек тоже приводим к новому.
export const SITE_NAME = RAW_NAME.toLowerCase() === "nomerok" ? "NomerOk" : RAW_NAME;
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://nomerok.ge").replace(/\/$/, "");
export const SUPPORT_TELEGRAM = (process.env.NEXT_PUBLIC_SUPPORT_TELEGRAM || "").replace(/^@/, "");
/** Публичный канал NomerOk в Telegram (без @). Пусто — автопостинг и ссылки на канал выключены. */
export const TG_CHANNEL = (process.env.NEXT_PUBLIC_TG_CHANNEL || "nomerok_ge").replace(/^@/, "");
export const CITY = "Батуми";
/** Google AdSense: идентификатор издателя (тот же — в public/ads.txt). */
export const ADSENSE_CLIENT = "ca-pub-5576253699234226";
