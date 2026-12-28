import { NextResponse, type NextRequest } from "next/server";
import { publicItem } from "@/lib/board";
import { boardItemsByIds } from "@/lib/board-db";

/** Избранное: объявления по списку id из браузера. Снятые тоже отдаём — с пометкой. */
export async function GET(req: NextRequest) {
  const ids = (req.nextUrl.searchParams.get("ids") ?? "").split(",").slice(0, 100);
  const items = (await boardItemsByIds(ids)).filter((i) => i.status === "published" || i.status === "sold" || i.status === "archived").map(publicItem);
  return NextResponse.json({ items }, { headers: { "Cache-Control": "no-store" } });
}
