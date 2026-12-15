import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { supabase } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request-info";
import { MAX_REQUEST_VIDEO_MB, VIDEO_TYPES } from "@/lib/request-media";

/**
 * Видео к заявке: сайт выдаёт одноразовую ссылку для загрузки, и телефон отправляет файл прямо в хранилище
 * (через сайт большие файлы не проходят). В заявку потом уходит только ссылка на видео.
 */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { type?: string; size?: number } | null;
  const ext = VIDEO_TYPES[b?.type ?? ""];
  if (!ext || !b?.size || b.size > MAX_REQUEST_VIDEO_MB * 1024 * 1024) return NextResponse.json({ ok: false }, { status: 422 });
  if (!rateLimit("reqvideo:" + (await clientIp()), 5)) return NextResponse.json({ ok: false }, { status: 429 });
  const sb = supabase();
  if (!sb) return NextResponse.json({ ok: false }, { status: 503 });
  const path = `requests/v/${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${ext}`;
  const r = await sb.storage.from("photos").createSignedUploadUrl(path);
  if (r.error || !r.data?.signedUrl) return NextResponse.json({ ok: false }, { status: 500 });
  return NextResponse.json({ ok: true, upload: r.data.signedUrl, url: sb.storage.from("photos").getPublicUrl(path).data.publicUrl });
}
