import Link from "next/link";
import { Search } from "lucide-react";
import { RUBRICS, formatArticleDate, type Article, type Rubric } from "@/lib/articles";
import { posStyle } from "@/lib/photo-pos";
import { TG_CHANNEL } from "@/lib/site";

/** Боковая колонка статьи (только на компьютере): поиск по журналу, свежие статьи, рубрики, призывы. */
export function GuideSidebar({ articles, current, related = [] }: { articles: Article[]; current: string; related?: Article[] }) {
  // по смыслу похожие статьи; если подобрать нечего — свежие
  const fresh = related.length >= 3 ? related.slice(0, 5) : articles.filter((a) => a.slug !== current && a.rubric !== "news").slice(0, 6);
  const freshTitle = related.length >= 3 ? "Похожие статьи" : "Свежие статьи";
  const counts = new Map<string, number>();
  for (const a of articles) counts.set(a.rubric ?? "home", (counts.get(a.rubric ?? "home") ?? 0) + 1);
  return (
    <aside className="hidden lg:block">
      <div className="sticky top-20 space-y-5">
        <form action="/ru/guide" method="get" role="search" className="flex gap-2">
          <input name="q" placeholder="Поиск по журналу" className="h-11 min-w-0 grow rounded-xl border border-line bg-white px-3 text-[14px] outline-none focus:border-brand" />
          <button className="btn-primary h-11 w-11 shrink-0 !px-0" aria-label="Искать">
            <Search className="h-4 w-4" />
          </button>
        </form>

        <Link href="/ru/ceny" className="block rounded-2xl border border-line bg-[#fff8e6] p-4 hover:shadow-sm">
          <span className="block text-[15px] font-bold">💰 Сколько стоят услуги</span>
          <span className="mt-0.5 block text-[13px] text-muted">Цены в Батуми и Тбилиси из открытых прайсов — в одном месте</span>
        </Link>

        <section className="rounded-2xl border border-line bg-white p-4">
          <h2 className="text-[15px] font-bold">{freshTitle}</h2>
          <ul className="mt-3 space-y-3">
            {fresh.map((a) => (
              <li key={a.slug}>
                <Link href={`/ru/guide/${a.slug}`} className="group flex gap-3">
                  {a.cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={a.cover} alt="" loading="lazy" className="h-14 w-16 shrink-0 rounded-lg object-cover" style={posStyle(a.cover)} />
                  ) : (
                    <span className={`flex h-14 w-16 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-[22px] ${RUBRICS[a.rubric ?? "home"].bg}`}>{a.emoji}</span>
                  )}
                  <span className="min-w-0">
                    <span className="line-clamp-3 text-[13.5px] font-semibold leading-snug group-hover:text-brand">{a.h1}</span>
                    <span className="mt-0.5 block text-[12px] text-muted">{formatArticleDate(a.date)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-line bg-white p-4">
          <h2 className="text-[15px] font-bold">Рубрики</h2>
          <ul className="mt-2 space-y-0.5">
            {(Object.keys(RUBRICS) as Rubric[])
              .filter((k) => counts.get(k))
              .map((k) => (
                <li key={k}>
                  <Link href={`/ru/guide?r=${k}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 text-[14px] hover:bg-cream">
                    <span>
                      {RUBRICS[k].emoji} {RUBRICS[k].label}
                    </span>
                    <span className="text-[12px] text-muted">{counts.get(k)}</span>
                  </Link>
                </li>
              ))}
          </ul>
        </section>

        {TG_CHANNEL && (
          <a href={`https://t.me/${TG_CHANNEL}`} target="_blank" rel="noopener noreferrer" className="block rounded-2xl border border-[#229ED9]/30 bg-[#eef8fd] p-4 hover:shadow-sm">
            <span className="block text-[15px] font-bold">📢 NomerOk в Telegram</span>
            <span className="mt-0.5 block text-[13px] text-muted">Новые статьи с ценами и советами</span>
          </a>
        )}

        <Link href="/ru/napominaniya" className="block rounded-2xl border border-line bg-white p-4 hover:shadow-sm">
          <span className="block text-[15px] font-bold">🔔 Напоминания по дому</span>
          <span className="mt-0.5 block text-[13px] text-muted">Кондиционер, котёл, окна — бот напомнит в нужный месяц</span>
        </Link>

        <section className="rounded-2xl bg-brand-soft p-4">
          <p className="text-[15px] font-bold">Нужен специалист?</p>
          <p className="mt-1 text-[13px] text-[#3d5a4c]">Опишите задачу — мастера сами напишут вам в Telegram.</p>
          <Link href="/ru/request" className="btn-primary mt-3 h-10 w-full text-[14px]">
            Оставить заявку
          </Link>
        </section>

        <section className="rounded-2xl border border-line bg-cream p-4">
          <p className="text-[15px] font-bold">Вы специалист?</p>
          <p className="mt-1 text-[13px] text-muted">Разместите анкету бесплатно, а в кабинете можно написать свою статью для журнала.</p>
          <div className="mt-3 flex flex-col gap-2">
            <Link href="/ru/join" className="btn-ghost h-10 w-full bg-white text-[14px]">
              Разместить анкету
            </Link>
            <Link href="/ru/cabinet?tab=articles" className="text-center text-[13px] font-medium text-brand underline">
              Написать статью
            </Link>
          </div>
        </section>
      </div>
    </aside>
  );
}
