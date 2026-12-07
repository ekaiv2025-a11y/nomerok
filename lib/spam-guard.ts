import "server-only";
import { supabase } from "./db";

/*
 * Защита регистрации специалистов от «тестовых» и мусорных анкет (декабрь 2026):
 * временные почты, имена вроде «Test Specialist», один и тот же неподтверждённый номер в разных анкетах,
 * много регистраций с одного адреса за сутки.
 */

// Сервисы одноразовой почты: адрес живёт 10 минут, заявки на него никто не прочитает
const DISPOSABLE = new Set(
  `euploading.com mailinator.com guerrillamail.com guerrillamail.net guerrillamail.org sharklasers.com grr.la guerrillamailblock.com
  10minutemail.com 10minutemail.net 10minemail.com 20minutemail.com temp-mail.org temp-mail.io tempmail.com tempmail.net tempmail.dev tempmailo.com
  tempail.com tempr.email tmpmail.org tmpmail.net tmpeml.com yopmail.com yopmail.net yopmail.fr getnada.com nada.email dispostable.com
  trashmail.com trashmail.de trashmail.net maildrop.cc mailnesia.com moakt.com moakt.cc emailondeck.com mohmal.com fakeinbox.com
  throwawaymail.com mintemail.com burnermail.io 1secmail.com 1secmail.org 1secmail.net mailpoof.com spamgourmet.com mytemp.email
  inboxkitten.com mailcatch.com mailsac.com dropmail.me emltmp.com spymail.one fexpost.com fexbox.org minimail.gq tempinbox.com
  getairmail.com airmail.cc vomoto.com linshiyouxiang.net mail.tm mail.gw cyclelove.cc rteet.com dcctb.com kzccv.com qiott.com
  wuuvo.com ezztt.com icznn.com vjuum.com laafd.com txcct.com cuvox.de armyspy.com dayrep.com einrot.com fleckens.hu gustr.com jourrapide.com
  rhyta.com superrito.com teleworm.us crazymailing.com mailforspam.com spambox.us anonaddy.me`.split(/\s+/).filter(Boolean),
);
const DISPOSABLE_HINT = /temp-?mail|tmp-?mail|10minute|minutemail|disposable|trashmail|throwaway|mailinator|guerrilla|yopmail|fakemail|fakeinbox|burner|spam/i;

export function isDisposableEmail(email: string | null | undefined): boolean {
  const domain = String(email ?? "").toLowerCase().split("@")[1]?.trim() ?? "";
  if (!domain) return false;
  if (DISPOSABLE.has(domain)) return true;
  // поддомены одноразовых сервисов (x.mailinator.com) и «говорящие» названия
  const base = domain.split(".").slice(-2).join(".");
  return DISPOSABLE.has(base) || DISPOSABLE_HINT.test(domain);
}

/** Явно тестовая анкета: «Test Specialist», «Hijack Name Test», «Тестовая услуга один». */
export function looksLikeTest(name: string, services: string): boolean {
  const n = ` ${name.toLowerCase()} `;
  if (/[\s\-_.,](test|тест|testing|qwerty|asdf)[\s\-_.,0-9]/i.test(n)) return true;
  if (/hijack|xss|<script|sql injection|security test|duplicate phone/i.test(`${name} ${services}`)) return true;
  return /тестов(ая|ые|ой) услуг|test service/i.test(services);
}

/**
 * Не больше max событий в сутки с одного адреса — счётчик в базе (переживает перезапуски сервера,
 * в отличие от rateLimit в памяти). Возвращает false, если лимит исчерпан.
 */
export async function dailyQuota(scope: string, ip: string, max: number): Promise<boolean> {
  const sb = supabase();
  if (!sb || !ip) return true;
  const day = new Date().toISOString().slice(0, 10);
  const prefix = `${scope}:${ip}:${day}:`;
  const r = await sb.from("_nm_once").select("key", { count: "exact", head: true }).like("key", `${prefix}%`);
  if ((r.count ?? 0) >= max) return false;
  await sb.from("_nm_once").insert({ key: prefix + Math.random().toString(36).slice(2, 10) }).then(() => null, () => null);
  return true;
}
