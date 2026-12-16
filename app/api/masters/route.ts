import { parseExtraPlaces } from "@/lib/extra-places";
import { NextResponse } from "next/server";
import { masterApplicationSchema, firstErrors, langFromBody } from "@/lib/validation";
import { adminUpdateMaster, createMaster, uploadPhoto } from "@/lib/db";
import { readJoinToken } from "@/lib/join-token";
import { getJoinStart, joinFailed, joinMark } from "@/lib/join-starts";
import { addMember } from "@/lib/org-db";
import { getPlace } from "@/lib/places-db";
import { setSpecCookies } from "@/lib/spec-auth";
import { botDict } from "@/lib/i18n/bot";
import { botLink, downloadTelegramFile, notifyAdmin, escapeHtml, sendTo, telegramToken, replyHint } from "@/lib/telegram";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request-info";
import { categoryLabel } from "@/lib/categories";
import { formatPhone, normalizePhone } from "@/lib/phone";
import { SITE_URL } from "@/lib/site";
import { getDict, LOCALE_NAMES } from "@/lib/i18n";
import { cityLabel, cityOf } from "@/lib/cities";
import { normalizeLinks } from "@/lib/links";
import { currentAccount, mastersOfAccount } from "@/lib/account-auth";
import { accountChatId, getAccount } from "@/lib/accounts";
import { pullLinks } from "@/lib/extract-links";
import { findMasterByPhone } from "@/lib/db";
import { dailyQuota, isDisposableEmail, looksLikeTest } from "@/lib/spam-guard";

