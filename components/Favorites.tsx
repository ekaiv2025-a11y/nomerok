"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { PublicBoardItem } from "@/lib/board";
import type { Locale } from "@/lib/i18n/config";
import type { PublicMaster } from "@/lib/types";
import { BoardGrid } from "./board/BoardCard";
import { readBoardFavs } from "./board/BoardFav";
import { readFavs } from "./FavButton";
import { MasterCard } from "./MasterCard";

const T = {
  ru: { spec: "Специалисты", ads: "Объявления", empty: "Пока пусто", text: "Нажмите на сердечко на объявлении или в анкете специалиста, и они появятся здесь.", services: "Выбрать услугу", board: "Смотреть объявления" },
  en: { spec: "Specialists", ads: "Ads", empty: "Nothing here yet", text: "Tap the heart on an ad or a specialist's profile and it will appear here.", services: "Choose a service", board: "Browse ads" },
  ka: { spec: "სპეციალისტები", ads: "განცხადებები", empty: "ჯერ ცარიელია", text: "დააჭირეთ გულს განცხადებაზე ან სპეციალისტის ანკეტაზე და აქ გამოჩნდება.", services: "მომსახურების არჩევა", board: "განცხადებების ნახვა" },
} as const;

/** Избранное из этого браузера: объявления и специалисты вместе. */
export function Favorites({ masters, lang }: { masters: PublicMaster[]; lang: Locale }) {
  const t = T[lang];
  const [slugs, setSlugs] = useState<string[] | null>(null);
  const [items, setItems] = useState<PublicBoardItem[] | null>(null);
  useEffect(() => {
    const spec = () => setSlugs(readFavs());
    const ads = () => {
      const ids = readBoardFavs();
      if (!ids.length) return setItems([]);
      fetch(`/api/board/items?ids=${ids.join(",")}`)
        .then((r) => r.json())
        .then((d) => setItems(d.items ?? []))
        .catch(() => setItems([]));
    };
    spec();
    ads();
    window.addEventListener("nm:fav", spec);
    window.addEventListener("nm:boardfav", ads);
    return () => {
      window.removeEventListener("nm:fav", spec);
      window.removeEventListener("nm:boardfav", ads);
    };
  }, []);
  if (!slugs || !items) return <div className="mt-6 h-40" aria-busy="true" />;
  const list = slugs.map((s) => masters.find((m) => m.slug === s)).filter((m): m is PublicMaster => !!m);
  if (!list.length && !items.length)
    return (
      <div className="mt-6 rounded-2xl border border-dashed border-line bg-cream px-5 py-10 text-center">
        <p className="text-[17px] font-bold">{t.empty}</p>
        <p className="mx-auto mt-1.5 max-w-md text-[15px] leading-relaxed text-muted">{t.text}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link href={`/${lang}/services`} className="btn-primary">
            {t.services}
          </Link>
          <Link href={`/${lang}/board`} className="btn-ghost">
            {t.board}
          </Link>
        </div>
      </div>
    );
  return (
    <>
      {list.length > 0 && (
        <section className="mt-6">
          <h2 className="text-[20px] font-bold">
            {t.spec} <span className="font-normal text-muted">{list.length}</span>
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4">
            {list.map((m) => (
              <MasterCard key={m.id} m={m} lang={lang} />
            ))}
          </div>
        </section>
      )}
      {items.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-[20px] font-bold">
            {t.ads} <span className="font-normal text-muted">{items.length}</span>
          </h2>
          <BoardGrid items={items} lang={lang} wide />
        </section>
      )}
    </>
  );
}
