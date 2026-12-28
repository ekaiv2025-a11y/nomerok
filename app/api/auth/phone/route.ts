import { NextResponse } from "next/server";
import { AUTH } from "@/lib/auth-text";
import { accountByChatId, accountByEmail, accountChatId, createPhoneAccount, loginAccount, normEmail, validEmail } from "@/lib/accounts";
import { applyCookies, asLang, finishLogin, safeNext } from "@/lib/account-auth";
import { checkCode, codeVia, issueCode } from "@/lib/auth-codes";
import { boardUser } from "@/lib/board-auth";
import { isLocked, passwordFail, profileByPhone, profileOf, saveProfile, type BoardProfile } from "@/lib/board-profile";
import { CLIENT_COOKIE, clientCookieValue } from "@/lib/client-auth";
import { mailEnabled, mailLayout, sendMail } from "@/lib/mail";
import { normalizePhone } from "@/lib/phone";
import { checkPassword, goodPassword, hashPassword, sendPhoneCode, telKey } from "@/lib/phone-auth";
import { PA } from "@/lib/phone-text";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request-info";
import { readSigned, signData } from "@/lib/signed";
import { isDisposableEmail } from "@/lib/spam-guard";
import { botLink } from "@/lib/telegram";

/** Номер (p) или почта (e) подтверждены кодом — ждём имя и пароль (или новый пароль). Живёт 30 минут. */
type Ticket = { p?: string; e?: string; r?: 1; t?: number };

/** Профиль по подтверждённому телефону или по почте аккаунта. */
async function find(phone: string | null, email: string | null): Promise<BoardProfile | null> {
  if (phone) return profileByPhone(phone);
  const acc = email ? await accountByEmail(email) : null;
  return acc ? profileOf(accountChatId(acc.num)) : null;
}

const badName = (v: string) => v.length < 2 || /(?:\d[\s()+-]*){7,}|https?:|www\.|@/i.test(v);

