"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { norm } from "@/lib/fuzzy";

export type PriceGroup = {
  slug: string;
  topic: string;
  city: "batumi" | "tbilisi";
  checked: string | null;
  head: string[];
  rows: string[][];
  more: number;
  catHref: string | null;
};

const CITY = { batumi: "Батуми", tbilisi: "Тбилиси" } as const;

/** Справочник цен: город, поиск по услуге, таблицы из проверенных статей. */
export function PriceDirectory({ groups }: { groups: PriceGroup[] }) {
  const [city, setCity] = useState<"all" | "batumi" | "tbilisi">("all");
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const words = norm(q).split(/\s+/).filter((w) => w.length >= 2);
    return groups
      .filter((g) => city === "all" || g.city === city)
      .map((g) => {
        if (!words.length) return g;
        const inTopic = words.every((w) => norm(g.topic).includes(w));
        if (inTopic) return g;
        const rows = g.rows.filter((r) => words.every((w) => norm(r.join(" ")).includes(w)));
        return rows.length ? { ...g, rows } : null;
      })
      .filter((g): g is PriceGroup => !!g);
  }, [groups, city, q]);
  const chip = (on: boolean) => `rounded-full border px-4 py-2 text-[14px] font-medium transition ${on ? "border-brand bg-brand text-white" : "border-line bg-white hover:border-brand"}`;

  return (
    <div>
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative grow">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Что ищете: логопед, уборка, нотариус, шкаф…" className="h-12 w-full rounded-xl border border-line bg-white pl-9 pr-3 text-[15px] outline-none focus:border-brand" />
        </label>
        <div className="flex gap-2">
          {(["all", "batumi", "tbilisi"] as const).map((c) => (
            <button key={c} type="button" onClick={() => setCity(c)} className={chip(city === c)}>
              {c === "all" ? "Все" : CITY[c]}
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 && <p className="mt-6 rounded-2xl bg-cream p-5 text-[15px] text-muted">Ничего не нашли. Попробуйте другое слово или посмотрите все цены.</p>}

      <div className="mt-6 space-y-6">
        {shown.map((g) => (
          <section key={g.slug} className="rounded-2xl border border-line bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[19px] font-bold">
                <Link href={`/ru/guide/${g.slug}`} className="hover:text-brand">
                  {g.topic}
                </Link>
              </h2>
              <span className="text-[12.5px] text-muted">
                {CITY[g.city]}
                {g.checked ? ` · проверено ${g.checked}` : ""}
              </span>
            </div>
            <div className="-mx-4 mt-3 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <table className="w-full min-w-[460px] border-collapse text-left text-[14px]">
                <thead className="bg-cream">
                  <tr>
                    {g.head.map((h, i) => (
                      <th key={i} className="border-b border-line px-3 py-2 font-semibold">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {g.rows.map((r, i) => (
                    <tr key={i} className="border-b border-line last:border-0">
                      {r.map((c, j) => (
                        <td key={j} className={`px-3 py-2 align-top ${j === 0 ? "font-medium" : ""} ${j === 1 ? "whitespace-nowrap" : ""}`}>{c}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[14px]">
              <Link href={`/ru/guide/${g.slug}`} className="font-semibold text-brand underline">
                {g.more > 0 ? `Ещё ${g.more} строк, расчёты и советы →` : "Расчёты и советы в статье →"}
              </Link>
              {g.catHref && (
                <Link href={g.catHref} className="text-muted underline hover:text-brand">
                  Найти специалиста
                </Link>
              )}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
