import { NextResponse, type NextRequest } from "next/server";
import { countBoard, getBoardItem } from "@/lib/board-db";
import { formatPhone } from "@/lib/phone";
import { rateLimit } from "@/lib/rate-limit";
import { visitorId } from "@/lib/request-info";

/** «Показать телефон»: номер отдаём только по нажатию (не лежит в странице) и считаем обращение. */
export async function GET(req: NextRequest) {
  const who = await visitorId();
  if (!rateLimit(`bcontact:${who}`, 60, 3600_000)) return NextResponse.json({ ok: false }, { status: 429 });
  const i = await getBoardItem(req.nextUrl.searchParams.get("id") ?? "");
  if (!i || i.status !== "published" || i.contact_mode === "msg" || !i.contact_phone) return NextResponse.json({ ok: false }, { status: 404 });
  if (rateLimit(`bcontact:${who}:${i.id}`, 1, 86400_000)) await countBoard(i.id, "contacts").catch(() => null);
  return NextResponse.json({ ok: true, phone: formatPhone(i.contact_phone), tel: i.contact_phone }, { headers: { "Cache-Control": "private, no-store" } });
}
