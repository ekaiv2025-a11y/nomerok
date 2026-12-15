import { NextResponse, type NextRequest } from "next/server";
import { botLink } from "@/lib/telegram";

/** Переход в бота с нужной командой: /api/tg-start?p=ca_plumber_tbilisi → t.me/бот?start=… (имя бота знает только сервер). */
export async function GET(req: NextRequest) {
  const p = (req.nextUrl.searchParams.get("p") ?? "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);
  const link = await botLink(p || "site").catch(() => null);
  return NextResponse.redirect(link ?? new URL("/ru", req.url), 302);
}
