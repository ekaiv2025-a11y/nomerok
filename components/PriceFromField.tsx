"use client";

import { CUR_SIGN, CURRENCIES, type Currency } from "@/lib/money";
import type { Locale } from "@/lib/i18n/config";

const LABEL = { ru: "Валюта", en: "Currency", ka: "ვალუტა" } as const;

/** «Цена от» с выбором валюты рядом: ₾ или $. */
export function PriceFromField({ defaultValue, cur, onCur, className, lang }: { defaultValue?: number | null; cur: Currency; onCur?: (c: Currency) => void; className: string; lang: Locale }) {
  return (
    <div className="flex gap-1.5">
      <input name="price_from" type="number" min={0} inputMode="numeric" defaultValue={defaultValue ?? ""} className={`${className} min-w-0 grow`} />
      <select
        name="price_currency"
        {...(onCur ? { value: cur, onChange: (e: React.ChangeEvent<HTMLSelectElement>) => onCur(e.target.value as Currency) } : { defaultValue: cur })}
        aria-label={LABEL[lang]}
        title={LABEL[lang]}
        className="field w-[60px] shrink-0 px-2 text-center"
      >
        {CURRENCIES.map((c) => (
          <option key={c} value={c}>
            {CUR_SIGN[c]}
          </option>
        ))}
      </select>
    </div>
  );
}
