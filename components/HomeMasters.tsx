"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n/config";
import type { PublicMaster } from "@/lib/types";
import { MasterCard } from "./MasterCard";

const SHOW = 12;

/** Двенадцать специалистов на главной. Страница лежит в кеше, поэтому порядок перемешиваем у посетителя: сначала с бонусом, дальше — случайно. */
export function HomeMasters({ pool, lang, href, all }: { pool: PublicMaster[]; lang: Locale; href: string; all: string }) {
  const [list, setList] = useState(pool.slice(0, SHOW));
  useEffect(() => {
    setList(
      pool
        .map((m, i) => ({ m, k: Number(!!m.bonus) * 1000 - (i / (pool.length || 1)) * 40 + Math.random() * 120 }))
        .sort((a, b) => b.k - a.k)
        .slice(0, SHOW)
        .map((x) => x.m),
    );
  }, [pool]);
  return (
    <>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {list.map((m) => (
          <MasterCard key={m.id} m={m} lang={lang} />
        ))}
      </div>
      {pool.length > SHOW && (
        <Link href={href} className="btn-ghost mt-5 h-12 w-full text-[15px]">
          {all}
        </Link>
      )}
    </>
  );
}
