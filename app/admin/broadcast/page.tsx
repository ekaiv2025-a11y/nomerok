import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin-auth";
import { adminListMasters } from "@/lib/db";
import { sendBroadcast, sendCardBroadcast, sendClientNews } from "../actions";
import { clientAudience } from "@/lib/client-news";
import { TG_CHANNEL } from "@/lib/site";
import { ConfirmButton } from "@/components/ConfirmButton";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const CLIENT_NEWS = `Здравствуйте! Это NomerOk 👋

Что у нас нового:

🔔 **Напоминания по дому.** Бот напомнит в нужный месяц: почистить кондиционер, проверить котёл, помыть окна. Выбрать напоминания: nomerok.ge/ru/napominaniya

📲 **Контакты в Telegram.** На странице специалиста есть кнопка «Сохранить контакты в Telegram» — карточка придёт сюда, в чат с ботом.

🔎 **Поиск в любом чате.** Напишите в сообщении @NomerokGeBot и что нужно, например «@NomerokGeBot сантехник Батуми», — и отправьте контакт соседу или другу.

🏠 **Бот для домового чата.** Добавьте бота в чат своего дома — когда соседи ищут мастера, он подскажет специалистов. Как подключить: nomerok.ge/ru/bot-v-chat

💰 **Справочник цен** на услуги в Батуми и Тбилиси: nomerok.ge/ru/ceny

📢 Наш канал — цены, новые специалисты и сезонные советы: t.me/nomerok_ge

Дмитрий, NomerOk.ge`;

const CARD_TEXT = `Здравствуйте! Это NomerOk 👋

Сделали для вас карточку для сторис — она на картинке. Выложите её в Instagram и добавьте стикер «Ссылка» с адресом вашего профиля:
{ссылка}

Клиенты откроют ваши контакты и отзывы в одно касание. Ту же ссылку можно поставить в шапку профиля Instagram.

Другие варианты (светлая, с фото, с QR-кодом) — в личном кабинете, вкладка «🚀 Продвижение».

Дмитрий, NomerOk.ge`;

const DEFAULT = `Здравствуйте! Это NomerOk 👋

Что нового для специалистов:

✍️ **Статьи от специалистов.** Напишите полезную статью в личном кабинете (вкладка «Статьи»). После проверки она выйдет в журнале NomerOk с вашим именем и ссылкой на анкету.

⚡ **Значок «Отвечает быстро».** Появляется у тех, кто обычно откликается на заявки в течение часа.

🌙 **Работаете круглосуточно?** Напишите в часах работы «24/7» — клиенты увидят отметку, а срочные заявки будут приходить вам в числе первых.

📱 **Кабинет прямо в Telegram.** Кнопка «Открыть» внизу чата с ботом — вход без пароля. Оттуда же можно выложить свою карточку в сторис Telegram (вкладка «Продвижение»).

📢 Наш канал: t.me/nomerok_ge — там рассказываем о новых специалистах.

Дмитрий, NomerOk.ge`

