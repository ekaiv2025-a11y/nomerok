import Link from "next/link";
import { BoardGrid } from "@/components/board/BoardCard";
import { publicItem } from "@/lib/board";
import { listBoard } from "@/lib/board-db";
import { BOARD_OPEN } from "@/lib/board-open";
import type { Locale } from "@/lib/i18n";

const T = {
  ru: ["Свежие объявления", "Все объявления"],
  en: ["Latest ads", "All ads"],
  ka: ["ახალი განცხადებები", "ყველა განცხადება"],
} as const;

/** Главная: последние объявления. Пока их меньше четырёх, блока нет — полупустая полка хуже, чем никакой. */
export async function HomeBoard({ lang, city }: { lang: Locale; city: string }) {
  if (!BOARD_OPEN) return null;
  const load = (c?: string) => listBoard({ city: c }, 8).then((r) => r.items).catch(() => []);
  let items = await load(city === "all" ? undefined : city);
  let where = city === "all" ? "" : `?city=${city}`;
  // в городе пока мало — показываем со всей Грузии
  if (items.length < 4 && city !== "all") {
    items = await load();
    where = "";
  }
  if (items.length < 4) return null;
  return (
    <section className="mx-auto mt-10 max-w-6xl px-4 sm:px-6">
      <div className="flex items-end justify-between gap-3">
        <h2 className="text-[22px] font-bold sm:text-[26px]">{T[lang][0]}</h2>
        <Link href={`/${lang}/board${where}`} className="text-[14px] font-semibold text-brand hover:underline">
          {T[lang][1]}
        </Link>
      </div>
      <div className="mt-4">
        <BoardGrid items={items.slice(0, items.length < 8 ? 4 : 8).map(publicItem)} lang={lang} wide />
      </div>
    </section>
  );
}
