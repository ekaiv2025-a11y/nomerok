import { parseExtraPlaces } from "@/lib/extra-places";
import { cleanPriceList } from "@/lib/price-list";
import { NextResponse } from "next/server";
import { isCity } from "@/lib/cities";
import { normalizeLinks } from "@/lib/links";
import { pullLinks } from "@/lib/extract-links";
import { adminGetMaster, adminUpdateMaster } from "@/lib/db";
import { normalizePhone } from "@/lib/phone";
import { cabinetSchema, firstErrors, isFakePhone, langFromBody } from "@/lib/validation";
import { currentSpecialistId } from "@/lib/spec-auth";
import { notifyAdmin, escapeHtml, replyHint } from "@/lib/telegram";
import { getDict } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";
import { CATEGORY_IDS } from "@/lib/categories";
import { MAX_EXTRA_CATEGORIES } from "@/lib/availability";
import { SUBCATS } from "@/lib/subcats";

/** Сохранение профиля из кабинета специалиста. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const lang = langFromBody(body);
  const e = getDict(lang).errors;
  const id = await currentSpecialistId();
  if (!id) return NextResponse.json({ ok: false, error: getDict(lang).cabinet.sessionExpired }, { status: 401 });
  const m = await adminGetMaster(id);
  if (!m) return NextResponse.json({ ok: false, error: e.notFound }, { status: 404 });

  const parsed = cabinetSchema(lang).safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, fields: firstErrors(parsed.error) }, { status: 422 });
  const d = parsed.data;
  // Основное направление можно сменить самому (например, выбрал по ошибке)
  const mainCat = typeof body.category === "string" && (CATEGORY_IDS as readonly string[]).includes(body.category) ? body.category : m.category;
  // Дополнительные направления: только существующие, не основное, не больше 3
  const extra = Array.isArray(body.extra_categories)
    ? [...new Set((body.extra_categories as unknown[]).map(String))].filter((c) => (CATEGORY_IDS as readonly string[]).includes(c) && c !== mainCat && c !== "other")
    : [];
  // Где работает: режим, районы, часы, точка на карте (только в пределах Грузии)
  let where: Record<string, unknown> | null = null;
  if (typeof body.work_mode === "string") {
    const mode = ["at_client", "at_place", "both", "online"].includes(body.work_mode) ? body.work_mode : "at_client";
    const lat = Number(body.place_lat);
    const lng = Number(body.place_lng);
    const hasPoint = body.place_lat != null && Number.isFinite(lat) && Number.isFinite(lng) && lat > 41 && lat < 43.7 && lng > 40 && lng < 46.8;
    const needsPlace = mode === "at_place" || mode === "both";
    if (needsPlace && !hasPoint) return NextResponse.json({ ok: false, fields: { place: getDict(lang).cabinet.placeRequired } }, { status: 422 });
    where = {
      work_mode: mode,
      service_area: String(body.service_area ?? "").trim().slice(0, 200),
      work_hours: String(body.work_hours ?? "").trim().slice(0, 120),
      place_address: needsPlace ? String(body.place_address ?? "").trim().slice(0, 200) : "",
      place_lat: needsPlace ? Math.round(lat * 1e6) / 1e6 : null,
      place_lng: needsPlace ? Math.round(lng * 1e6) / 1e6 : null,
      // второй адрес (необязательно) — только если принимает у себя
      extra_places: needsPlace ? parseExtraPlaces(body.extra_places) : [],
    };
  }
  // Уточнения («photo:interior»): только для основного и дополнительных направлений
  const cats = [mainCat, ...(Array.isArray(body.extra_categories) ? extra : m.extra_categories ?? [])];
  const subcats = Array.isArray(body.subcats)
    ? [...new Set((body.subcats as unknown[]).map(String))].filter((k) => {
        const [c, id] = k.split(":");
        return cats.includes(c) && !!SUBCATS[c]?.some((x) => x.id === id);
      }).slice(0, 20)
    : null;
  if (extra.length > MAX_EXTRA_CATEGORIES) return NextResponse.json({ ok: false, fields: { extra_categories: getDict(lang).cabinet.extraMax } }, { status: 422 });
  // Телефон: специалист может сам исправить. Новый номер — снимаем «Номер подтверждён»,
  // но если Telegram уже подключён, заявки продолжают приходить (tg_verified_at).
  let phonePatch: Record<string, unknown> = {};
  if (typeof body.phone === "string" && body.phone.trim()) {
    const np = normalizePhone(body.phone);
    if (!np || isFakePhone(np)) return NextResponse.json({ ok: false, fields: { phone: getDict(lang).errors.phoneInvalid } }, { status: 422 });
    if (np.replace(/\D/g, "") !== m.phone.replace(/\D/g, "")) {
      phonePatch = { phone: np, phone_verified_at: null, ...(m.tg_chat_id && (m.phone_verified_at || m.tg_verified_at) ? { tg_verified_at: new Date().toISOString() } : {}) };
    }
  }
  const hasLinks = !!body.links && typeof body.links === "object";
  const links = pullLinks(d, d.telegram ?? null, hasLinks ? normalizeLinks(body.links) : {});
  await adminUpdateMaster(id, {
    name: d.name,
    services: d.services,
    about: d.about,
    credentials: d.credentials,
    experience_years: d.experience_years ?? null,
    languages: d.languages,
    price_from: d.price_from ?? null,
    price_unit: d.price_unit,
    price_currency: d.price_currency,
    ...(Array.isArray(body.price_list) ? { price_list: cleanPriceList(body.price_list) } : {}),
    telegram: d.telegram,
    whatsapp: d.whatsapp,
    ...(mainCat !== m.category ? { category: mainCat } : {}),
    ...(subcats ? { subcats } : {}),
    ...(Array.isArray(body.extra_categories) ? { extra_categories: extra } : {}),
    ...(where ? where : {}),
    ...(isCity(body.city) ? { city: body.city } : {}),
    ...(hasLinks || Object.keys(links).length ? { links } : {}),
    lang,
    ...phonePatch,
  });
  // Правки сразу видны на сайте, подтверждать не нужно. Сообщаем тихо и только если поменялся текст анкеты.
  const textChanged = (["name", "services", "about", "credentials"] as const).some((k) => (m[k] ?? "") !== (d[k] ?? ""));
  if (phonePatch.phone) await notifyAdmin(`📱 <b>${escapeHtml(d.name)}</b> сменил(а) номер: ${escapeHtml(m.phone)} → ${escapeHtml(String(phonePatch.phone))}\n${SITE_URL}/admin/masters/${id}${replyHint(m.tg_chat_id, id)}`, { silent: true });
  if (textChanged) await notifyAdmin(`✏️ <b>${escapeHtml(d.name)}</b> изменил(а) текст профиля\n${SITE_URL}/admin/masters/${id}${replyHint(m.tg_chat_id, id)}`, { silent: true });
  return NextResponse.json({ ok: true });
}
