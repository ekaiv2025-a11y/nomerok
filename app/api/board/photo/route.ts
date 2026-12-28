import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { boardUser } from "@/lib/board-auth";
import { rateLimit } from "@/lib/rate-limit";
import { uploadImage } from "@/lib/reviews-db";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Папка в хранилище видна в ссылке на фото, поэтому Telegram-id в неё не пишем — только его отпечаток. */
const folder = (chatId: number) => createHash("sha256").update(`nomerok-board-photo|${process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || ""}|${chatId}`).digest("hex").slice(0, 16);

/** Фото для объявления на доске (по одному): возвращает ссылку. */
export async function POST(req: Request) {
  const who = await boardUser();
  if (!who) return NextResponse.json({ ok: false, error: "Войдите, чтобы добавить фото" }, { status: 401 });
  if (!rateLimit(`bphoto:${who.chatId}`, 120, 3600_000)) return NextResponse.json({ ok: false, error: "Слишком много фото за час" }, { status: 429 });
  const file = (await req.formData().catch(() => null))?.get("photo");
  if (!(file instanceof Blob) || !TYPES[file.type]) return NextResponse.json({ ok: false, error: "Нужно фото JPG, PNG или WEBP" }, { status: 400 });
  if (file.size > 4 * 1024 * 1024) return NextResponse.json({ ok: false, error: "Фото слишком большое" }, { status: 400 });
  try {
    return NextResponse.json({ ok: true, url: await uploadImage(`board/${folder(who.chatId)}`, file, TYPES[file.type]) });
  } catch (e) {
    console.error("[board photo]", e);
    return NextResponse.json({ ok: false, error: "Не получилось загрузить фото" }, { status: 500 });
  }
}
