"use server";

import { cookies } from "next/headers";
import { cityOf } from "@/lib/cities";
import { parseExtraPlaces } from "@/lib/extra-places";
import { geocodeAddress } from "@/lib/geocode";
import { normalizeLinks } from "@/lib/links";
import { readLinkFields } from "@/components/SocialLinks";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ADMIN_COOKIE, adminCookieValue, checkPassword, requireAdmin } from "@/lib/admin-auth";
import {
  adminGetMaster,
  adminDeleteMaster,
  adminDeleteRequest,
  adminGetMasterSlug,
  adminSetMasterStatus,
  adminSetRequestStatus,
  adminUpdateMaster,
  createMaster,
} from "@/lib/db";
import { CATEGORY_IDS, LANGUAGES, PRICE_UNITS } from "@/lib/categories";
import { normalizePhone, normalizeTelegram } from "@/lib/phone";
import { rateLimit } from "@/lib/rate-limit";
import { notifyMasterStatus, setupBot } from "@/lib/bot";
import { webhookSecret } from "@/lib/telegram";
import { headers } from "next/headers";
import { clientIp } from "@/lib/request-info";
import type { MasterStatus, RequestStatus } from "@/lib/types";

export async function login(formData: FormData) {
  if (!rateLimit("login:" + (await clientIp()), 10, 15 * 60 * 1000)) redirect("/admin/login?error=wait");
  const pwd = String(formData.get("password") ?? "");
  if (!checkPassword(pwd)) redirect("/admin/login?error=1");
  (await cookies()).set(ADMIN_COOKIE, adminCookieValue(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  redirect("/admin");
}

export async function logout() {
  (await cookies()).delete(ADMIN_COOKIE);
  redirect("/admin/login");
}

const MASTER_STATUSES: MasterStatus[] = ["pending", "published", "hidden", "rejected"];
const REQUEST_STATUSES: RequestStatus[] = ["new", "in_work", "done", "spam"];

function refreshPublic(slug?: string | null) {
  revalidatePath("/");
  revalidatePath("/sitemap.xml");
  if (slug) revalidatePath(`/master/${slug}`);
}

export async function setMasterStatus(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const status = String(formData.get("status")) as MasterStatus;
  if (!MASTER_STATUSES.includes(status)) return;
  const before = await adminGetMaster(id);
  // Без подключённого Telegram не публикуем (номер не подтверждён, заявки не дойдут) — только если админ явно нажал «всё равно»
  if (status === "published" && before && !before.tg_chat_id && formData.get("force") !== "1") {
    const back = String(formData.get("back") || "");
    redirect(`${back.startsWith("/admin") ? back : "/admin?tab=pending"}${back.includes("?") ? "&" : "?"}notg=1`);
  }
  await adminSetMasterStatus(id, status);
  // Сообщаем специалисту в Telegram об изменении статуса
  if (before && before.status !== status) await notifyMasterStatus({ ...before, status }, status).catch((e) => console.error("[notify]", e));
  refreshPublic(await adminGetMasterSlug(id));
  revalidatePath("/admin");
  const back = String(formData.get("back") || "");
  if (back.startsWith("/admin")) redirect(back);
}

export async function deleteMaster(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const slug = await adminGetMasterSlug(id);
  await adminDeleteMaster(id);
  refreshPublic(slug);
  const back = String(formData.get("back") || "");
  redirect(back.startsWith("/admin") ? back : "/admin?tab=masters");
}

export async function setRequestStatus(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const status = String(formData.get("status")) as RequestStatus;
  if (!REQUEST_STATUSES.includes(status)) return;
  await adminSetRequestStatus(id, status);
  // Пометили как спам — номер отправителя в чёрный список: его заявки и сообщения больше никому не уйдут
  if (status === "spam") {
    const { getRequest } = await import("@/lib/db");
    const { blockPhone } = await import("@/lib/spam");
    const r = await getRequest(id).catch(() => null);
    if (r) await blockPhone(r.phone);
  }
  revalidatePath("/admin");
}

/** Подтвердить номер вручную (если бот не смог: номер в Telegram другой). Сначала позвоните специалисту. */
export async function verifyPhoneManually(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const on = String(formData.get("on")) === "1";
  await adminUpdateMaster(id, { phone_verified_at: on ? new Date().toISOString() : null });
  refreshPublic(await adminGetMasterSlug(id));
  redirect(`/admin/masters/${id}?saved=1`);
}

/** Ссылка для входа в кабинет специалиста (24 ч) — чтобы отправить вручную, если он не может войти. */
export async function adminLoginLink(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const { adminGetMaster: get, createLoginToken } = await import("@/lib/db");
  const m = await get(id);
  if (!m) redirect("/admin?tab=masters");
  const token = await createLoginToken(m.id);
  redirect(`/admin/masters/${id}?login=${token}`);
}

/** Написать специалисту от имени бота (ответ придёт вам как «Сообщение боту»). */
export async function messageMaster(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const text = String(formData.get("text") ?? "").trim().slice(0, 3500);
  const m = await adminGetMaster(id);
  if (!m || !text) redirect(`/admin/masters/${id}`);
  if (!m.tg_chat_id) redirect(`/admin/masters/${id}?error=${encodeURIComponent("У специалиста не подключён Telegram-бот — напишите ему по номеру или в Telegram")}`);
  const { sendAdminMessage } = await import("@/lib/admin-message");
  const ok = await sendAdminMessage(m.tg_chat_id, text, m.id);
  redirect(`/admin/masters/${id}?${ok ? "sent=1" : `error=${encodeURIComponent("Не удалось отправить: возможно, специалист остановил бота")}`}`);
}

/** Написать клиенту (автору заявки) через бота — если он подключил Telegram. */
export async function messageClient(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const text = String(formData.get("text") ?? "").trim().slice(0, 3500);
  const { adminListRequests } = await import("@/lib/db");
  const r = (await adminListRequests()).find((x) => x.id === id);
  if (!r || !text) redirect("/admin?tab=requests");
  if (!r.client_tg_chat_id) redirect(`/admin?tab=requests&msg=${encodeURIComponent("❌ Клиент не подключил Telegram-бот")}`);
  const { sendAdminMessage } = await import("@/lib/admin-message");
  const ok = await sendAdminMessage(r.client_tg_chat_id, text, null);
  redirect(`/admin?tab=requests&msg=${encodeURIComponent(ok ? `✓ Сообщение отправлено: ${r.name || "клиенту"}` : "❌ Не удалось отправить: возможно, человек остановил бота")}`);
}

export async function askMasterFixPhone(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const m = await adminGetMaster(id);
  if (!m) redirect("/admin");
  const { askFixPhone } = await import("@/lib/bot");
  const ok = await askFixPhone(m);
  redirect(`/admin/masters/${id}?${ok ? "sent=1" : `error=${encodeURIComponent("Не удалось отправить: бот у специалиста не подключён")}`}`);
}

export async function sendBroadcast(formData: FormData) {
  await requireAdmin();
  const text = String(formData.get("text") ?? "").trim().slice(0, 3800);
  if (!text) redirect("/admin/broadcast");
  const { escapeHtml } = await import("@/lib/telegram");
  const { broadcastToMasters } = await import("@/lib/bot");
  // **жирный** → <b>жирный</b>
  const html = escapeHtml(text).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  if (formData.get("test") === "1") {
    const { sendTo, telegramChatId } = await import("@/lib/telegram");
    const admin = telegramChatId();
    const ok = admin ? await sendTo(admin, html).catch(() => null) : null;
    redirect(`/admin/broadcast?stest=${ok ? 1 : 0}`);
  }
  const r = await broadcastToMasters(html, { onlyPublished: formData.get("all") !== "on", cabinet: formData.get("cabinet") === "on", subscribe: formData.get("subscribe") === "on", invite: formData.get("invite") === "on" });
  redirect(`/admin/broadcast?sent=${r.sent}&failed=${r.failed}`);
}

/** Разослать заявку специалистам вручную (если её задержала проверка на рекламу). */
/** Метка в заметке заявки: неподписанным уже предлагали — чтобы не слать дважды. */
const OFFERED = " [разослано всем]";

export async function distributeNow(formData: FormData) {
  await requireAdmin();
  const { getRequest } = await import("@/lib/db");
  const { distributeRequest } = await import("@/lib/bot");
  const r = await getRequest(String(formData.get("id")));
  if (!r) redirect("/admin?tab=requests");
  // Одна кнопка: подписанным — как обычно, неподписанным (с Telegram) — один раз с предложением подписаться
  const { offerToUnsubscribed } = await import("@/lib/bot");
  const sent = await distributeRequest(r).catch(() => 0);
  const offered = await offerToUnsubscribed(r).catch(() => 0);
  const { updateRequest } = await import("@/lib/db");
  await updateRequest(r.id, { admin_note: `${(r.admin_note ?? "").replace(OFFERED, "")}${OFFERED}`.trim() }).catch(() => {});
  revalidatePath("/admin");
  if (sent || offered) redirect(`/admin?tab=requests&msg=${encodeURIComponent(`✓ Заявка отправлена: ${sent} подписанным${offered ? ` + ${offered} неподписанным (разово)` : ""}`)}`);
  // Никому не ушло — объясняем почему
  const { adminListMasters } = await import("@/lib/db");
  const { servesCategory, isAwayNow } = await import("@/lib/availability");
  const inCat = (await adminListMasters()).filter((m) => m.status === "published" && servesCategory(m, r.category) && (m.city ?? "batumi") === (r.city ?? "batumi"));
  const noTg = inCat.filter((m) => !m.tg_chat_id).length;
  const notSub = inCat.filter((m) => m.tg_chat_id && !m.notify_requests).length;
  const away = inCat.filter((m) => isAwayNow(m) || m.archived_at).length;
  const why = inCat.length === 0
    ? "в этом разделе (и городе) пока нет опубликованных специалистов"
    : [notSub && `${notSub} не подписаны на заявки`, noTg && `${noTg} без Telegram`, away && `${away} на паузе или в архиве`].filter(Boolean).join(", ") || "никто не подходит";
  redirect(`/admin?tab=requests&msg=${encodeURIComponent(`⚠️ Заявка никому не ушла: ${why}.`)}`);
}

/** Отправить заявку выбранным специалистам (любого раздела) через бота. */
export async function sendToChosen(formData: FormData) {
  await requireAdmin();
  const { getRequest, adminListMasters, updateRequest } = await import("@/lib/db");
  const { sendRequestToChosen } = await import("@/lib/bot");
  const r = await getRequest(String(formData.get("id")));
  if (!r) redirect("/admin?tab=requests");
  const ids = new Set(formData.getAll("mid").map(String));
  if (!ids.size) redirect(`/admin?tab=requests&msg=${encodeURIComponent("⚠️ Отметьте хотя бы одного специалиста")}`);
  const ms = (await adminListMasters()).filter((m) => ids.has(m.id));
  const done = await sendRequestToChosen(r, ms).catch(() => [] as string[]);
  if (done.length) await updateRequest(r.id, { admin_note: `${r.admin_note ?? ""} [вручную: ${done.join(", ")}]`.trim() }).catch(() => {});
  revalidatePath("/admin");
  redirect(`/admin?tab=requests&msg=${encodeURIComponent(done.length ? `✓ Заявка отправлена: ${done.join(", ")}. Они получат её в Telegram с кнопкой «Беру».` : "⚠️ Не удалось отправить: возможно, специалисты остановили бота")}`);
}

/** Всем, кто подключил бота, но не подтвердил номер, — напоминание с кнопкой «Поделиться номером». */
export async function remindVerifyAll() {
  await requireAdmin();
  const { adminListMasters } = await import("@/lib/db");
  const { remindVerify } = await import("@/lib/bot");
  const list = (await adminListMasters()).filter((m) => m.tg_chat_id && !m.phone_verified_at && !m.tg_verified_at && m.status !== "rejected" && !m.archived_at);
  let ok = 0;
  for (const m of list) if (await remindVerify(m).catch(() => false)) ok++;
  redirect(`/admin?tab=masters&msg=${encodeURIComponent(`✓ Напоминание отправлено через бота: ${ok} из ${list.length}`)}`);
}

/** Предложить заявку специалистам раздела, которые не подписаны на рассылку (один раз). */
export async function offerUnsubscribed(formData: FormData) {
  await requireAdmin();
  const { getRequest } = await import("@/lib/db");
  const { offerToUnsubscribed } = await import("@/lib/bot");
  const r = await getRequest(String(formData.get("id")));
  if (!r) redirect("/admin?tab=requests");
  const sent = await offerToUnsubscribed(r).catch(() => 0);
  const { updateRequest } = await import("@/lib/db");
  await updateRequest(r.id, { admin_note: `${(r.admin_note ?? "").replace(OFFERED, "")}${OFFERED}`.trim() }).catch(() => {});
  revalidatePath("/admin");
  redirect(`/admin?tab=requests&msg=${encodeURIComponent(sent ? `✓ Предложено специалистам: ${sent}` : "⚠️ Некому предложить: в разделе нет специалистов с подключённым Telegram")}`);
}

/** Сменить раздел заявки (клиент выбрал «Другое» или ошибся) и разослать специалистам нового раздела. */
export async function changeRequestCategory(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const category = String(formData.get("category"));
  if (!(CATEGORY_IDS as readonly string[]).includes(category)) return;
  const { getRequest, updateRequest } = await import("@/lib/db");
  const { distributeRequest } = await import("@/lib/bot");
  await updateRequest(id, { category });
  const r = await getRequest(id);
  if (r && formData.get("send") === "on" && r.status !== "done") {
    // Новый раздел — новые люди: подписанным как обычно + неподписанным разово
    const { offerToUnsubscribed } = await import("@/lib/bot");
    const sent = await distributeRequest(r).catch(() => 0);
    const offered = await offerToUnsubscribed(r).catch(() => 0);
    await updateRequest(id, { admin_note: `${(r.admin_note ?? "").replace(OFFERED, "")}${OFFERED}`.trim() }).catch(() => {});
    revalidatePath("/admin");
    redirect(`/admin?tab=requests&msg=${encodeURIComponent(sent || offered ? `✓ Раздел изменён, заявка отправлена: ${sent} подписанным${offered ? ` + ${offered} неподписанным (разово)` : ""}` : "⚠️ Раздел изменён, но в нём некому отправить заявку")}`);
  }
  revalidatePath("/admin");
}

export async function deleteRequest(formData: FormData) {
  await requireAdmin();
  await adminDeleteRequest(String(formData.get("id")));
  revalidatePath("/admin");
}

function parseMasterForm(formData: FormData) {
  const s = (k: string) => String(formData.get(k) ?? "").trim();
  const n = (k: string) => {
    const v = s(k);
    if (!v) return null;
    const x = Number(v);
    return Number.isFinite(x) && x >= 0 ? Math.round(x) : null;
  };
  const phone = normalizePhone(s("phone"));
  const category = s("category");
  const unit = s("price_unit");
  const errors: string[] = [];
  if (s("name").length < 2) errors.push("имя");
  if (!phone) errors.push("телефон");
  if (!(CATEGORY_IDS as readonly string[]).includes(category)) errors.push("направление");
  const tgRaw = s("telegram");
  const telegram = normalizeTelegram(tgRaw);
  if (tgRaw && !telegram) errors.push("ник Telegram");
  const photo = s("photo_url");
  if (photo && !/^https:\/\//.test(photo)) errors.push("ссылка на фото (должна начинаться с https://)");

  return {
    errors,
    data: {
      name: s("name"),
      category,
      services: s("services"),
      about: s("about"),
      credentials: s("credentials"),
      experience_years: n("experience_years"),
      price_from: n("price_from"),
      price_unit: (PRICE_UNITS as readonly string[]).includes(unit) ? unit : "час",
      price_currency: s("price_currency") === "USD" ? "USD" : "GEL",
      languages: formData.getAll("languages").map(String).filter((l) => (LANGUAGES as readonly string[]).includes(l)),
      phone: phone ?? "",
      telegram,
      whatsapp: formData.get("whatsapp") === "on",
      photo_url: photo || null,
      admin_note: s("admin_note"),
    },
    city: cityOf(formData.get("city")),
    links: normalizeLinks(readLinkFields(formData)),
  };
}

/** Админка: «Где работает» — режим, районы, часы, основной и второй адрес. Без точки на карте пробуем найти адрес сами. */
async function parseWhere(formData: FormData, city: string): Promise<Record<string, unknown> | null> {
  if (formData.get("where_set") !== "1") return null;
  const s = (k: string) => String(formData.get(k) ?? "").trim();
  const mode = ["at_client", "at_place", "both", "online"].includes(s("work_mode")) ? s("work_mode") : "at_client";
  const needsPlace = mode === "at_place" || mode === "both";
  const point = async (address: string, latS: string, lngS: string) => {
    const lat = Number(latS);
    const lng = Number(lngS);
    if (latS && lngS && Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
    return address ? await geocodeAddress(address, city).catch(() => null) : null;
  };
  const main = needsPlace ? await point(s("place_address"), s("place_lat"), s("place_lng")) : null;
  let extra: unknown = [];
  try {
    extra = JSON.parse(s("extra_places") || "[]");
  } catch {
    extra = [];
  }
  return {
    work_mode: mode,
    service_area: s("service_area").slice(0, 200),
    work_hours: s("work_hours").slice(0, 120),
    place_address: needsPlace ? s("place_address").slice(0, 200) : "",
    place_lat: main ? Math.round(main.lat * 1e6) / 1e6 : null,
    place_lng: main ? Math.round(main.lng * 1e6) / 1e6 : null,
    extra_places: needsPlace ? parseExtraPlaces(extra) : [],
  };
}

export async function saveMaster(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const { errors, data, city, links } = parseMasterForm(formData);
  const where = await parseWhere(formData, city);
  const base = id ? `/admin/masters/${id}` : "/admin/masters/new";
  if (errors.length) redirect(`${base}?error=${encodeURIComponent("Проверьте: " + errors.join(", "))}`);

  if (id) {
    await adminUpdateMaster(id, { ...data, city, links, ...(where ?? {}) });
    refreshPublic(await adminGetMasterSlug(id));
    redirect(`${base}?saved=1`);
  } else {
    const status = String(formData.get("status")) === "published" ? "published" : "pending";
    const m = await createMaster({ ...data, status, consent_at: formData.get("consent") === "on" ? new Date().toISOString() : null });
    await adminUpdateMaster(m.id, { city, links, ...(where ?? {}) }).catch(() => {});
    refreshPublic(m.slug);
    redirect(`/admin/masters/${m.id}?saved=1`);
  }
}

/** Подключает Telegram-бота к сайту (вебхук + команды). */
export async function connectBot() {
  await requireAdmin();
  const secret = webhookSecret();
  if (!secret) redirect("/admin?tab=bot&bot=notoken");
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "";
  const proto = h.get("x-forwarded-proto") || "https";
  const res = await setupBot(`${proto}://${host}`, secret);
  redirect(`/admin?tab=bot&bot=${res.ok ? "ok" : "fail"}`);
}

export async function addDemo() {
  await requireAdmin();
  const { adminAddDemoMasters } = await import("@/lib/db");
  const n = await adminAddDemoMasters();
  refreshPublic(null);
  redirect(`/admin?tab=masters&demo=added${n}`);
}

export async function removeDemo() {
  await requireAdmin();
  const { adminRemoveDemoMasters } = await import("@/lib/db");
  const n = await adminRemoveDemoMasters();
  refreshPublic(null);
  redirect(`/admin?tab=masters&demo=removed${n}`);
}

/* ---------- отзывы и жалобы ---------- */

export async function setReviewStatus(formData: FormData) {
  await requireAdmin();
  const { adminSetReviewStatus, getReview } = await import("@/lib/reviews-db");
  const { notifyReviewPublished } = await import("@/lib/bot");
  const id = String(formData.get("id"));
  const status = String(formData.get("status"));
  if (status !== "published" && status !== "rejected" && status !== "pending") return;
  const before = await getReview(id);
  await adminSetReviewStatus(id, status);
  if (before && before.status !== "published" && status === "published") {
    await notifyReviewPublished({ ...before, status }).catch((e) => console.error("[review notify]", e));
  }
  refreshPublic(before ? await adminGetMasterSlug(before.master_id) : null);
  redirect("/admin?tab=reviews");
}

export async function deleteReview(formData: FormData) {
  await requireAdmin();
  const { adminDeleteReview, getReview } = await import("@/lib/reviews-db");
  const id = String(formData.get("id"));
  const before = await getReview(id);
  await adminDeleteReview(id);
  refreshPublic(before ? await adminGetMasterSlug(before.master_id) : null);
  redirect("/admin?tab=reviews");
}

export async function setComplaintStatus(formData: FormData) {
  await requireAdmin();
  const { adminSetComplaintStatus } = await import("@/lib/reviews-db");
  const status = String(formData.get("status"));
  if (!["new", "in_review", "resolved", "rejected"].includes(status)) return;
  await adminSetComplaintStatus(String(formData.get("id")), status as "new" | "in_review" | "resolved" | "rejected");
  redirect("/admin?tab=complaints");
}

export async function runFollowupsNow() {
  await requireAdmin();
  const { runFollowups } = await import("@/lib/bot");
  const r = await runFollowups().catch(() => null);
  redirect(
    `/admin?tab=bot&fu=${r ? [r.noResponse, r.asked, r.reviewInvites, r.pausesEnded, r.directMissed, r.inactiveWarned, r.archived].join("-") : "fail"}`,
  );
}

export async function adminUnarchive(formData: FormData) {
  await requireAdmin();
  const { unarchiveMaster } = await import("@/lib/bot");
  const m = await adminGetMaster(String(formData.get("id")));
  if (m) {
    await unarchiveMaster(m);
    refreshPublic(m.slug);
  }
  redirect("/admin?tab=masters");
}

/* ---------- документы специалистов ---------- */

export async function setDocumentStatus(formData: FormData) {
  await requireAdmin();
  const masterId = String(formData.get("masterId"));
  const docId = String(formData.get("docId"));
  const status = String(formData.get("status"));
  const back = String(formData.get("back") || "/admin?tab=docs");
  if (!["verified", "rejected", "pending"].includes(status)) return;
  const m = await adminGetMaster(masterId);
  if (!m) return;
  const doc = (m.documents ?? []).find((d) => d.id === docId);
  if (!doc) return;
  const docs = (m.documents ?? []).map((d) => (d.id === docId ? { ...d, status: status as "verified" | "rejected" | "pending" } : d));
  await adminUpdateMaster(m.id, { documents: docs });
  if (m.tg_chat_id && doc.status !== status && status === "rejected") {
    const { sendTo } = await import("@/lib/telegram");
    const { botDict } = await import("@/lib/i18n/bot");
    const b = botDict(m.lang);
    await sendTo(m.tg_chat_id, b.docRejected(doc.title)).catch(() => null);
  }
  refreshPublic(m.slug);
  redirect(back);
}

/** Переносит ссылки из текстов анкет в «Соцсети и сайт» (у одного специалиста или у всех). */
export async function applyLinks(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "") || undefined;
  const { applyLinkMoves } = await import("@/lib/link-migration");
  const n = await applyLinkMoves(id);
  revalidatePath("/", "layout");
  redirect(`/admin/links?done=${n}`);
}

/** Перенести специалиста в другой раздел (или сразу нескольких: ids через запятую + cats через запятую). */
export async function moveMasterCategory(formData: FormData) {
  await requireAdmin();
  const ids = String(formData.get("ids") ?? "").split(",").filter(Boolean);
  const cats = String(formData.get("cats") ?? "").split(",");
  const one = String(formData.get("category") ?? "");
  let n = 0;
  for (let i = 0; i < ids.length; i++) {
    const cat = one || cats[i];
    if (!(CATEGORY_IDS as readonly string[]).includes(cat) || cat === "other") continue;
    await adminUpdateMaster(ids[i], { category: cat }).catch(() => {});
    n++;
  }
  revalidatePath("/", "layout");
  redirect(`/admin?tab=masters&moved=${n}`);
}

/** Рассылка карточек для сторис — порциями по 20, чтобы не упереться в лимит времени сервера. */
export async function sendCardBroadcast(formData: FormData) {
  await requireAdmin();
  const text = String(formData.get("text") ?? "").trim().slice(0, 900);
  const from = Math.max(0, Number(formData.get("from") ?? 0) || 0);
  if (!text) redirect("/admin/broadcast");
  const { escapeHtml } = await import("@/lib/telegram");
  const { broadcastCards } = await import("@/lib/bot");
  const html = escapeHtml(text).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  const r = await broadcastCards(html, from);
  const q = new URLSearchParams({ cs: String(r.sent), cf: String(r.failed), ct: String(r.total), cfrom: String(from) });
  if (r.next != null) q.set("cnext", String(r.next));
  redirect(`/admin/broadcast?${q}#cards`);
}


/** Применить сразу то, что задачи положили в репозиторий (нотариусы, координаты, врачи, афиша, места) — не ждать 11:00. */
export async function runImportsNow() {
  await requireAdmin();
  const { applyRegistryImport } = await import("@/lib/registry-import");
  const { geocodeImported } = await import("@/lib/geocode");
  const { applyStaffImport } = await import("@/lib/staff-import");
  const { applyEventsImport } = await import("@/lib/events-db");
  const r = await applyRegistryImport().catch(() => null);
  const s = await applyStaffImport().catch(() => null);
  const e = await applyEventsImport().catch(() => null);
  const { applyCommittedEnrichment } = await import("@/lib/places-enrich-auto");
  const pl = await applyCommittedEnrichment().catch(() => null);
  const ph = await import("@/lib/place-photos").then((m) => m.rehostPlacePhotos(100_000)).catch(() => null);
  const g = await geocodeImported(25).catch(() => null);
  revalidatePath("/", "layout");
  const msg = `Импорт: анкет +${r?.created ?? 0}, фото +${r?.photos ?? 0}, координат из файла +${r?.coords ?? 0}, найдено на карте +${g?.done ?? 0}; врачи +${(s as { created?: number } | null)?.created ?? 0}; афиша +${e?.added ?? 0}, фото событий +${e?.images ?? 0}; карточки мест +${pl?.updated ?? 0}, фото мест сохранено +${ph?.saved ?? 0}`;
  redirect(`/admin?msg=${encodeURIComponent(msg)}`);
}

/** Админка: одобрить заявку — уйдёт специалистам (или сразу после подтверждения клиентом). */
export async function approveRequestAction(formData: FormData) {
  await requireAdmin();
  const { getRequest } = await import("@/lib/db");
  const { approveRequest } = await import("@/lib/request-dispatch");
  const r = await getRequest(String(formData.get("id"))).catch(() => null);
  if (r && !r.approved_at) await approveRequest(r);
  revalidatePath("/admin");
}

/** Новости клиентам в Telegram (порциями по 150) + по желанию пост в канале. «Сначала себе» — только админу. */
export async function sendClientNews(formData: FormData) {
  await requireAdmin();
  const text = String(formData.get("text") ?? "").trim().slice(0, 3800);
  const from = Math.max(0, Number(formData.get("from") ?? 0) || 0);
  if (!text) redirect("/admin/broadcast#news");
  const { escapeHtml, sendTo, telegramChatId } = await import("@/lib/telegram");
  const html = escapeHtml(text).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  if (formData.get("test") === "1") {
    const admin = telegramChatId();
    const ok = admin ? await sendTo(admin, html, [[{ text: "🔕 Не присылать новости", callback_data: "nws:0" }]]).catch(() => null) : null;
    redirect(`/admin/broadcast?ntest=${ok ? 1 : 0}#news`);
  }
  let ch = "";
  if (from === 0 && formData.get("channel") === "on") {
    const { postToChannel } = await import("@/lib/channel-post");
    const { SITE_URL, TG_CHANNEL } = await import("@/lib/site");
    // в канале без «Здравствуйте» и без ссылки на сам канал
    const post = html
      .replace(/^Здравствуйте[^\n]*\n+/, "")
      .split("\n")
      .filter((l) => !TG_CHANNEL || !l.includes(`t.me/${TG_CHANNEL}`))
      .join("\n")
      .replace(/\n{3,}/g, "\n\n");
    ch = (await postToChannel(post, [[{ text: "🔎 Открыть NomerOk", url: `${SITE_URL}/ru` }]])) ? "1" : "0";
  }
  const { broadcastClientNews } = await import("@/lib/client-news");
  const r = await broadcastClientNews(html, from);
  const q = new URLSearchParams({ ns: String(r.sent), nf: String(r.failed), nt: String(r.total), nfrom: String(from) });
  if (r.next != null) q.set("nnext", String(r.next));
  if (ch) q.set("nch", ch);
  redirect(`/admin/broadcast?${q}#news`);
}

/** Объединить дубли анкет одного специалиста: вторая → в основную, вторая уходит в архив. */
export async function mergeMastersAction(formData: FormData) {
  await requireAdmin();
  const keep = String(formData.get("keep") ?? "");
  const dup = String(formData.get("dup") ?? "");
  const { mergeMasters } = await import("@/lib/merge-masters");
  const r = await mergeMasters(keep, dup);
  revalidatePath("/", "layout");
  if (!r.ok) redirect(`/admin/masters/${keep}?error=${encodeURIComponent(r.error ?? "не получилось")}`);
  const what = Object.entries(r.moved).filter(([, n]) => n > 0).map(([k, n]) => `${k}: ${n}`).join(", ") || "переносить было нечего";
  redirect(`/admin/masters/${keep}?merged=${encodeURIComponent(what)}`);
}

/** «💬 Сообщения»: написать человеку из переписки (специалисту или клиенту, который писал боту). */
export async function sendChatMessage(fd: FormData) {
  await requireAdmin();
  const chat = Number(fd.get("chat"));
  const mid = String(fd.get("m") ?? "") || null;
  const text = String(fd.get("text") ?? "").trim().slice(0, 3500);
  const back = `/admin/messages?${mid ? `m=${mid}` : `chat=${chat}`}`;
  if (!Number.isFinite(chat) || !chat || !text) redirect(back);
  const { sendAdminMessage } = await import("@/lib/admin-message");
  const ok = await sendAdminMessage(chat, text, mid);
  redirect(`${back}&${ok ? "sent=1" : `error=${encodeURIComponent("Не удалось отправить: возможно, человек остановил бота")}`}#end`);
}
