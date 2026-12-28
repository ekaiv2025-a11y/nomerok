import { NextResponse, type NextRequest } from "next/server";
import { boardUser } from "@/lib/board-auth";
import { boardItemsByIds, chatsOf, getChat, markRead, messagesOf } from "@/lib/board-db";
import { sideOf } from "@/lib/board-notify";

const headers = { "Cache-Control": "private, no-store" };

/** Без id — сколько непрочитанных; с id — сообщения переписки (и отмечаем прочитанными). */
export async function GET(req: NextRequest) {
  const who = await boardUser();
  if (!who) return NextResponse.json({ ok: false }, { headers });
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    const list = await chatsOf(who.chatId);
    return NextResponse.json({ ok: true, unread: list.reduce((n, c) => n + (sideOf(c, who.chatId) === "buyer" ? c.buyer_unread : c.seller_unread), 0) }, { headers });
  }
  const c = await getChat({ id });
  const side = c && sideOf(c, who.chatId);
  if (!c || !side) return NextResponse.json({ ok: false }, { status: 404, headers });
  const [messages, items] = await Promise.all([messagesOf(c.id), boardItemsByIds([c.item_id])]);
  await markRead(c, side).catch(() => null);
  return NextResponse.json({ ok: true, side, active: items[0]?.status === "published", messages: messages.map(({ id, side, text, created_at }) => ({ id, side, text, created_at })) }, { headers });
}
