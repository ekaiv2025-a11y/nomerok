"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { CONDITION, SELLER, subOf, type BoardFilter } from "@/lib/board";
import { BT } from "@/lib/board-text";
import { ALL_GEORGIA, CITIES } from "@/lib/cities";
import type { Locale } from "@/lib/i18n/config";

/** Адрес из полей формы — без пустых значений. */
function go(form: HTMLFormElement, push: (u: string) => void) {
  const p = new URLSearchParams();
  for (const [k, v] of new FormData(form)) if (typeof v === "string" && v.trim()) p.set(k, v.trim());
  const qs = p.toString();
  push(`${form.getAttribute("action")}${qs ? `?${qs}` : ""}`);
}

/** Строка поиска: слова и город. Остальные фильтры при новом поиске сбрасываются. */
export function BoardSearch({ lang, f, action }: { lang: Locale; f: BoardFilter; action: string }) {
  const t = BT[lang];
  const router = useRouter();
  return (
    <form
      action={action}
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        go(e.currentTarget, router.push);
      }}
      className="flex flex-col gap-2 sm:flex-row"
    >
      <label className="relative flex-1">
        <span className="sr-only">{t.find}</span>
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
        <input key={f.q ?? ""} name="q" type="search" defaultValue={f.q ?? ""} placeholder={t.search} maxLength={80} className="field h-12 pl-11" enterKeyHint="search" />
      </label>
      <div className="flex gap-2">
        <select key={f.city ?? ""} name="city" defaultValue={f.city ?? ""} aria-label={t.city} onChange={(e) => go(e.currentTarget.form!, router.push)} className="field h-12 min-w-0 flex-1 sm:w-44 sm:flex-none">
          <option value="">{ALL_GEORGIA.label[lang]}</option>
          {CITIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label[lang]}
            </option>
          ))}
        </select>
        <button className="btn-dark h-12 px-6">{t.find}</button>
      </div>
    </form>
  );
}

/** Фильтры рубрики: на компьютере — колонка слева, на телефоне — раскрываются кнопкой. */
export function BoardFilters({ lang, f, action, active, reset }: { lang: Locale; f: BoardFilter; action: string; active: number; reset: string }) {
  const t = BT[lang];
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const sub = subOf(f.cat, f.sub);
  const job = f.cat === "jobs";
  const submit = () => ref.current && go(ref.current, router.push);
  const lab = "block text-[13.5px] font-semibold";
  const sel = "field mt-1.5 h-11";
  const check = (name: string, label: string, on?: boolean) => (
    <label className="flex cursor-pointer items-center gap-2.5 py-1.5 text-[14.5px]">
      <input type="checkbox" name={name} value="1" defaultChecked={!!on} onChange={submit} className="h-5 w-5 accent-[#1f6b4f]" />
      {label}
    </label>
  );
  const range = (label: string, a: string, b: string | null, va?: number, vb?: number) => (
    <fieldset>
      <legend className={lab}>{label}</legend>
      <div className="mt-1.5 flex gap-2">
        {a && <input name={a} inputMode="numeric" defaultValue={va ?? ""} placeholder={t.from} aria-label={`${label} ${t.from}`} className="field h-11 min-w-0" />}
        {b && <input name={b} inputMode="numeric" defaultValue={vb ?? ""} placeholder={t.to} aria-label={`${label} ${t.to}`} className="field h-11 min-w-0" />}
      </div>
    </fieldset>
  );
  return (
    <div>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="btn-ghost h-11 w-full lg:hidden">
        <SlidersHorizontal className="h-4 w-4" /> {t.filters}
        {active > 0 && <span className="rounded-full bg-brand px-2 py-0.5 text-[12px] text-white">{active}</span>}
      </button>
      <form
        // при смене рубрики или сброса — новые значения по умолчанию
        key={reset + JSON.stringify(f)}
        ref={ref}
        action={action}
        onSubmit={(e) => {
          e.preventDefault();
          setOpen(false);
          submit();
        }}
        className={`${open ? "mt-3 block" : "hidden"} space-y-4 rounded-2xl border border-line p-4 lg:mt-0 lg:block`}
      >
        {f.q && <input type="hidden" name="q" value={f.q} />}
        {f.city && <input type="hidden" name="city" value={f.city} />}
        {f.sort && <input type="hidden" name="sort" value={f.sort} />}
        {range(job ? t.fSalary : t.price, "min", "max", f.min, f.max)}
        {(sub?.attrs ?? [])
          .filter((a) => a.filter)
          .map((a) =>
            a.k === "year" ? (
              <div key={a.k}>{range(a.label[lang], "y1", "y2", f.yearMin, f.yearMax)}</div>
            ) : a.k === "mileage" ? (
              <div key={a.k}>{range(`${a.label[lang]}, ${a.unit![lang]}`, "", "km", undefined, f.mileageMax)}</div>
            ) : (
              <label key={a.k} className={lab}>
                {a.label[lang]}
                <select name={`a_${a.k}`} defaultValue={f.attrs?.[a.k] ?? ""} onChange={submit} className={sel}>
                  <option value="">{t.anyOne}</option>
                  {a.options!.map(([k, x]) => (
                    <option key={k} value={k}>
                      {x[lang]}
                    </option>
                  ))}
                </select>
              </label>
            ),
          )}
        {!job && !sub?.noCondition && (
          <label className={lab}>
            {t.condition}
            <select name="cond" defaultValue={f.cond ?? ""} onChange={submit} className={sel}>
              <option value="">{t.any}</option>
              <option value="new">{CONDITION.new[lang]}</option>
              <option value="used">{CONDITION.used[lang]}</option>
            </select>
          </label>
        )}
        <label className={lab}>
          {t.seller}
          <select name="seller" defaultValue={f.seller ?? ""} onChange={submit} className={sel}>
            <option value="">{t.anyOne}</option>
            <option value="private">{SELLER.private[lang]}</option>
            <option value="company">{SELLER.company[lang]}</option>
          </select>
        </label>
        {!job && (
          <div>
            {check("photo", t.photoOnly, f.photo)}
            {check("ship", t.shipOnly, f.ship)}
            {check("free", t.freeOnly, f.free)}
          </div>
        )}
        <div className="flex gap-2">
          <button className="btn-primary h-11 flex-1">{t.apply}</button>
          {active > 0 && (
            <button type="button" onClick={() => router.push(reset)} className="btn-ghost h-11 px-4">
              {t.reset}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

/** Порядок в ленте. */
export function BoardSort({ lang, value, hrefs }: { lang: Locale; value: string; hrefs: Record<string, string> }) {
  const t = BT[lang];
  const router = useRouter();
  return (
    <select value={value} aria-label={t.sort} onChange={(e) => router.push(hrefs[e.target.value])} className="field h-10 w-auto pr-8 text-[14px]">
      <option value="">{t.sortNew}</option>
      <option value="cheap">{t.sortCheap}</option>
      <option value="expensive">{t.sortExp}</option>
    </select>
  );
}
