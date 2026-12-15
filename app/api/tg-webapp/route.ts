import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { telegramToken } from "@/lib/telegram";
import { getMastersByChatId } from "@/lib/db";
import { setSpecCookies } from "@/lib/spec-auth";
import { CLIENT_COOKIE, clientCookieValue } from "@/lib/client-auth";
import { isLocale } from "@/lib/i18n/config";

/**
 * Вход из Telegram Mini App (кнопка меню бота). Telegram подписывает данные пользователя ключом бота —
 * проверяем подпись по правилам Telegram и сразу пускаем: специалиста — в кабинет, клиента — в «Мои заявки».
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { initData?: string; lang?: string } | null;
  const lang = isLocale(b?.lang) ? b!.lang! : "ru";
  const token = telegramToken();
  if (!b?.initData || !token) return NextResponse.json({ ok: false }, { status: 400 });

  const params = new URLSearchParams(b.initData);
  const hash = params.get("hash") ?? "";
  params.delete("hash");
  const check = [...params.entries()].map(([k, v]) => `${k}=${v}`).sort().join("\n");
  const key = createHmac("sha256", "WebAppData").update(token).digest();
  const good = createHmac("sha256", key).update(check).digest("hex");
  if (good.length !== hash.length || !timingSafeEqual(Buffer.from(good), Buffer.from(hash))) return NextResponse.json({ ok: false }, { status: 401 });
  // данные не старше суток — чтобы перехваченную строку нельзя было использовать потом
  if (Date.now() / 1000 - Number(params.get("auth_date") ?? 0) > 86400) return NextResponse.json({ ok: false, expired: true }, { status: 401 });

  let user: { id?: number; first_name?: string } = {};
  try {
    user = JSON.parse(params.get("user") ?? "{}");
  } catch {}
  if (!user.id) return NextResponse.json({ ok: false }, { status: 400 });

  await import("@/lib/feedback").then((f) => f.botAction(user.id!, "miniapp")).catch(() => null);
  const masters = (await getMastersByChatId(user.id).catch(() => [])).filter((m) => m.status !== "rejected");
  const m = masters.find((x) => x.status === "published") ?? masters[0];
  // метка «открыто внутри Telegram»: в кабинете появятся кнопки Telegram (сторис и т. п.)
  const inTg = (res: NextResponse) => res.cookies.set("nm_in_tg", "1", { httpOnly: false, sameSite: "lax", path: "/", maxAge: 86400 });
  if (m) {
    const res = NextResponse.json({ ok: true, to: `/${lang}/cabinet` });
    setSpecCookies(res, m.id);
    inTg(res);
    return res;
  }
  const c = clientCookieValue(user.id, user.first_name ?? "");
  const res = NextResponse.json({ ok: true, to: `/${lang}/my` });
  res.cookies.set(CLIENT_COOKIE, c.value, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: c.maxAge });
  inTg(res);
  return res;
}
