import Link from "next/link";
import { AUTHOR_RUBRICS, RUBRICS } from "@/lib/articles";
import { rubricForCategory } from "@/lib/rubric-guess";
import { postsByAuthor, type Post } from "@/lib/posts-db";
import type { Master } from "@/lib/types";
import { deleteMyArticle, submitArticle } from "@/app/(site)/[lang]/cabinet/article-actions";

const STATUS: Record<Post["status"], { label: string; cls: string }> = {
  pending: { label: "На проверке", cls: "bg-[#fff4d6] text-[#8a6100]" },
  published: { label: "Опубликована", cls: "bg-brand-soft text-brand-dark" },
  rejected: { label: "Нужно исправить", cls: "bg-[#fdecea] text-danger" },
  draft: { label: "Черновик", cls: "bg-cream text-muted" },
};

/** Кабинет → «Статьи»: специалист пишет статью для журнала, она выходит после проверки. */
export async function CabinetArticles({ m, lang, edit, ok, err }: { m: Master; lang: string; edit?: string; ok?: string; err?: string }) {
  const mine = await postsByAuthor(m.id);
  const found = edit === "new" ? null : mine.find((p) => p.id === edit) ?? null;
  // у опубликованной статьи правим последнюю присланную версию (если правка уже ждёт проверки)
  const editing = found ? { ...found, ...(found.status === "published" && found.revision ? found.revision : {}) } : null;
  const live = found?.status === "published";
  const showForm = edit === "new" || !!editing;
  const field = "mt-1 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-[15px] outline-none focus:border-brand";
  return (
    <div className="mt-4 space-y-4">
      <div className="rounded-2xl border border-line bg-cream p-5">
        <p className="text-[17px] font-bold">✍️ Ваша статья в журнале NomerOk</p>
        <p className="mt-1 text-[14px] leading-relaxed text-muted">
          Расскажите о своей работе то, что полезно клиентам: сколько стоит, как выбрать, частые ошибки, как подготовиться. Под статьёй будет блок с вашим именем, фото и ссылкой на анкету — так клиенты увидят эксперта и смогут
          связаться с вами. Бесплатно. Статьи выходят после проверки, обычно за 1–2 дня; мы можем поправить опечатки и оформление.
        </p>
        <ul className="mt-2 list-disc space-y-0.5 pl-5 text-[13.5px] text-muted">
          <li>от 200 слов, своими словами, без копирования с других сайтов;</li>
          <li>без ссылок, рекламы, выдуманных отзывов и обещаний «лучшего качества»;</li>
          <li>контакты не нужны — они будут в блоке автора;</li>
          <li>статьи пишутся на русском — журнал пока выходит на русском.</li>
        </ul>
      </div>

      {ok === "edit" && (
        <p className="rounded-xl bg-brand-soft p-3 text-[14px] font-semibold text-brand-dark">✓ Правка отправлена на проверку. Пока на сайте прежний текст — когда обновим, напишем вам в Telegram.</p>
      )}
      {ok === "sent" && <p className="rounded-xl bg-brand-soft p-3 text-[14px] font-semibold text-brand-dark">✓ Статья отправлена на проверку. Когда опубликуем — напишем вам в Telegram.</p>}
      {err && <p className="rounded-xl bg-[#fdecea] p-3 text-[14px] text-danger">⚠️ {err}</p>}

      {mine.length > 0 && (
        <ul className="space-y-2">
          {mine.map((p) => (
            <li key={p.id} className="rounded-2xl border border-line bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <b className="min-w-0 text-[15px]">{p.title}</b>
                <span className="flex shrink-0 gap-1.5">
                  {p.status === "published" && p.revision && <span className="rounded-full bg-[#fff4d6] px-2.5 py-0.5 text-[12px] font-semibold text-[#8a6100]">Правка на проверке</span>}
                  <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${STATUS[p.status].cls}`}>{STATUS[p.status].label}</span>
                </span>
              </div>
              {p.status === "rejected" && p.reject_reason && <p className="mt-2 rounded-xl bg-[#fdecea] p-3 text-[13.5px]">{p.reject_reason}</p>}
              <div className="mt-2 flex flex-wrap gap-3 text-[13.5px]">
                {p.status === "published" ? (
                  <>
                    <a href={`/ru/guide/${p.slug}`} target="_blank" className="font-medium text-brand underline">
                      Открыть в журнале ↗
                    </a>
                    <Link href={`/${lang}/cabinet?tab=articles&edit=${p.id}`} className="font-medium text-brand underline">
                      {p.revision ? "Изменить правку" : "Исправить"}
                    </Link>
                  </>
                ) : (
                  <>
                    <Link href={`/${lang}/cabinet?tab=articles&edit=${p.id}`} className="font-medium text-brand underline">
                      {p.status === "rejected" ? "Исправить и отправить снова" : "Изменить"}
                    </Link>
                    <form action={deleteMyArticle}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="lang" value={lang} />
                      <button className="text-muted underline">Удалить</button>
                    </form>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {!showForm ? (
        <Link href={`/${lang}/cabinet?tab=articles&edit=new`} className="btn-primary h-11 px-6">
          + Написать статью
        </Link>
      ) : (
        <form action={submitArticle} className="space-y-4 rounded-2xl border border-line bg-white p-5">
          <input type="hidden" name="lang" value={lang} />
          {editing && <input type="hidden" name="id" value={editing.id} />}
          {live && (
            <p className="rounded-xl bg-cream p-3 text-[13.5px] leading-relaxed">
              Статья уже на сайте. Поправьте текст и отправьте — исправленная версия заменит прежнюю после проверки, обычно в течение дня. До этого на сайте остаётся старый вариант.
            </p>
          )}
          <label className="block">
            <span className="text-[14px] font-semibold">Заголовок</span>
            <input name="title" required maxLength={140} defaultValue={editing?.title} className={field} placeholder="Например: Сколько стоит замена смесителя в Батуми и от чего зависит цена" />
          </label>
          <label className="block">
            <span className="text-[14px] font-semibold">Коротко о чём статья</span>
            <textarea name="lead" rows={2} maxLength={400} defaultValue={editing?.lead} className={field} placeholder="1–2 предложения: главное, что узнает читатель" />
          </label>
          <label className="block">
            <span className="text-[14px] font-semibold">Рубрика</span>
            <select name="rubric" defaultValue={editing?.rubric ?? rubricForCategory(m.category)} className={field}>
              {AUTHOR_RUBRICS.map((k) => (
                <option key={k} value={k}>
                  {RUBRICS[k].emoji} {k === "pros" ? "Коллегам-специалистам: о работе и клиентах" : RUBRICS[k].label}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-[12.5px] text-muted">Статья для клиентов — выберите тему. «Коллегам-специалистам» — только если пишете для других мастеров.</span>
          </label>
          <label className="block">
            <span className="text-[14px] font-semibold">Текст статьи</span>
            <textarea name="body" rows={16} required defaultValue={editing?.body} className={field} />
            <span className="mt-1 block text-[12.5px] leading-relaxed text-muted">
              Пустая строка — новый абзац. <code>## Заголовок</code> — подзаголовок. <code>- пункт</code> — список. <code>! текст</code> — важная подсказка.
            </span>
          </label>
          <label className="block">
            <span className="text-[14px] font-semibold">Обложка (необязательно)</span>
            <input type="file" name="cover" accept="image/jpeg,image/png,image/webp" className="mt-1 block text-[14px]" />
            <span className="mt-1 block text-[12.5px] text-muted">Своё фото работы, до 4 МБ. Без чужих фото из интернета.{editing?.cover_url ? " Сейчас обложка уже есть — новое фото её заменит." : ""}</span>
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn-primary h-11 px-6">{live ? "Отправить правку" : "Отправить на проверку"}</button>
            <Link href={`/${lang}/cabinet?tab=articles`} className="text-[14px] text-muted underline">
              Отмена
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
