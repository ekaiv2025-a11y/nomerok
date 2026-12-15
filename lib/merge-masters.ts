import "server-only";
import { adminGetMaster, adminUpdateMaster, supabase } from "./db";
import type { Master, WorkMode } from "./types";

/*
 * Объединить две анкеты одного специалиста (например, «студия» и «выезд»).
 * Основная остаётся, вторая уходит в архив, а всё полезное переезжает в основную:
 * отзывы, заявки и отклики, просмотры, избранное клиентов, бонусы, мероприятия, статьи, фото работ, адрес.
 * Старая ссылка второй анкеты дальше ведёт на основную.
 */

const uniq = <T,>(a: T[]) => a.filter((x, i) => a.indexOf(x) === i);

function mode(a: WorkMode, b: WorkMode): WorkMode {
  if (a === b) return a;
  const set = new Set([a, b]);
  if (set.has("both") || (set.has("at_client") && set.has("at_place"))) return "both";
  return a === "online" ? b : a;
}

export async function mergeMasters(keepId: string, dupId: string): Promise<{ ok: boolean; error?: string; moved: Record<string, number> }> {
  const sb = supabase();
  const moved: Record<string, number> = {};
  if (!sb) return { ok: false, error: "нет базы", moved };
  if (keepId === dupId) return { ok: false, error: "это одна и та же анкета", moved };
  const [keep, dup] = await Promise.all([adminGetMaster(keepId), adminGetMaster(dupId)]);
  if (!keep || !dup) return { ok: false, error: "анкета не найдена", moved };

  // 1) строки других таблиц — переносим на основную анкету
  const bulk = async (table: string, col: string) => {
    const r = await sb.from(table).update({ [col]: keepId }).eq(col, dupId).select(col);
    moved[table] = (moved[table] ?? 0) + (r.data?.length ?? 0);
    return !r.error;
  };
  // где есть «уникальность» (один отзыв от человека, один отклик на заявку) — по одной строке, дубли удаляем
  const oneByOne = async (table: string, idCol: string, uniqCol: string) => {
    const r = await sb.from(table).select(`${idCol}, ${uniqCol}`).eq("master_id", dupId).limit(5000);
    const have = await sb.from(table).select(uniqCol).eq("master_id", keepId).limit(5000);
    const taken = new Set(((have.data ?? []) as unknown as Record<string, unknown>[]).map((x) => String(x[uniqCol])));
    for (const row of (r.data ?? []) as unknown as Record<string, unknown>[]) {
      if (taken.has(String(row[uniqCol]))) await sb.from(table).delete().eq(idCol, row[idCol] as string);
      else if (!(await sb.from(table).update({ master_id: keepId }).eq(idCol, row[idCol] as string)).error) moved[table] = (moved[table] ?? 0) + 1;
    }
  };
  await oneByOne("reviews", "id", "author_chat_id");
  await oneByOne("request_responses", "id", "request_id");
  await bulk("requests", "master_id");
  await bulk("requests", "outcome_master_id");
  await bulk("contact_views", "master_id");
  if (!(await bulk("profile_views", "master_id"))) await sb.from("profile_views").delete().eq("master_id", dupId); // дни, где обе анкеты смотрел один человек
  await bulk("referrals", "master_id");
  await bulk("events", "master_id");
  await bulk("posts", "author_master_id");
  await bulk("listings", "master_id");
  await bulk("listing_templates", "master_id");
  await bulk("realty_channels", "master_id");
  // бонус за рекомендацию: одна запись на анкету
  const offerKeep = await sb.from("referral_offers").select("master_id").eq("master_id", keepId).maybeSingle();
  if (offerKeep.data) await sb.from("referral_offers").delete().eq("master_id", dupId);
  else await bulk("referral_offers", "master_id");
  // места (клиника/салон): одна связь на место
  const orgs = await sb.from("org_members").select("place_id").eq("master_id", dupId);
  for (const o of (orgs.data ?? []) as { place_id: string }[]) {
    const r = await sb.from("org_members").update({ master_id: keepId }).eq("master_id", dupId).eq("place_id", o.place_id);
    if (r.error) await sb.from("org_members").delete().eq("master_id", dupId).eq("place_id", o.place_id);
  }
  // избранное клиентов хранится по адресу анкеты
  const favs = await sb.from("client_favs").select("chat_id").eq("slug", dup.slug).limit(5000);
  for (const f of (favs.data ?? []) as { chat_id: number }[]) {
    const r = await sb.from("client_favs").update({ slug: keep.slug }).eq("chat_id", f.chat_id).eq("slug", dup.slug);
    if (r.error) await sb.from("client_favs").delete().eq("chat_id", f.chat_id).eq("slug", dup.slug);
  }

  // 2) сама основная анкета: адрес студии, выезд, фото работ, услуги
  const lines = (s: string) => s.split(/\n/).map((x) => x.trim()).filter(Boolean);
  const patch: Partial<Master> = {
    work_mode: mode(keep.work_mode, dup.work_mode),
    portfolio: [...(keep.portfolio ?? []), ...(dup.portfolio ?? []).filter((p) => !(keep.portfolio ?? []).some((k) => k.url === p.url))].slice(0, 12),
    services: uniq([...lines(keep.services ?? ""), ...lines(dup.services ?? "")]).join("\n"),
    languages: uniq([...(keep.languages ?? []), ...(dup.languages ?? [])]),
    extra_categories: uniq([...(keep.extra_categories ?? []), dup.category, ...(dup.extra_categories ?? [])]).filter((c) => c !== keep.category).slice(0, 3),
  };
  if (!keep.place_address && dup.place_address) Object.assign(patch, { place_address: dup.place_address, place_lat: dup.place_lat, place_lng: dup.place_lng });
  else if (dup.place_address && dup.place_address !== keep.place_address && (keep.extra_places ?? []).length < 5)
    patch.extra_places = [...(keep.extra_places ?? []), ...(dup.place_lat != null && dup.place_lng != null ? [{ address: dup.place_address, lat: dup.place_lat, lng: dup.place_lng }] : [])];
  if (!keep.about?.trim() && dup.about?.trim()) patch.about = dup.about;
  if (!keep.photo_url && dup.photo_url) patch.photo_url = dup.photo_url;
  if (!keep.phone_verified_at && dup.phone_verified_at) patch.phone_verified_at = dup.phone_verified_at;
  if (!keep.tg_chat_id && dup.tg_chat_id) Object.assign(patch, { tg_chat_id: dup.tg_chat_id, tg_username: dup.tg_username });
  if (!keep.short && dup.short) {
    await adminUpdateMaster(dup.id, { short: null });
    patch.short = dup.short;
  }
  await adminUpdateMaster(keep.id, patch);
  await sb.from("master_translations").delete().in("master_id", [keepId, dupId]); // переведём заново по новому тексту

  // 3) вторая — в архив, её адрес ведёт на основную
  await adminUpdateMaster(dup.id, { archived_at: new Date().toISOString(), archived_reason: "admin", admin_note: `${dup.admin_note ? dup.admin_note + "\n" : ""}Объединена с ${keep.slug}` });
  await sb.from("_nm_once").insert({ key: `merged:${dup.slug}:${keep.slug}` });
  return { ok: true, moved };
}

/** Старый адрес объединённой анкеты → адрес основной. */
export async function mergedTarget(slug: string): Promise<string | null> {
  const r = await supabase()?.from("_nm_once").select("key").like("key", `merged:${slug}:%`).limit(1);
  const k = (r?.data?.[0] as { key: string } | undefined)?.key;
  return k ? k.split(":")[2] ?? null : null;
}

/** Другие анкеты того же человека (тот же Telegram или тот же аккаунт входа) — для «Объединить» в кабинете. */
export async function ownTwins(m: Master): Promise<Master[]> {
  const sb = supabase();
  if (!sb) return [];
  const or = [m.tg_chat_id ? `tg_chat_id.eq.${m.tg_chat_id}` : "", m.account_id ? `account_id.eq.${m.account_id}` : ""].filter(Boolean).join(",");
  if (!or) return [];
  const r = await sb.from("masters").select("*").or(or).limit(10);
  return ((r.data ?? []) as Master[]).filter((x) => x.id !== m.id && !x.archived_at && x.status !== "rejected");
}
