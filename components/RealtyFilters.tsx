"use client";

import { DISTRICTS, KINDS } from "@/lib/realty";
import type { Locale } from "@/lib/i18n/config";
import { FilterColumn, FilterPhone, Radios, Range } from "./FilterForm";
import { Check, FilterBlock, LT, filterInput } from "./ListTools";

/** Фильтры недвижимости. Ключи — параметры адреса /realty. */
export type RealtyFilter = { city: string; deal?: string; rooms?: string; min?: number; max?: number; district?: string; kind?: string; area?: number; floor?: number; new?: boolean; reno?: boolean; am?: string; owner?: boolean; sort?: string };

const T = {
  ru: { who: "Кто разместил", all: "Все", owner: "Собственники", rooms: "Спальни", studio: "Студия", kind: "Тип", price: "Цена", area: "Площадь, м²", floor: "Этаж", district: "Район", from: "От", to: "До", more: "Дополнительно", isNew: "Новостройка", reno: "С ремонтом", am: "Важно", sea: "Вид на море", balcony: "Балкон", pets: "Можно с животными" },
  en: { who: "Posted by", all: "Anyone", owner: "Owners", rooms: "Bedrooms", studio: "Studio", kind: "Type", price: "Price", area: "Area, m²", floor: "Floor", district: "District", from: "From", to: "To", more: "More", isNew: "New building", reno: "Renovated", am: "Must have", sea: "Sea view", balcony: "Balcony", pets: "Pets allowed" },
  ka: { who: "ვინ განათავსა", all: "ყველა", owner: "მესაკუთრეები", rooms: "საძინებელი", studio: "სტუდიო", kind: "ტიპი", price: "ფასი", area: "ფართი, მ²", floor: "სართული", district: "რაიონი", from: "დან", to: "მდე", more: "დამატებით", isNew: "ახალი აშენებული", reno: "გარემონტებული", am: "მნიშვნელოვანია", sea: "ზღვის ხედი", balcony: "აივანი", pets: "ცხოველებით" },
} as const;

function Fields({ lang, f, auto }: { lang: Locale; f: RealtyFilter; auto?: () => void }) {
  const t = T[lang];
  const any = LT[lang].any;
  const districts = DISTRICTS[f.city] ?? [];
  return (
    <div className="space-y-6">
      {f.city !== "batumi" && <input type="hidden" name="city" value={f.city} />}
      {f.deal && <input type="hidden" name="deal" value={f.deal} />}
      {f.sort && <input type="hidden" name="sort" value={f.sort} />}
      <FilterBlock title={t.kind}>
        <Radios name="kind" value={f.kind ?? ""} auto={auto} options={[["", any], ...Object.entries(KINDS).map(([k, v]): [string, string] => [k, v[lang]])]} />
      </FilterBlock>
      <FilterBlock title={t.rooms}>
        <Radios name="rooms" value={f.rooms ?? ""} auto={auto} options={[["", any], ["0", t.studio], ["1", "1"], ["2", "2"], ["3", "3+"]]} />
      </FilterBlock>
      <Range title={t.price} from={t.from} to={t.to} a="min" b="max" va={f.min} vb={f.max} auto={auto} />
      <Range title={t.area} from={t.from} to={t.to} a="area" va={f.area} auto={auto} />
      <Range title={t.floor} from={t.from} to={t.to} a="floor" va={f.floor} auto={auto} />
      {districts.length > 0 && (
        <FilterBlock title={t.district}>
          <select name="district" defaultValue={f.district ?? ""} onChange={auto} aria-label={t.district} className={filterInput}>
            <option value="">{any}</option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </FilterBlock>
      )}
      <FilterBlock title={t.who}>
        <Radios name="owner" value={f.owner ? "1" : ""} auto={auto} options={[["", t.all], ["1", t.owner]]} />
      </FilterBlock>
      <FilterBlock title={t.am}>
        <Radios name="am" value={f.am ?? ""} auto={auto} options={[["", any], ["sea_view", t.sea], ["balcony", t.balcony], ["pets_ok", t.pets]]} />
      </FilterBlock>
      <FilterBlock title={t.more}>
        <div onChange={auto}>
          <Check name="new" on={!!f.new}>{t.isNew}</Check>
          <Check name="reno" on={!!f.reno}>{t.reno}</Check>
        </div>
      </FilterBlock>
    </div>
  );
}

type Props = { lang: Locale; f: RealtyFilter; action: string; reset: string; active: number };

export function RealtyFilters({ f, ...p }: Props) {
  return <FilterColumn {...p} k={JSON.stringify(f)} fields={(auto) => <Fields lang={p.lang} f={f} auto={auto} />} />;
}

export function RealtyFiltersPhone({ f, ...p }: Props) {
  return <FilterPhone {...p} k="" fields={() => <Fields lang={p.lang} f={f} />} />;
}
