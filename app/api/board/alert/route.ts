import { NextResponse } from "next/server";
import { catOf, parseFilter, subOf } from "@/lib/board";
import { boardUser } from "@/lib/board-auth";
import { saveBoardAlert } from "@/lib/board-db";
import { alertLabel } from "@/lib/board-text";
import { CITY_IDS } from "@/lib/cities";
import { isLocale } from "@/lib/i18n/config";

/** «Сохранить поиск»: новые подходящие объявления придут в Telegram. */
export async function POST(req: Request) {
  const who = await boardUser();
  if (!who) return NextResponse.json({ ok: false, error: "login" }, { status: 401 });
  const b = await req.json().catch(() => null);
  if (!b) return NextResponse.json({ ok: false }, { status: 400 });
  const cat = catOf(b.cat)?.id;
  const sub = cat ? subOf(cat, b.sub)?.id : undefined;
  const { page: _p, sort: _s, ...f } = parseFilter(Object.fromEntries(new URLSearchParams(String(b.qs ?? "").slice(0, 600))), CITY_IDS, cat, sub);
  void _p;
  void _s;
  const query = JSON.parse(JSON.stringify(f));
  const r = await saveBoardAlert(who.chatId, query, alertLabel(query, isLocale(b.lang) ? b.lang : "ru"));
  return NextResponse.json({ ok: r !== "limit", state: r });
}
