import { NextResponse } from "next/server";
import { AUTH } from "@/lib/auth-text";
import { accountByChatId, normEmail, setAccountEmail, validEmail } from "@/lib/accounts";
import { asLang } from "@/lib/account-auth";
import { checkCode, issueCode } from "@/lib/auth-codes";
import { boardMe } from "@/lib/board-auth";
import { isLocked, passwordFail, saveProfile } from "@/lib/board-profile";
import { mailEnabled, mailLayout, sendMail } from "@/lib/mail";
import { checkPassword, goodPassword, hashPassword } from "@/lib/phone-auth";
import { PA } from "@/lib/phone-text";
import { rateLimit } from "@/lib/rate-limit";

/** Настройки профиля на доске: save, password, email_send, email_verify, tg_off. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const lang = asLang(b.lang);
  const e = PA[lang].err;
  const fail = (error: string, field: string, status = 422) => NextResponse.json({ ok: false, error, field }, { status });
  const me = await boardMe();
  if (!me) return fail(e.ticket, "login", 401);
  if (!rateLimit(`bprofile:${me.chatId}`, 60, 3600_000)) return fail(e.net, "net", 429);

  if (b.action === "save") {
    const name = String(b.name ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
    if (name.length < 2 || /(?:\d[\s()+-]*){7,}|https?:|www\.|@/i.test(name)) return fail(e.name, "name");
    const url = typeof b.photo === "string" && (/^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/photos\/board\//.test(b.photo) || (process.env.LOCAL_DB === "1" && b.photo.startsWith("data:image/"))) ? b.photo : null;
    await saveProfile(me.chatId, { name, seller_type: b.seller_type === "company" ? "company" : "private", photo: url });
    return NextResponse.json({ ok: true });
  }

  if (b.action === "password") {
    const p = me.profile;
    // пароль нужен вместе с телефоном или почтой: по ним потом входят
    if (!p?.phone_verified_at && !(await accountByChatId(me.chatId))?.email) return fail(e.phone, "password");
    if (p && isLocked(p)) return fail(e.locked, "old", 429);
    if (p?.pass_hash && !(await checkPassword(String(b.old ?? ""), p.pass_hash))) {
      await passwordFail(p).catch(() => null);
      return fail(e.oldPass, "old");
    }
    const pass = String(b.password ?? "");
    if (!goodPassword(pass)) return fail(e.pass, "password");
    await saveProfile(me.chatId, { pass_hash: await hashPassword(pass), fails: 0, locked_until: null });
    return NextResponse.json({ ok: true });
  }

  if (b.action === "tg_off") {
    if (me.profile) await saveProfile(me.chatId, { notify_chat_id: null });
    return NextResponse.json({ ok: true });
  }

  if (b.action === "email_send" || b.action === "email_verify") {
    const email = String(b.email ?? "").trim();
    if (!validEmail(email)) return fail(e.email, "email");
    const acc = await accountByChatId(me.chatId);
    if (!acc || acc.email || !mailEnabled()) return fail(e.net, "email");
    if (b.action === "email_send") {
      const code = await issueCode(email);
      if (!code) return fail(AUTH[lang].tooMany, "email", 429);
      const ok = await sendMail({ to: normEmail(email), subject: AUTH[lang].subject(code), html: mailLayout({ title: AUTH[lang].mailTitle, bodyHtml: AUTH[lang].mailBody(code) }) });
      return ok ? NextResponse.json({ ok: true }) : fail(e.net, "email", 502);
    }
    const res = await checkCode(email, String(b.code ?? ""));
    if (res !== "ok") return fail(res === "bad" ? e.code : e.expired, "code");
    if (!(await setAccountEmail(acc.id, email))) return fail(e.emailTaken, "email", 409);
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ ok: false }, { status: 400 });
}
