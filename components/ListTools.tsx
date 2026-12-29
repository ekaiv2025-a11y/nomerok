"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDownUp, ChevronDown, LayoutGrid, List, Map as MapIcon, SlidersHorizontal, X } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";

/* Общее для всех списков (услуги и объявления): вид, порядок, фильтры на телефоне. */

export const LT = {
  ru: { rows: "Списком", grid: "Плиткой", map: "На карте", sort: "Сортировка", filters: "Фильтры", close: "Закрыть", show: (n: number) => (n ? `Показать: ${n}` : "Ничего не найдено"), apply: "Показать", reset: "Сбросить", any: "Неважно" },
  en: { rows: "List", grid: "Grid", map: "Map", sort: "Sort", filters: "Filters", close: "Close", show: (n: number) => (n ? `Show: ${n}` : "Nothing found"), apply: "Show", reset: "Reset", any: "Any" },
  ka: { rows: "სიით", grid: "ბადე", map: "რუკაზე", sort: "დალაგება", filters: "ფილტრები", close: "დახურვა", show: (n: number) => (n ? `ჩვენება: ${n}` : "ვერაფერი მოიძებნა"), apply: "ჩვენება", reset: "გასუფთავება", any: "ნებისმიერი" },
} as const;

export type View = "rows" | "grid" | "map";
const KEY = "nm_view";

/** Списком или плиткой — выбор запоминается и действует во всех списках. */
export function useView(): [View, (v: View) => void] {
  const [view, set] = useState<View>("rows");
  useEffect(() => {
    try {
      if (localStorage.getItem(KEY) === "grid") set("grid");
    } catch {}
  }, []);
  return [
    view,
    (v) => {
      set(v);
      if (v === "map") return;
      try {
        localStorage.setItem(KEY, v);
      } catch {}
    },
  ];
}

/** Переключатель вида. На телефоне список всегда плиткой — там остаётся только карта. */
export function ViewToggle({ lang, view, onView, map = false }: { lang: Locale; view: View; onView: (v: View) => void; map?: boolean }) {
  const t = LT[lang];
  const all = [["rows", List], ["grid", LayoutGrid], ...(map ? ([["map", MapIcon]] as const) : [])] as const;
  return (
    <div className="-ml-1.5 hidden items-center lg:flex">
      {all.map(([v, I]) => (
        <button key={v} type="button" onClick={() => onView(v)} aria-pressed={view === v} aria-label={t[v]} title={t[v]} className={`flex h-9 w-8 items-center justify-center ${view === v ? "text-brand" : "text-[#a5a196] hover:text-ink"}`}>
          <I className="h-5 w-5" strokeWidth={view === v ? 2.25 : 1.75} />
        </button>
      ))}
    </div>
  );
}

/** «Сортировка»: список на всю подпись, чтобы не занимать место. */
export function SortPick({ lang, value, options, onPick }: { lang: Locale; value: string; options: [string, string][]; onPick: (v: string) => void }) {
  const cur = value ? options.find(([v]) => v === value)?.[1] : null;
  return (
    <label className="relative inline-flex h-9 cursor-pointer items-center gap-1.5 text-[14.5px] hover:text-brand">
      <ArrowDownUp className="h-4 w-4" aria-hidden />
      {cur ?? LT[lang].sort}
      <ChevronDown className="h-4 w-4" aria-hidden />
      <select value={value} onChange={(e) => onPick(e.target.value)} aria-label={LT[lang].sort} className="absolute inset-0 h-full w-full cursor-pointer appearance-none text-[16px] opacity-0">
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

export function FiltersButton({ lang, active, onClick, className = "" }: { lang: Locale; active: number; onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} className={`inline-flex h-9 items-center gap-1.5 text-[14.5px] hover:text-brand ${className}`}>
      <SlidersHorizontal className="h-4 w-4" aria-hidden /> {LT[lang].filters}
      {active > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-[12px] font-semibold text-white">{active}</span>}
    </button>
  );
}

/** Фильтры на телефоне: экран поверх списка, внизу «Показать». */
export function FilterSheet({ lang, onClose, onReset, submit, children }: { lang: Locale; onClose: () => void; onReset?: () => void; submit: React.ReactNode; children: React.ReactNode }) {
  const t = LT[lang];
  useEffect(() => {
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", esc);
    };
  }, [onClose]);
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t.filters} className="fixed inset-0 z-[70] flex justify-end bg-black/35" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="flex h-full w-full flex-col bg-white sm:max-w-md">
        <div className="flex h-14 shrink-0 items-center border-b border-line px-1">
          <span className="w-24">
            <button type="button" onClick={onClose} aria-label={t.close} className="flex h-11 w-11 items-center justify-center rounded-full active:bg-cream">
              <X className="h-6 w-6" />
            </button>
          </span>
          <p className="flex-1 text-center text-[16px] font-semibold">{t.filters}</p>
          <span className="flex w-24 justify-end pr-3">
            {onReset && (
              <button type="button" onClick={onReset} className="text-[14px] text-muted underline">
                {t.reset}
              </button>
            )}
          </span>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4">{children}</div>
        <div className="shrink-0 border-t border-line p-3 pb-[max(12px,env(safe-area-inset-bottom))]">{submit}</div>
      </div>
    </div>,
    document.body,
  );
}

export function FilterBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-[15.5px] font-bold">{title}</legend>
      {children}
    </fieldset>
  );
}

/** Варианты кнопками: «Неважно / Новое / Б/у». */
export const pill = (on: boolean) => `inline-flex min-h-10 cursor-pointer items-center rounded-xl px-3.5 py-2 text-[14.5px] leading-tight transition-colors ${on ? "bg-ink text-white" : "bg-[#f1efe8] hover:bg-[#e6e3d8]"}`;

export function Pills({ value, options, onPick }: { value: string; options: [string, string][]; onPick: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map(([v, l]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onPick(v)} className={pill(value === v)}>
          {l}
        </button>
      ))}
    </div>
  );
}

export function Check({ on, onChange, children, name }: { on: boolean; onChange?: (v: boolean) => void; children: React.ReactNode; name?: string }) {
  return (
    <label className="flex min-h-9 cursor-pointer items-center gap-3 py-1 text-[15px] leading-snug">
      <input type="checkbox" name={name} value="1" {...(onChange ? { checked: on, onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.checked) } : { defaultChecked: on })} className="h-5 w-5 shrink-0 accent-[#1f6b4f]" />
      {children}
    </label>
  );
}

export const filterInput = "h-11 w-full min-w-0 rounded-xl border-2 border-transparent bg-[#f1efe8] px-3.5 text-[16px] outline-none placeholder:text-muted focus:border-brand focus:bg-white lg:text-[15px]";