/**
 * Вход и регистрация на доске: в одном поле телефон или почта (как на Avito).
 * Код на почту — письмом, на телефон — через бота (или СМС, если подключены). Дальше:
 * login — телефон или почта и пароль; send — прислать код; verify — проверить код;
 * finish — имя и пароль нового профиля (или новый пароль после «Забыли пароль?»).
 */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const lang = asLang(b.lang);
  const e = PA[lang].err;
  const fail = (error: string, field: string, status = 422) => NextResponse.json({ ok: false, error, field }, { status });
  const next = safeNext(b.next, lang) ?? `/${lang}/board/my`;
  const ip = await clientIp();

  /** Впустить: cookie клиента, для аккаунтов сайта — ещё и cookie аккаунта. */
  const enter = async (p: Pick<BoardProfile, "chat_id" | "name">) => {
    const acc = await accountByChatId(p.chat_id);
    if (acc) {
      const done = await finishLogin({ ...acc, name: p.name || acc.name }, "client", lang, next);
      return applyCookies(NextResponse.json({ ok: true, url: done.url }), done.cookies);
    }
    const c = clientCookieValue(p.chat_id, p.name);
    const res = NextResponse.json({ ok: true, url: next });
    res.cookies.set(CLIENT_COOKIE, c.value, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: c.maxAge });
    return res;
  };

  if (b.action === "finish") {
    const tk = readSigned<Ticket>("phone-new", String(b.ticket ?? ""));
    if (!tk?.p && !tk?.e) return fail(e.ticket, "ticket");
    const pass = String(b.password ?? "");
    if (!goodPassword(pass)) return fail(e.pass, "password");
    const have = await find(tk.p ?? null, tk.e ?? null);
    if (tk.r) {
      if (!have) return fail(e.ticket, "ticket");
      await saveProfile(have.chat_id, { pass_hash: await hashPassword(pass), fails: 0, locked_until: null });
      return enter(have);
    }
    if (have?.pass_hash) return fail(e.ticket, "ticket"); // профиль уже создан (второе нажатие, старая вкладка)
    const name = String(b.name ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
    if (badName(name)) return fail(e.name, "name");
    try {
      const chat_id = tk.e ? accountChatId((await loginAccount({ provider: "email", key: tk.e, email: tk.e, emailVerified: true, name, lang })).num) : (tk.t ?? accountChatId((await createPhoneAccount(name, lang)).num));
      return await enter(await saveProfile(chat_id, { name, ...(tk.p ? { phone: tk.p, phone_verified_at: new Date().toISOString() } : {}), pass_hash: await hashPassword(pass), lang }));
    } catch (x) {
      console.error("[phone] профиль", x);
      return fail(e.net, "net", 500);
    }
  }

  // в поле — почта или телефон
  const raw = String(b.phone ?? "").trim();
  const email = raw.includes("@") ? normEmail(raw) : null;
  if (email && !validEmail(email)) return fail(e.email, "phone");
  const phone = email ? null : normalizePhone(raw);
  if (!email && !phone) return fail(e.phone, "phone");

  if (b.action === "login") {
    if (!rateLimit("phonelogin:" + ip, 40)) return fail(e.locked, "password", 429);
    const p = await find(phone, email);
    if (p && isLocked(p)) return fail(e.locked, "password", 429);
    if (!(await checkPassword(String(b.password ?? ""), p?.pass_hash))) {
      if (p?.pass_hash) await passwordFail(p).catch(() => null);
      return fail(e.wrong, "password");
    }
    if (p!.fails) await saveProfile(p!.chat_id, { fails: 0 }).catch(() => null);
    return enter(p!);
  }

  if (b.action === "send") {
    if (!rateLimit("phonesend:" + ip, 20)) return fail(e.many, "phone", 429);
    if (email) {
      if (isDisposableEmail(email)) return fail(e.tempMail, "phone");
      if (!mailEnabled()) return fail(e.mailOff, "phone", 503);
      const code = await issueCode(email);
      if (!code) return fail(e.many, "phone", 429);
      const t = AUTH[lang];
      const sent = await sendMail({ to: email, subject: t.subject(code), html: mailLayout({ title: t.mailTitle, bodyHtml: t.mailBody(code) }) });
      return sent ? NextResponse.json({ ok: true, via: "mail", phone: email }) : fail(e.mailOff, "phone", 502);
    }
    if (!phone) return fail(e.phone, "phone");
    const via = b.via === "bot" ? "bot" : await sendPhoneCode(phone, lang, ip);
    if (via === "many") return fail(e.many, "phone", 429);
    return NextResponse.json({ ok: true, via, phone, bot: await botLink(`code_${lang}`) });
  }

  if (b.action === "verify") {
    if (!rateLimit("phonecode:" + ip, 30)) return fail(e.many, "code", 429);
    if (email) {
      const res = await checkCode(email, String(b.code ?? ""));
      if (res !== "ok") return fail(res === "bad" ? e.code : e.expired, "code");
      const p = await find(null, email);
      if (p?.pass_hash && b.mode !== "reset") return enter(p);
      if (p?.pass_hash) return NextResponse.json({ ok: true, step: "reset", ticket: signData("phone-new", { e: email, r: 1 }, 0.5) });
      // новый человек или уже входил на сайт по почте, но профиля с паролем ещё нет
      return NextResponse.json({ ok: true, step: "new", ticket: signData("phone-new", { e: email }, 0.5), name: p?.name || (await accountByEmail(email))?.name || "" });
    }
    if (!phone) return fail(e.phone, "phone");
    const via = await codeVia(telKey(phone));
    const res = await checkCode(telKey(phone), String(b.code ?? ""));
    if (res !== "ok") return fail(res === "bad" ? e.code : e.expired, "code");
    const p = await profileByPhone(phone);

    // Уже вошёл (через Telegram, почту, кабинет) и подтверждает номер
    if (b.mode === "bind") {
      const me = await boardUser();
      if (!me) return fail(e.ticket, "ticket", 401);
      if (p && p.chat_id !== me.chatId) return fail(e.taken, "phone", 409);
      const own = await profileOf(me.chatId);
      try {
        await saveProfile(me.chatId, {
          phone,
          phone_verified_at: new Date().toISOString(),
          ...(own?.name ? {} : { name: me.name.slice(0, 60) }),
          ...(own ? {} : { lang }),
          ...(me.chatId < 0 && via && !own?.notify_chat_id ? { notify_chat_id: via.tg_id } : {}),
        });
      } catch {
        return fail(e.taken, "phone", 409);
      }
      return NextResponse.json({ ok: true, url: next });
    }

    // код пришёл в бот — туда же будем присылать сообщения покупателей
    if (p && p.chat_id < 0 && via && !p.notify_chat_id) await saveProfile(p.chat_id, { notify_chat_id: via.tg_id }).catch(() => null);
    if (p && b.mode !== "reset") return enter(p);
    if (p) return NextResponse.json({ ok: true, step: "reset", ticket: signData("phone-new", { p: phone, r: 1 }, 0.5) });
    // Номер новый. Код брал в боте — профиль сразу привязан к его Telegram; если там уже есть профиль с другим номером, меняем номер в нём
    const tgOwn = via ? await profileOf(via.tg_id) : null;
    if (tgOwn) {
      await saveProfile(tgOwn.chat_id, { phone, phone_verified_at: new Date().toISOString() });
      return enter(tgOwn);
    }
    return NextResponse.json({ ok: true, step: "new", ticket: signData("phone-new", { p: phone, ...(via ? { t: via.tg_id } : {}) }, 0.5), name: via?.tg_name ?? "" });
  }
  return NextResponse.json({ ok: false }, { status: 400 });
}
