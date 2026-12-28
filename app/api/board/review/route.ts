import { NextResponse } from "next/server";
import { boardMe } from "@/lib/board-auth";
import { getBoardItem, getChat, messagesOf } from "@/lib/board-db";
import { askAdminAboutReview } from "@/lib/board-notify";
import { addReview, getReview, myReview, profileOf, updateReview } from "@/lib/board-profile";
import { rateLimit } from "@/lib/rate-limit";

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r/g, "").trim().slice(0, max) : "") || null;

/** Отзыв о продавце: { chat, stars, outcome, text }. Ответ продавца: { id, reply }. */
export async function POST(req: Request) {
  const me = await boardMe();
  if (!me) return NextResponse.json({ ok: false, error: "login" }, { status: 401 });
  if (!rateLimit(`breview:${me.chatId}`, 20, 3600_000)) return NextResponse.json({ ok: false, error: "limit" }, { status: 429 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;

  if (b.id) {
    const r = await getReview(String(b.id));
    if (!r || r.seller_chat_id !== me.chatId || r.status !== "published") return NextResponse.json({ ok: false }, { status: 404 });
    await updateReview(r.id, { reply: clean(b.reply, 600) });
    return NextResponse.json({ ok: true });
  }

  const c = await getChat({ id: String(b.chat ?? "") });
  if (!c || c.buyer_chat_id !== me.chatId) return NextResponse.json({ ok: false }, { status: 404 });
  const stars = Math.round(Number(b.stars));
  if (!(stars >= 1 && stars <= 5)) return NextResponse.json({ ok: false, error: "stars" }, { status: 422 });
  // отзыв — только после настоящего разговора: продавец ответил хотя бы раз
  if (!(await messagesOf(c.id)).some((m) => m.side === "seller")) return NextResponse.json({ ok: false, error: "early" }, { status: 422 });
  if (await myReview(me.chatId, c.item_id)) return NextResponse.json({ ok: false, error: "twice" }, { status: 409 });
  const item = await getBoardItem(c.item_id);
  const r = await addReview({
    seller_chat_id: c.seller_chat_id,
    author_chat_id: me.chatId,
    author_name: me.name.slice(0, 60) || null,
    item_id: c.item_id,
    item_title: item?.title ?? null,
    stars,
    outcome: b.outcome === "nodeal" || b.outcome === "talk" ? b.outcome : "deal",
    text: clean(b.text, 1500),
  });
  if (!r) return NextResponse.json({ ok: false, error: "twice" }, { status: 409 });
  await askAdminAboutReview(r, (await profileOf(c.seller_chat_id))?.name || c.seller_name || "").catch(() => null);
  return NextResponse.json({ ok: true });
}
