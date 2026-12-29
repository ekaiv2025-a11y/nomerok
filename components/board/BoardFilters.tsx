"use client";

import { CONDITION, SELLER, subOf, type BoardFilter } from "@/lib/board";
import { BT } from "@/lib/board-text";
import type { Locale } from "@/lib/i18n/config";
import { FilterColumn, FilterPhone, Radios, Range } from "../FilterForm";
import { Check, FilterBlock, LT, filterInput } from "../ListTools";

type Props = { lang: Locale; f: BoardFilter; action: string; reset: string; active: number };

/** Поля фильтров. auto — применять сразу (колонка на компьютере); на телефоне — по кнопке «Показать». */
function Fields({ lang, f, auto }: { lang: Locale; f: BoardFilter; auto?: () => void }) {
  const t = BT[lang];
  const sub = subOf(f.cat, f.sub);
  const job = f.cat === "jobs";
  const radio = (name: string, value: string, options: [string, string][]) => <Radios name={name} value={value} options={options} auto={auto} />;
  const range = (title: string, a: string, b: string, va?: number, vb?: number) => <Range title={title} from={t.from} to={t.to} a={a || undefined} b={b} va={va} vb={vb} auto={auto} />;
  return (
    <div className="space-y-6">
      {f.q && <input type="hidden" name="q" value={f.q} />}
      {f.city && <input type="hidden" name="city" value={f.city} />}
      {f.sort && <input type="hidden" name="sort" value={f.sort} />}
      {(sub?.attrs ?? [])
        .filter((a) => a.filter)
        .map((a) =>
          a.k === "year" ? (
            <div key={a.k}>{range(a.label[lang], "y1", "y2", f.yearMin, f.yearMax)}</div>
          ) : a.k === "mileage" ? (
            <div key={a.k}>{range(`${a.label[lang]}, ${a.unit![lang]}`, "", "km", undefined, f.mileageMax)}</div>
          ) : (
            <FilterBlock key={a.k} title={a.label[lang]}>
              {a.options!.length <= 4 ? (
                radio(`a_${a.k}`, f.attrs?.[a.k] ?? "", [["", LT[lang].any], ...a.options!.map(([k, x]): [string, string] => [k, x[lang]])])
              ) : (
                <select name={`a_${a.k}`} defaultValue={f.attrs?.[a.k] ?? ""} onChange={auto} aria-label={a.label[lang]} className={filterInput}>
                  <option value="">{LT[lang].any}</option>
                  {a.options!.map(([k, x]) => (
                    <option key={k} value={k}>
                      {x[lang]}
                    </option>
                  ))}
                </select>
              )}
            </FilterBlock>
          ),
        )}
      {!job && !sub?.noCondition && <FilterBlock title={t.condition}>{radio("cond", f.cond ?? "", [["", t.any], ["new", CONDITION.new[lang]], ["used", CONDITION.used[lang]]])}</FilterBlock>}
      {range(job ? t.fSalary : t.price, "min", "max", f.min, f.max)}
      <FilterBlock title={t.seller}>{radio("seller", f.seller ?? "", [["", t.anyOne], ["private", SELLER.private[lang]], ["company", SELLER.company[lang]]])}</FilterBlock>
      {!job && (
        <div onChange={auto}>
          <Check name="photo" on={!!f.photo}>{t.photoOnly}</Check>
          <Check name="ship" on={!!f.ship}>{t.shipOnly}</Check>
          <Check name="free" on={!!f.free}>{t.freeOnly}</Check>
        </div>
      )}
    </div>
  );
}

/** Колонка слева на компьютере: выбор применяется сразу. */
export function BoardFilters({ f, ...p }: Props) {
  return <FilterColumn {...p} k={JSON.stringify(f)} fields={(auto) => <Fields lang={p.lang} f={f} auto={auto} />} />;
}

/** Телефон: кнопка «Фильтры» и экран с ними. */
export function BoardFiltersPhone({ f, ...p }: Props) {
  return <FilterPhone {...p} k="" fields={() => <Fields lang={p.lang} f={f} />} />;
}
