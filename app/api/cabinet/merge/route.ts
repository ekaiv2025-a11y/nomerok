import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { currentSpecialistId, setSpecCookies } from "@/lib/spec-auth";
import { adminGetMaster, adminUpdateMaster } from "@/lib/db";
import { mergeMasters, ownTwins } from "@/lib/merge-masters";
import { notifyAdmin, escapeHtml } from "@/lib/telegram";

/** Кабинет: специалист сам объединяет свои анкеты (только свои — тот же Telegram или аккаунт). */
export async function POST(req: Request) {
  const id = await currentSpecialistId();
  if (!id) return NextResponse.json({ ok: false }, { status: 401 });
  const b = (await req.json().catch(() => null)) as { keep?: string; dup?: string } | null;
  const me = await adminGetMaster(id).catch(() => null);
  if (!me || !b?.keep || !b?.dup || b.keep === b.dup) return NextResponse.json({ ok: false }, { status: 400 });
  const mine = new Set([me.id, ...(await ownTwins(me)).map((x) => x.id)]);
  if (!mine.has(b.keep) || !mine.has(b.dup)) return NextResponse.json({ ok: false }, { status: 403 });
  const keep = await adminGetMaster(b.keep);
  const dup = await adminGetMaster(b.dup);
  const r = await mergeMasters(b.keep, b.dup);
  if (!r.ok) return NextResponse.json({ ok: false, error: r.error }, { status: 422 });
  await adminUpdateMaster(b.keep, { last_active_at: new Date().toISOString() }).catch(() => null);
  revalidatePath("/", "layout");
  await notifyAdmin(`🔗 Специалист сам объединил анкеты: «${escapeHtml(dup?.name ?? "")}» (${escapeHtml(dup?.slug ?? "")}) → «${escapeHtml(keep?.name ?? "")}» (${escapeHtml(keep?.slug ?? "")})`).catch(() => null);
  const res = NextResponse.json({ ok: true });
  if (b.keep !== id) setSpecCookies(res, b.keep);
  return res;
}
