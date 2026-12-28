import { NextResponse } from "next/server";
import { accountByChatId, accountChatId, createPhoneAccount } from "@/lib/accounts";
import { applyCookies, asLang, finishLogin, safeNext } from "@/lib/account-auth";
import { checkCode, codeVia } from "@/lib/auth-codes";
import { boardUser } from "@/lib/board-auth";
import { isLocked, passwordFail, profileByPhone, profileOf, saveProfile, type BoardProfile } from "@/lib/board-profile";
import { CLIENT_COOKIE, clientCookieValue } from "@/lib/client-auth";
import { normalizePhone } from "@/lib/phone";
import { checkPassword, goodPassword, hashPassword, sendPhoneCode, telKey } from "@/lib/phone-auth";
import { PA } from "@/lib/phone-text";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request-info";
import { readSigned, signData } from "@/lib/signed";
import { botLink } from "@/lib/telegram";

/** Номер подтверждён кодом — ждём имя и пароль (или новый пароль). Живёт 30 минут. */
type Ticket = { p: string; r?: 1; t?: number };

const badName = (v: string) => v.length < 2 || /(?:\d[\s()+-]*){7,}|https?:|www\.|@/i.test(v);

/**
 * Вход и регистрация по номеру телефона, как на досках объявлений:
 * login — номер и пароль; send — прислать код; verify — проверить код;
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
    if (!tk?.p) return fail(e.ticket, "ticket");
    const pass = String(b.password ?? "");
    if (!goodPassword(pass)) return fail(e.pass, "password");
    const have = await profileByPhone(tk.p);
    if (tk.r) {
      if (!have) return fail(e.ticket, "ticket");
      await saveProfile(have.chat_id, { pass_hash: await hashPassword(pass), fails: 0, locked_until: null });
      return enter(have);
    }
    if (have) return fail(e.ticket, "ticket"); // профиль уже создан (второе нажатие, старая вкладка)
    const name = String(b.name ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
    if (badName(name)) return fail(e.name, "name");
    const chat_id = tk.t ?? accountChatId((await createPhoneAccount(name, lang)).num);
    try {
      return await enter(await saveProfile(chat_id, { name, phone: tk.p, phone_verified_at: new Date().toISOString(), pass_hash: await hashPassword(pass), lang }));
    } catch (x) {
      console.error("[phone] профиль", x);
      return fail(e.net, "net", 500);
    }
  }

  const phone = normalizePhone(String(b.phone ?? ""));
  if (!phone) return fail(e.phone, "phone");

  if (b.action === "login") {
    if (!rateLimit("phonelogin:" + ip, 40)) return fail(e.locked, "password", 429);
    const p = await profileByPhone(phone);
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
    const via = b.via === "bot" ? "bot" : await sendPhoneCode(phone, lang, ip);
    if (via === "many") return fail(e.many, "phone", 429);
    return NextResponse.json({ ok: true, via, phone, bot: await botLink(`code_${lang}`) });
  }

  if (b.action === "verify") {
    if (!rateLimit("phonecode:" + ip, 30)) return fail(e.many, "code", 429);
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