export default async function BroadcastPage({ searchParams }: { searchParams: Promise<{ sent?: string; failed?: string; cs?: string; cf?: string; ct?: string; cfrom?: string; cnext?: string; ntest?: string; ns?: string; nf?: string; nt?: string; nfrom?: string; nnext?: string; nch?: string }> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const sp = await searchParams;
  const all = await adminListMasters();
  const withBot = all.filter((m) => m.tg_chat_id && !m.archived_at && !m.slug.startsWith("demo-"));
  const published = withBot.filter((m) => m.status === "published").length;
  const clients = (await clientAudience().catch(() => [] as number[])).length;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href="/admin" className="text-[14px] text-muted hover:text-ink">
        ← Назад
      </Link>
      <h1 className="text-[22px] font-bold">Рассылки</h1>
      <p className="text-[14px] text-muted">
        Специалистам (внизу страницы): сообщение придёт от бота всем, у кого подключён Telegram: опубликованным — {published}, всего с ботом — {withBot.length}. Ответы придут вам как «Сообщение боту».
      </p>
      {sp.sent && (
        <p className="rounded-xl bg-brand-soft p-3 text-[14px] font-semibold text-brand-dark">
          Отправлено: {sp.sent}
          {Number(sp.failed) > 0 ? ` · не доставлено: ${sp.failed} (остановили бота)` : ""}
        </p>
      )}
      <form id="cards" action={sendCardBroadcast} className="space-y-3 rounded-2xl border-2 border-accent/50 bg-white p-4">
        <h2 className="text-[17px] font-bold">🖼 Рассылка карточек для сторис</h2>
        <p className="text-[13px] text-muted">
          Каждому опубликованному специалисту с Telegram ({published}) бот пришлёт его карточку 1080×1920 (с фото — если оно есть, иначе зелёную), этот текст и кнопку «Личный кабинет» → «Продвижение». <b>{"{ссылка}"}</b> заменится на ссылку его профиля. Отправка порциями по 20.
        </p>
        {sp.cs && (
          <p className="rounded-xl bg-brand-soft p-3 text-[14px] font-semibold text-brand-dark">
            Отправлено {Number(sp.cfrom ?? 0) + 1}–{Number(sp.cfrom ?? 0) + Number(sp.cs) + Number(sp.cf ?? 0)} из {sp.ct}: доставлено {sp.cs}
            {Number(sp.cf) > 0 ? `, не доставлено ${sp.cf}` : ""}. {sp.cnext ? "Нажмите «Продолжить», чтобы отправить следующим." : "Готово — всем отправлено ✅"}
          </p>
        )}
        <textarea name="text" rows={13} defaultValue={CARD_TEXT} required maxLength={900} className="field w-full py-2 text-[14px]" />
        <input type="hidden" name="from" value={sp.cnext ?? "0"} />
        <p className="text-[12px] text-muted">Подпись к картинке в Telegram — до 1024 знаков. Сначала можно проверить на себе: откройте свой кабинет → «Продвижение».</p>
        {!(sp.cs && !sp.cnext) && (
          <ConfirmButton message={sp.cnext ? "Отправить следующим 20 специалистам?" : "Отправить карточки первым 20 специалистам?"} className="btn h-11 bg-accent px-5 font-semibold text-ink hover:bg-[#cf9620]">
            {sp.cnext ? `▶️ Продолжить (с ${Number(sp.cnext) + 1}-го)` : "🖼 Разослать карточки"}
          </ConfirmButton>
        )}
      </form>
      <form id="news" action={sendClientNews} className="space-y-3 rounded-2xl border-2 border-brand/40 bg-white p-4">
        <h2 className="text-[17px] font-bold">📣 Новости для клиентов</h2>
        <p className="text-[13px] text-muted">
          Придёт от бота всем клиентам, кто пользовался ботом (заявки, отзывы, избранное, напоминания, «сообщить о новых»): сейчас — {clients}. Специалистам не уходит. Под сообщением будет кнопка «🔕 Не присылать новости». Отправка порциями по 150.
        </p>
        {sp.ntest && <p className="rounded-xl bg-brand-soft p-3 text-[14px] font-semibold text-brand-dark">{sp.ntest === "1" ? "Отправили вам в Telegram — проверьте, как выглядит ✅" : "Не получилось отправить вам — проверьте, что бот подключён"}</p>}
        {sp.ns && (
          <p className="rounded-xl bg-brand-soft p-3 text-[14px] font-semibold text-brand-dark">
            Отправлено {Number(sp.nfrom ?? 0) + 1}–{Number(sp.nfrom ?? 0) + Number(sp.ns) + Number(sp.nf ?? 0)} из {sp.nt}: доставлено {sp.ns}
            {Number(sp.nf) > 0 ? `, не доставлено ${sp.nf} (остановили бота)` : ""}.
            {sp.nch === "1" ? " В канале опубликовано ✅." : sp.nch === "0" ? " В канал не получилось — проверьте, что бот там админ." : ""}
            {sp.nnext ? " Нажмите «Продолжить», чтобы отправить следующим." : " Готово — всем отправлено ✅"}
          </p>
        )}
        <textarea name="text" rows={18} defaultValue={CLIENT_NEWS} required maxLength={3800} className="field w-full py-2 text-[14px]" />
        <input type="hidden" name="from" value={sp.nnext ?? "0"} />
        {TG_CHANNEL && !sp.nnext && (
          <label className="flex items-center gap-2 text-[14px]">
            <input type="checkbox" name="channel" defaultChecked className="h-4 w-4 accent-[#1f6b4f]" /> Опубликовать и в канале @{TG_CHANNEL} (без «Здравствуйте» и без ссылки на сам канал)
          </label>
        )}
        <p className="text-[12px] text-muted">**текст** — жирным. Новости — не чаще раза в 2–3 недели.</p>
        <div className="flex flex-wrap gap-2">
          <button name="test" value="1" className="btn-ghost h-11 px-5">👀 Сначала себе</button>
          {!(sp.ns && !sp.nnext) && (
            <ConfirmButton message={sp.nnext ? "Отправить следующим 150 клиентам?" : `Отправить новость клиентам (${clients})?`} className="btn-primary h-11 px-5">
              {sp.nnext ? `▶️ Продолжить (с ${Number(sp.nnext) + 1}-го)` : "📣 Отправить клиентам"}
            </ConfirmButton>
          )}
        </div>
      </form>
      <h2 className="pt-2 text-[17px] font-bold">Сообщение специалистам</h2>
      <form action={sendBroadcast} className="space-y-3 rounded-2xl bg-white p-4">
        <textarea name="text" rows={16} defaultValue={DEFAULT} required className="field w-full py-2 text-[14px]" />
        <p className="text-[12px] text-muted">**текст** — жирным. Не рассылайте чаще раза в неделю, иначе люди отключают бота.</p>
        <label className="flex items-center gap-2 text-[14px]">
          <input type="checkbox" name="cabinet" defaultChecked className="h-4 w-4 accent-[#1f6b4f]" /> Добавить кнопку «Личный кабинет» (у каждого своя ссылка для входа)
        </label>
        <label className="flex items-center gap-2 text-[14px]">
          <input type="checkbox" name="subscribe" defaultChecked className="h-4 w-4 accent-[#1f6b4f]" /> Добавить кнопки «🔔 Получать заявки / 🔕 Не получать»
        </label>
        <label className="flex items-center gap-2 text-[14px]">
          <input type="checkbox" name="all" className="h-4 w-4 accent-[#1f6b4f]" /> Отправить и тем, чья анкета ещё не опубликована
        </label>
        <ConfirmButton message="Отправить сообщение всем специалистам?" className="btn-primary h-11 px-5">
          📣 Отправить
        </ConfirmButton>
      </form>
    </div>
  );
}
