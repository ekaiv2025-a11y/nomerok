/* Валюта цены специалиста: лари или доллары. Одна валюта на всю анкету (и «цена от», и прайс). */
export const CURRENCIES = ["GEL", "USD"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const curOf = (m: { price_currency?: string | null } | null | undefined): Currency => (m?.price_currency === "USD" ? "USD" : "GEL");

/** «100 ₾» или «$100» */
export const money = (n: number, cur: Currency = "GEL") => (cur === "USD" ? `$${n}` : `${n} ₾`);

export const CUR_SIGN: Record<Currency, string> = { GEL: "₾", USD: "$" };

/** Только для сортировки «сначала дешевле»: примерный курс, на сайте эти числа не показываются. */
export const toGel = (n: number, cur: Currency) => (cur === "USD" ? n * 2.7 : n);
