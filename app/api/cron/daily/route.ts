import { NextResponse } from "next/server";
import { runFollowups } from "@/lib/bot";
import { listPublishedMasters } from "@/lib/db";
import { translateStale } from "@/lib/translate-db";
import { funnelSummary, pruneEvents, summaryText } from "@/lib/funnel";
import { notifyAdmin } from "@/lib/telegram";
import { applyCommittedEnrichment } from "@/lib/places-enrich-auto";
import { applyStaffImport } from "@/lib/staff-import";
import { applyEventsImport } from "@/lib/events-db";
import { purgeDeletedMasters } from "@/lib/master-delete";
import { applyRegistryImport } from "@/lib/registry-import";
import { geocodeImported } from "@/lib/geocode";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Раз в день (настройка в vercel.json): напоминания клиентам —
 * «никто не взял заявку», «удалось договориться?», «оставьте отзыв».
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  const ua = req.headers.get("user-agent") ?? "";
  const ok = secret ? auth === `Bearer ${secret}` : ua.startsWith("vercel-cron/");
  if (!ok) return NextResponse.json({ ok: false }, { status: 401 });
  try {
    const followups = await runFollowups();
    // автоперевод анкет, которые ещё не переведены или изменились
    const translations = await translateStale(await listPublishedMasters().catch(() => []), 60).catch((e) => ({ error: String(e) }));
    // воронки: чистим старое; по понедельникам — сводка владельцу в Telegram
    await pruneEvents().catch(() => null);
    // карточки мест, которые наполнила задача по расписанию
    const placesEnriched = await applyCommittedEnrichment().catch((e) => ({ error: String(e) }));
    // анкеты врачей по сайтам клиник (после описаний мест — чтобы у клиники уже были телефон и адрес)
    const staffImported = await applyStaffImport().catch((e) => ({ error: String(e) }));
    // афиша: новые события из пачек задачи по расписанию
    const eventsImported = await applyEventsImport().catch((e) => ({ error: String(e) }));
    // анкеты по открытым реестрам (нотариусы)
    const registry = await applyRegistryImport().catch((e) => ({ error: String(e) }));
    // координаты для анкет из реестров (карта)
    const geocoded = await geocodeImported(40).catch((e) => ({ error: String(e) }));
    // анкеты, удалённые специалистами больше 30 дней назад, — насовсем
    const purged = await purgeDeletedMasters().catch((e) => ({ error: String(e) }));
    // новостройки: цена за м² за сегодня (график) и уведомления подписчикам о новых квартирах
    const realtyDaily = await import("@/lib/realty-daily").then(async (m) => ({ prices: await m.recordProjectPrices().catch(() => -1), alerts: await m.sendRealtyAlerts().catch(() => -1) })).catch((e) => ({ error: String(e) }));
    // доска объявлений: просроченные — в архив, за 3 дня до конца — напоминание
    const board = await import("@/lib/board-notify").then((m) => m.boardDaily()).catch((e) => ({ error: String(e) }));
    // фото мест из пачек — скачиваем к себе (не дольше минуты, остальное — завтра)
    const placePhotos = await import("@/lib/place-photos").then((m) => m.rehostPlacePhotos(60_000)).catch((e) => ({ error: String(e) }));
    // сезонные напоминания клиентам (кондиционер, котёл, окна…) — по подписке в боте
    const reminders = await import("@/lib/reminders").then((m) => m.runReminders()).catch((e) => ({ error: String(e) }));
    // видео к заявкам старше 2 месяцев — удаляем из хранилища
    const oldVideos = await import("@/lib/request-media-clean").then((m) => m.cleanOldRequestVideos()).catch((e) => ({ error: String(e) }));
    // канал NomerOk в Telegram: рубрики по расписанию
    const channel = await import("@/lib/channel-post").then((m) => m.runChannelPosts()).catch((e) => ({ error: String(e) }));
    // кнопка меню бота (кабинет внутри Telegram) — ставим каждый день, на случай если сбросилась
    await import("@/lib/bot").then((m) => m.ensureMenuButton(process.env.NEXT_PUBLIC_SITE_URL || "https://nomerok.ge")).catch(() => null);
    let funnel = false;
    if (new Date().toLocaleDateString("en-US", { weekday: "short", timeZone: "Asia/Tbilisi" }) === "Mon") {
      const s = await funnelSummary(7).catch(() => null);
      if (s && s.total > 0) funnel = await notifyAdmin(summaryText(s)).catch(() => false);
    }
    return NextResponse.json({ ok: true, ...followups, translations, funnel, placesEnriched, staffImported, eventsImported, purged, registry, geocoded, placePhotos, realtyDaily, board, reminders, channel, oldVideos });
  } catch (e) {
    console.error("[cron]", e);
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
