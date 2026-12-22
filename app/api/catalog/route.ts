import { type NextRequest, NextResponse } from "next/server";
import { searchText, slimMaster } from "@/lib/catalog-slim";
import { isLocale } from "@/lib/i18n/config";
import { publicCatalog } from "@/lib/public-catalog";

/** Весь каталог для поиска: карточки + тексты анкет. Браузер берёт его, когда человек начал искать. */
export async function GET(req: NextRequest) {
  const l = req.nextUrl.searchParams.get("lang") ?? "";
  const lang = isLocale(l) ? l : "ru";
  try {
    const items = (await publicCatalog(lang)).map((m) => ({ m: slimMaster(m), t: searchText(m) }));
    return NextResponse.json({ items }, { headers: { "Cache-Control": "public, max-age=60", "Vercel-CDN-Cache-Control": "max-age=300, stale-while-revalidate=86400" } });
  } catch {
    return NextResponse.json({ items: [] }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
