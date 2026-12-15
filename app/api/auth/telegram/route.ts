import { NextResponse } from "next/server";
import { createHash, createHmac, timingSafeEqual } from "crypto";
import { telegramToken } from "@/lib/telegram";
import { getMastersByChatId } from "@/lib/db";
import { setSpecCookies } from "@/lib/spec-auth";
import { CLIENT_COOKIE, clientCookieValue } from "@/lib/client-auth";
import { makeJoinToken } from "@/lib/join-token";
import { isLocale } from "@/lib/i18n/config";

/**
 * Вход через Telegram в одно касание (окно Telegram «Подтвердить вход» на сайте, без перехода в бота).
 * Telegram подписывает данные ключом бота — проверяем по правилам: https://core.telegram.org/widgets/login#checking-authorization
 * Клиент → «Мои заявки». Специалист с анкетой → кабинет. Без анкеты → анкета с уже подставленным именем и Telegram.
 */
type TgUser = { id: number; first_name?: string; last_name?: string; username?: string; photo_url?: string; auth_date: number; hash: string };

function verify(u: TgUser, token: string): boolean {
  if (!u || typeof u.hash !== "string" || !u.id) return false;
  const check = Object.entries(u)
    .filter(([k, v]) => k !== "hash" && v !== undefined && v !== null)
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join("\n");
  const key = createHash("sha256").update(token).digest();
  const good = createHmac("sha256", key).update(check).digest("hex");
  if (good.length !== u.hash.length || !timingSafeEqual(Buffer.from(good), Buffer.from(u.hash))) return false;
  return Date.now() / 1000 - Number(u.auth_date) < 86400;
}

const safeNext = (n: unknown, lang: string) => (typeof n === "string" && /^\/(ru|en|ka)(\/[\w\-/?=&%.#]*)?$/.test(n) && !n.startsWith("//") ? n : `/${lang}/my`);

export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { user?: TgUser; intent?: string; lang?: string; next?: string; claim?: string } | null;
  const lang = isLocale(b?.lang) ? b!.lang! : "ru";
  const token = telegramToken();
  if (!b?.user || !token || !verify(b.user, token)) return NextResponse.json({ ok: false }, { status: 401 });
  const u = b.user;
  const name = [u.first_name, u.last_name].filter(Boolean).join(" ").slice(0, 80);
  const secure = process.env.NODE_ENV === "production";

  if (b.intent === "spec" || b.intent === "join" || b.intent === "link") {
    const masters = (await getMastersByChatId(u.id).catch(() => [])).filter((m) => m.status !== "rejected");
    const m = masters.find((x) => x.status === "published") ?? masters[0];
    const { botAction } = await import("@/lib/feedback");
    await botAction(u.id, m ? "tg_login_spec" : "tg_join").catch(() => null);
    if (m) {
      const res = NextResponse.json({ ok: true, url: `/${lang}/cabinet` });
      setSpecCookies(res, m.id);
      return res;
    }
    // анкеты нет — открываем анкету: имя и Telegram уже подставлены, Telegram подключён (номер вводит сам)
    const t = makeJoinToken({ chatId: u.id, phone: "", username: u.username ?? null, name, photoFileId: null });
    return NextResponse.json({ ok: true, url: `/${lang}/join?t=${encodeURIComponent(t)}` });
  }

  // клиент: только что оставил заявку и выбрал «ответы в Telegram» — привязываем её
  if (b.claim && /^[\w-]{6,64}$/.test(b.claim)) {
    const { getRequestByLinkToken, updateRequest } = await import("@/lib/db");
    const r = await getRequestByLinkToken(b.claim).catch(() => null);
    if (r && !r.client_tg_chat_id) {
      await updateRequest(r.id, { client_tg_chat_id: u.id }).catch(() => null);
      const { activatePending } = await import("@/lib/request-dispatch");
      await activatePending(r, u.id).catch((e) => console.error("[activate]", e));
    }
  }
  await import("@/lib/feedback").then((f) => f.botAction(u.id, "tg_login_client")).catch(() => null);
  const c = clientCookieValue(u.id, u.first_name ?? "");
  const res = NextResponse.json({ ok: true, url: safeNext(b.next, lang) });
  res.cookies.set(CLIENT_COOKIE, c.value, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: c.maxAge });
  return res;
}
