import { NextResponse } from "next/server";
import { getBoardItem, updateBoardItem } from "@/lib/board-db";
import { rateLimit } from "@/lib/rate-limit";
import { visitorId } from "@/lib/request-info";
import { SITE_URL } from "@/lib/site";
import { escapeHtml, notifyAdmin } from "@/lib/telegram";

const REASONS: Record<string, string> = { sold: "уже продано", wrong: "неверная цена, рубрика или описание", fake: "похоже на обман", forbidden: "запрещённый товар", other: "другое" };

/** Жалоба на объявление. Три жалобы — объявление скрывается до проверки. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const i = await getBoardItem(String(b?.id ?? ""));
  if (!i) return NextResponse.json({ ok: false }, { status: 404 });
  if (!rateLimit(`breport:${await visitorId()}:${i.id}`, 1, 86400_000)) return NextResponse.json({ ok: true });
  const reports = i.reports + 1;
  await updateBoardItem(i.id, { reports, ...(reports >= 3 && i.status === "published" ? { status: "hidden" as const } : {}) });
  await notifyAdmin(`🚩 Жалоба на объявление с доски (${REASONS[b.reason] ?? "другое"}), всего: ${reports}${reports >= 3 ? " — объявление скрыто до вашей проверки" : ""}\n«${escapeHtml(i.title)}»\n${SITE_URL}/ru/board/item/${i.id}\n${SITE_URL}/admin/board`);
  return NextResponse.json({ ok: true });
}
