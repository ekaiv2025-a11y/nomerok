import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "crypto";
import { dbMode, readLocal, supabase, writeLocal } from "./db";
import { issueCode } from "./auth-codes";

/*
 * Вход по номеру телефона (доска объявлений): код из СМС или из бота, потом пароль.
 * СМС идут через smsoffice.ge (Грузия). Нужны настройки SMSOFFICE_KEY и SMSOFFICE_SENDER (имя отправителя).
 * Пока их нет — код выдаёт бот: человек делится номером, и Telegram подтверждает, что номер его.
 */
const env = (k: string) => (process.env[k] ?? "").trim();
export const smsEnabled = () => !!(env("SMSOFFICE_KEY") && env("SMSOFFICE_SENDER"));
/** СМС — только на грузинские мобильные: на иностранные они дорогие и доходят хуже. */
export const smsFits = (phone: string) => /^\+9955\d{8}$/.test(phone);
export const telKey = (phone: string) => `tel:${phone}`;

const DAY_LIMIT = () => Number(env("SMS_DAILY_LIMIT")) || 300;
const IP_LIMIT = 10;

type SmsRow = { ip_hash: string | null; created_at: string };
type Ask = { tg_id: number; lang: string; created_at: string };
type L = { sms_log?: SmsRow[]; phone_asks?: Ask[] };
const local = async () => (await readLocal()) as unknown as L;

async function smsCount(ipHash?: string): Promise<number> {
  const since = new Date(Date.now() - 86400_000).toISOString();
  const sb = supabase();
  if (sb) {
    let q = sb.from("sms_log").select("id", { count: "exact", head: true }).gte("created_at", since);
    if (ipHash) q = q.eq("ip_hash", ipHash);
    const r = await q;
    // счётчик не прочитался — считаем, что лимит исчерпан: лучше бот, чем пустой пакет СМС
    return r.error ? Infinity : (r.count ?? 0);
  }
  if (dbMode() === "none") return Infinity;
  return ((await local()).sms_log ?? []).filter((x) => x.created_at >= since && (!ipHash || x.ip_hash === ipHash)).length;
}

async function smsAdd(ip_hash: string): Promise<void> {
  const sb = supabase();
  if (sb) return void (await sb.from("sms_log").insert({ ip_hash }));
  const d = await local();
  d.sms_log = [...(d.sms_log ?? []), { ip_hash, created_at: new Date().toISOString() }].slice(-1000);
  await writeLocal(d as never);
}

const SMS_TEXT = {
  ru: (c: string) => `${c} — код NomerOk. Никому его не сообщайте.`,
  en: (c: string) => `${c} is your NomerOk code. Don't share it with anyone.`,
  ka: (c: string) => `${c} — NomerOk-ის კოდი. არავის გაუზიაროთ.`,
};

async function sendSms(phone: string, text: string): Promise<boolean> {
  const base = (process.env.SMSOFFICE_API_BASE || "https://smsoffice.ge").replace(/\/$/, "");
  try {
    const res = await fetch(`${base}/api/v2/send/`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ key: env("SMSOFFICE_KEY"), destination: phone.replace(/\D/g, ""), sender: env("SMSOFFICE_SENDER"), content: text, urgent: "true" }).toString(),
      signal: AbortSignal.timeout(10000),
    });
    const d = (await res.json().catch(() => null)) as { Success?: boolean; ErrorCode?: number; Message?: string } | null;
    if (d?.Success) return true;
    console.error("[sms] не отправлено", res.status, d?.ErrorCode, d?.Message);
  } catch (e) {
    console.error("[sms] ошибка", e instanceof Error ? e.message : e);
  }
  return false;
}

/** Отправить код по СМС. bot — СМС сейчас недоступны, предлагаем код в Telegram; many — слишком часто. */
export async function sendPhoneCode(phone: string, lang: "ru" | "en" | "ka", ip: string): Promise<"sms" | "bot" | "many"> {
  if (!smsEnabled() || !smsFits(phone)) return "bot";
  const ipHash = createHash("sha256").update(`sms|${env("SESSION_SECRET") || env("ADMIN_PASSWORD")}|${ip}`).digest("hex").slice(0, 24);
  const [mine, all] = await Promise.all([smsCount(ipHash), smsCount()]);
  if (mine >= IP_LIMIT) return "bot";
  if (all >= DAY_LIMIT()) {
    console.error("[sms] дневной лимит исчерпан", all);
    return "bot";
  }
  const code = await issueCode(telKey(phone));
  if (!code) return "many";
  await smsAdd(ipHash);
  return (await sendSms(phone, SMS_TEXT[lang](code))) ? "sms" : "bot";
}

/* ---------- бот: «получить код» ---------- */

export async function askPhone(tg_id: number, lang: string): Promise<void> {
  const row: Ask = { tg_id, lang, created_at: new Date().toISOString() };
  const sb = supabase();
  if (sb) return void (await sb.from("phone_asks").upsert(row));
  const d = await local();
  d.phone_asks = [...(d.phone_asks ?? []).filter((x) => x.tg_id !== tg_id), row];
  await writeLocal(d as never);
}

/** Человек просил код в боте за последние 30 минут? Забираем просьбу (второй раз не сработает). */
export async function takePhoneAsk(tg_id: number): Promise<string | null> {
  const fresh = (a: Ask | null | undefined) => (a && Date.now() - Date.parse(a.created_at) < 30 * 60_000 ? a.lang : null);
  const sb = supabase();
  if (sb) {
    const r = await sb.from("phone_asks").delete().eq("tg_id", tg_id).select("*").maybeSingle();
    return r.error ? null : fresh(r.data as Ask | null);
  }
  if (dbMode() === "none") return null;
  const d = await local();
  const a = (d.phone_asks ?? []).find((x) => x.tg_id === tg_id);
  if (a) {
    d.phone_asks = (d.phone_asks ?? []).filter((x) => x.tg_id !== tg_id);
    await writeLocal(d as never);
  }
  return fresh(a);
}

/* ---------- пароль ---------- */

const derive = (pass: string, salt: Buffer) => new Promise<Buffer>((ok, no) => scrypt(pass.normalize("NFKC"), salt, 32, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? no(e) : ok(k))));

export async function hashPassword(pass: string): Promise<string> {
  const salt = randomBytes(16);
  return `s1.${salt.toString("base64url")}.${(await derive(pass, salt)).toString("base64url")}`;
}

/** Проверка пароля. Без сохранённого хеша тратит столько же времени — по скорости ответа не узнать, есть ли такой номер. */
export async function checkPassword(pass: string, stored: string | null | undefined): Promise<boolean> {
  const [v, salt, hash] = (stored ?? "").split(".");
  const real = v === "s1" && !!salt && !!hash;
  const key = await derive(pass.slice(0, 200), real ? Buffer.from(salt, "base64url") : Buffer.alloc(16));
  if (!real) return false;
  const want = Buffer.from(hash, "base64url");
  return want.length === key.length && timingSafeEqual(want, key);
}

export const PASS_MIN = 8;
const WEAK = /^(.)\1+$|^(0?123456789?0?|12345678|password|qwerty.*|11112222|87654321)$/i;
export const goodPassword = (p: string) => p.length >= PASS_MIN && p.length <= 200 && !WEAK.test(p);