const TG_REQUIRED = {
  ru: "Анкету можно создать только через Telegram — откройте страницу заново и нажмите «Зарегистрироваться через Telegram».",
  en: "Profiles can only be created via Telegram — reload the page and tap “Sign up with Telegram”.",
  ka: "ანკეტის შექმნა მხოლოდ Telegram-ით შეიძლება — გახსენით გვერდი თავიდან და დააჭირეთ «რეგისტრაცია Telegram-ით».",
} as const;
const NEED_EMAIL = {
  ru: "Подтвердите почту — на неё будут приходить заявки.",
  en: "Please confirm your email — requests will be sent there.",
  ka: "დაადასტურეთ ელფოსტა — განაცხადები მასზე მოვა.",
} as const;
const TOO_MANY = {
  ru: "У вас уже 3 анкеты. Откройте кабинет, чтобы изменить их.",
  en: "You already have 3 profiles. Open your dashboard to edit them.",
  ka: "უკვე გაქვთ 3 ანკეტა. გახსენით კაბინეტი მათ შესაცვლელად.",
} as const;
const BAD_EMAIL = {
  ru: "Временная почта не подходит: на неё не дойдут заявки. Войдите через свою обычную почту, Google или Telegram.",
  en: "Temporary email addresses can't be used — requests would never reach you. Sign in with your regular email, Google or Telegram.",
  ka: "დროებითი ელფოსტა არ გამოდგება — განაცხადები ვერ მოვა. შედით ჩვეულებრივი ელფოსტით, Google-ით ან Telegram-ით.",
} as const;
const PHONE_TAKEN = {
  ru: "Анкета с этим номером уже есть. Если это ваша анкета — войдите в кабинет через Telegram-бота NomerOk; если номер указан по ошибке — проверьте его.",
  en: "A profile with this phone number already exists. If it's yours, log in via the NomerOk Telegram bot; otherwise check the number.",
  ka: "ამ ნომრით ანკეტა უკვე არსებობს. თუ თქვენია — შედით NomerOk Telegram-ბოტით; თუ არა — შეამოწმეთ ნომერი.",
} as const;
const DAY_LIMIT = {
  ru: "Слишком много новых анкет с этого устройства за сутки. Попробуйте завтра или напишите нам в Telegram-бот.",
  en: "Too many new profiles from this device today. Please try tomorrow or message our Telegram bot.",
  ka: "დღეს ამ მოწყობილობიდან ძალიან ბევრი ანკეტაა. სცადეთ ხვალ ან მოგვწერეთ Telegram-ბოტში.",
} as const;
const TG_EXPIRED = {
  ru: "Ссылка из бота устарела (действует 24 часа). Откройте бота NomerOk, нажмите «📱 Поделиться номером» ещё раз и получите новую ссылку.",
  en: "The bot link has expired (valid 24 hours). Open the NomerOk bot, tap “📱 Share phone number” again and get a new link.",
  ka: "ბოტის ბმულს ვადა გაუვიდა (24 საათი). გახსენით NomerOk ბოტი, კვლავ დააჭირეთ «📱 ნომრის გაზიარებას» და მიიღეთ ახალი ბმული.",
} as const;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const lang = langFromBody(body);
  const e = getDict(lang).errors;
  if (!body) return NextResponse.json({ ok: false, error: e.badRequest }, { status: 400 });

  // Анкета «через Telegram»: номер берём из подписанного токена бота
  const pre = readJoinToken(body.tg);
  // Или вход через почту/Google/Facebook: заявки и сообщения будут приходить письмом
  const accS = pre ? null : await currentAccount();
  const acc = accS ? await getAccount(accS.id).catch(() => null) : null;
  if (acc && !acc.email) return NextResponse.json({ ok: false, error: NEED_EMAIL[lang] }, { status: 422 });
  if (acc && (await mastersOfAccount(acc).catch(() => [])).filter((x) => x.status !== "rejected").length >= 3)
    return NextResponse.json({ ok: false, error: TOO_MANY[lang] }, { status: 422 });
  // Без Telegram или аккаунта регистрации нет: иначе специалист не получает заявки и не может войти в кабинет
  if (!pre && !acc && telegramToken()) {
    const msg = body.tg ? TG_EXPIRED[lang] : TG_REQUIRED[lang];
    return NextResponse.json({ ok: false, error: msg }, { status: 422 });
  }
  // Номер: из Telegram, но специалист может указать другой рабочий
  const tgPhone = pre?.phone ?? null;
  if (pre) {
    if (!normalizePhone(String(body.phone ?? ""))) body.phone = pre.phone;
    if (!body.telegram && pre.username) body.telegram = pre.username;
  }

  const parsed = masterApplicationSchema(lang).safeParse(body);
  if (!parsed.success) {
    const fields = firstErrors(parsed.error);
    if (pre && rateLimit("joinfail:" + pre.chatId, 3))
      await joinFailed(pre.chatId, pre.phone, Object.entries(fields).map(([k, v]) => `${k} — «${v}»`).join("; ")).catch(() => null);
    return NextResponse.json({ ok: false, fields }, { status: 422 });
  }
  const d = parsed.data;
  if (d.website || (d.startedAt && Date.now() - d.startedAt < 2500)) return NextResponse.json({ ok: true });
  const ip = await clientIp();
  if (!rateLimit("master:" + ip, 3)) return NextResponse.json({ ok: false, error: e.tooMany }, { status: 429 });
  // Явно тестовые анкеты («Test Specialist», «Тестовая услуга») молча не сохраняем и не присылаем админу
  if (looksLikeTest(d.name, d.services)) return NextResponse.json({ ok: true });
  if (acc) {
    // Вход через почту (номер не подтверждён): без одноразовых почт, без чужих номеров, не больше 3 анкет в сутки с одного адреса
    if (isDisposableEmail(acc.email)) return NextResponse.json({ ok: false, error: BAD_EMAIL[lang] }, { status: 422 });
    const same = await findMasterByPhone(d.phone).catch(() => null);
    if (same && same.status !== "rejected" && (same as { account_id?: string | null }).account_id !== acc.id)
      return NextResponse.json({ ok: false, fields: { phone: PHONE_TAKEN[lang] } }, { status: 422 });
    if (!(await dailyQuota("joinip", ip, 3).catch(() => true))) return NextResponse.json({ ok: false, error: DAY_LIMIT[lang] }, { status: 429 });
  }

  // Где работает (необязательно): при «у себя» нужна точка на карте
  const mode = ["at_client", "at_place", "both", "online"].includes(body.work_mode) ? (body.work_mode as "at_client" | "at_place" | "both" | "online") : "at_client";
  const lat = Number(body.place_lat);
  const lng = Number(body.place_lng);
  const hasPoint = body.place_lat != null && Number.isFinite(lat) && Number.isFinite(lng) && lat > 41 && lat < 43.7 && lng > 40 && lng < 46.8;
  const needsPlace = mode === "at_place" || mode === "both";
  if (needsPlace && !hasPoint && pre && rateLimit("joinfail:" + pre.chatId, 3)) await joinFailed(pre.chatId, pre.phone, "не отметил(а) точку на карте").catch(() => null);
  if (needsPlace && !hasPoint) return NextResponse.json({ ok: false, fields: { place: getDict(lang).cabinet.placeRequired } }, { status: 422 });
  const where = {
    work_mode: mode,
    service_area: String(body.service_area ?? "").trim().slice(0, 200),
    work_hours: String(body.work_hours ?? "").trim().slice(0, 120),
    place_address: needsPlace ? String(body.place_address ?? "").trim().slice(0, 200) : "",
    place_lat: needsPlace ? Math.round(lat * 1e6) / 1e6 : null,
    place_lng: needsPlace ? Math.round(lng * 1e6) / 1e6 : null,
    // второй адрес (необязательно) — только если принимает у себя
    extra_places: needsPlace ? parseExtraPlaces(body.extra_places) : [],
  };

  const links = pullLinks(d, d.telegram ?? null, normalizeLinks(body.links));

  try {
    const m = await createMaster({
      name: d.name,
      category: d.category,
      services: d.services,
      about: d.about,
      credentials: d.credentials,
      experience_years: d.experience_years ?? null,
      languages: d.languages,
      price_from: d.price_from ?? null,
      price_unit: d.price_unit,
      price_currency: d.price_currency,
      phone: d.phone,
      telegram: d.telegram,
      whatsapp: d.whatsapp,
      photo_url: null,
      status: "pending",
      consent_at: new Date().toISOString(),
      lang,
    });

    await adminUpdateMaster(m.id, where).catch(() => {});
    await adminUpdateMaster(m.id, { city: cityOf(body.city) }).catch(() => {});
    if (Object.keys(links).length) await adminUpdateMaster(m.id, { links }).catch(() => {});

    if (pre) {
      const now = new Date().toISOString();
      const samePhone = normalizePhone(m.phone) === tgPhone;
      await adminUpdateMaster(m.id, { tg_chat_id: pre.chatId, tg_username: pre.username, ...(samePhone ? { phone_verified_at: now } : { tg_verified_at: now }) });
      if (pre.photoFileId && body.tgPhoto === true) {
        const f = await downloadTelegramFile(pre.photoFileId).catch(() => null);
        if (f) {
          const url = await uploadPhoto(m.id, new Blob([f.data], { type: f.type }), f.type === "image/png" ? "png" : "jpg").catch(() => null);
          if (url) await adminUpdateMaster(m.id, { photo_url: url });
        }
      }
      await sendTo(pre.chatId, botDict(lang).joinSubmitted);
      await joinMark(pre.chatId, "done_at").catch(() => null);
      // Пришёл по приглашению организации — сразу в команду
      const js = await getJoinStart(pre.chatId).catch(() => null);
      if (js?.org_place_id) {
        const p = await getPlace(js.org_place_id).catch(() => null);
        if (p && (await addMember(p.id, m.id, "active", "invite").catch(() => false))) {
          await sendTo(pre.chatId, `🏢 Вы в команде «${escapeHtml(p.name)}» — анкета появится на странице организации после проверки.`).catch(() => null);
          if (p.owner_chat_id) await sendTo(p.owner_chat_id, `✅ <b>${escapeHtml(m.name)}</b> зарегистрировался(ась) по вашему приглашению и добавлен(а) в команду «${escapeHtml(p.name)}». Анкета появится на сайте после проверки.`).catch(() => null);
        }
      }
    }

    if (acc) {
      await adminUpdateMaster(m.id, { tg_chat_id: accountChatId(acc.num), account_id: acc.id, email: acc.email, email_verified_at: new Date().toISOString() } as never);
      await sendTo(accountChatId(acc.num), botDict(lang).joinSubmitted).catch(() => null);
    }

    await notifyAdmin(
      [
        "🧑‍💼 <b>Новая анкета специалиста</b>",
        `<b>${escapeHtml(m.name)}</b> — ${escapeHtml(categoryLabel(m.category, "ru"))}`,
        `<b>Услуги:</b> ${escapeHtml(m.services)}`,
        `<b>Телефон:</b> ${escapeHtml(formatPhone(m.phone))}${m.telegram ? ` · @${escapeHtml(m.telegram)}` : ""}`,
        `<b>Город:</b> ${cityLabel(cityOf(body.city), "ru")}`,
        `<b>Язык сайта:</b> ${LOCALE_NAMES[lang]}`,
        acc ? `📧 Без Telegram: вход и заявки через почту ${escapeHtml(acc.email ?? "")} (${acc.google_sub ? "Google" : acc.facebook_id ? "Facebook" : "код на почту"}). Номер телефона НЕ подтверждён.` : "",
        pre ? (!tgPhone ? "✅ Telegram подключён (вход в одно касание, номер не подтверждён)" : normalizePhone(m.phone) === tgPhone ? "✅ Номер подтверждён через Telegram" : `✅ Telegram подключён (в Telegram другой номер: ${escapeHtml(formatPhone(tgPhone ?? ""))})`) : "",
        `\nПроверить и опубликовать: ${SITE_URL}/admin/masters/${m.id}`,
        replyHint(pre?.chatId, m.id),
      ]
        .filter(Boolean)
        .join("\n"),
    );
    // Сразу «входим» в кабинет новой анкеты — чтобы можно было загрузить фото
    const res = NextResponse.json({ ok: true, verified: !!pre || !!acc, viaEmail: acc?.email ?? null, tgLink: pre ? null : await botLink(`m_${m.tg_link_token}`) });
    setSpecCookies(res, m.id);
    return res;
  } catch (err) {
    console.error(err);
    return NextResponse.json({ ok: false, error: e.unavailable }, { status: 500 });
  }
}
