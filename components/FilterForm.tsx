"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import type { Locale } from "@/lib/i18n/config";
import { FilterBlock, FilterSheet, FiltersButton, LT, filterInput } from "./ListTools";

/* Фильтры, которые живут в адресе страницы: объявления и недвижимость.
   Компьютер — колонка слева, выбор применяется сразу. Телефон — экран «Фильтры» с кнопкой «Показать». */

const filled = (form: HTMLFormElement) => {
  const p = new URLSearchParams();
  for (const [k, v] of new FormData(form)) if (typeof v === "string" && v.trim()) p.set(k, v.trim());
  return p.toString();
};
const go = (form: HTMLFormElement, push: (u: string) => void) => {
  const qs = filled(form);
  push(`${form.getAttribute("action")}${qs ? `?${qs}` : ""}`);
};

export type FilterFormProps = {
  lang: Locale;
  action: string;
  reset: string;
  active: number;
  /** меняется — поля получают новые значения по умолчанию */
  k: string;
  /** поля; auto — применить сразу после выбора */
  fields: (auto?: () => void) => React.ReactNode;
};

export function FilterColumn({ lang, action, reset, active, k, fields }: FilterFormProps) {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  // поле «от/до» теряет фокус и без изменений — лишний раз страницу не перезагружаем
  const last = useRef("");
  const submit = () => {
    if (!ref.current) return;
    const now = filled(ref.current);
    if (now === last.current) return;
    last.current = now;
    go(ref.current, router.push);
  };
  return (
    <form
      key={reset + k}
      ref={(el) => {
        // тот же самый элемент при перерисовке не трогаем: в нём уже может быть новый выбор
        if (el && el !== ref.current) last.current = filled(el);
        if (el) ref.current = el;
      }}
      action={action}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {fields(submit)}
      <button className="sr-only">{LT[lang].apply}</button>
      {active > 0 && (
        <button type="button" onClick={() => router.push(reset)} className="btn-ghost mt-6 h-11 w-full">
          {LT[lang].reset}
        </button>
      )}
    </form>
  );
}

export function FilterPhone({ lang, action, reset, active, fields }: FilterFormProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLFormElement>(null);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <FiltersButton lang={lang} active={active} onClick={() => setOpen(true)} />
      {open && (
        <FilterSheet
          lang={lang}
          onClose={close}
          onReset={active ? () => (close(), router.push(reset)) : undefined}
          submit={
            <button type="button" onClick={() => (ref.current && go(ref.current, router.push), close())} className="btn-primary h-12 w-full">
              {LT[lang].apply}
            </button>
          }
        >
          <form
            ref={ref}
            action={action}
            onSubmit={(e) => {
              e.preventDefault();
              go(e.currentTarget, router.push);
              close();
            }}
          >
            {fields()}
          </form>
        </FilterSheet>
      )}
    </>
  );
}

/** Варианты кнопками внутри формы. */
export function Radios({ name, value, options, auto }: { name: string; value: string; options: [string, string][]; auto?: () => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map(([v, l]) => (
        <label key={v} className="cursor-pointer">
          <input type="radio" name={name} value={v} defaultChecked={value === v} onChange={auto} className="peer sr-only" />
          <span className="inline-flex min-h-10 items-center rounded-xl bg-[#f1efe8] px-3.5 py-2 text-[14.5px] leading-tight transition-colors hover:bg-[#e6e3d8] peer-checked:bg-ink peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-brand">{l}</span>
        </label>
      ))}
    </div>
  );
}

/** «От — до»; одного из полей может не быть. */
export function Range({ title, from, to, a, b, va, vb, auto }: { title: string; from: string; to: string; a?: string; b?: string; va?: number; vb?: number; auto?: () => void }) {
  return (
    <FilterBlock title={title}>
      <div className="flex gap-1.5">
        {a && <input name={a} inputMode="numeric" defaultValue={va ?? ""} onBlur={auto} placeholder={from} aria-label={`${title} ${from}`} className={filterInput} />}
        {b && <input name={b} inputMode="numeric" defaultValue={vb ?? ""} onBlur={auto} placeholder={to} aria-label={`${title} ${to}`} className={filterInput} />}
      </div>
    </FilterBlock>
  );
}
