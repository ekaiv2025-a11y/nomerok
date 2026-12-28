import { NextResponse } from "next/server";
import { boardUser } from "@/lib/board-auth";
import { countBoard, getBoardItem, getChat, openChat } from "@/lib/board-db";
import { sendBoardMessage, sideOf } from "@/lib/board-notify";
import { rateLimit } from "@/lib/rate-limit";

/** Сообщение по объявлению: { item, text } — первое от покупателя, { chat, text } — в уже открытую переписку. */
export async function POST(req: Request) {
  const who = await boardUser();
  if (!who) return NextResponse.json({ ok: false, error: "login" }, { status: 401 });
  const b = await req.json().catch(() => null);
  const text = typeof b?.text === "string" ? b.text.trim().slice(0, 1500) : "";
  if (!text) return NextResponse.json({ ok: false, error: "empty" }, { status: 400 });
  if (!rateLimit(`bmsg:${who.chatId}`, 40, 3600_000)) return NextResponse.json({ ok: false, error: "limit" }, { status: 429 });
  if (b.chat) {
    const c = await getChat({ id: String(b.chat) });
    const side = c && sideOf(c, who.chatId);
    if (!c || !side) return NextResponse.json({ ok: false, error: "notfound" }, { status: 404 });
    await sendBoardMessage(c, side, text);
    return NextResponse.json({ ok: true, chat: c.id });
  }
  const i = await getBoardItem(String(b.item ?? ""));
  if (!i || i.status !== "published" || i.contact_mode === "call") return NextResponse.json({ ok: false, error: "notfound" }, { status: 404 });
  if (i.owner_chat_id === who.chatId) return NextResponse.json({ ok: false, error: "own" }, { status: 400 });
  const c = await openChat(i, who);
  await sendBoardMessage(c, "buyer", text);
  if (!c.last_text) await countBoard(i.id, "contacts").catch(() => null);
  return NextResponse.json({ ok: true, chat: c.id });
}
