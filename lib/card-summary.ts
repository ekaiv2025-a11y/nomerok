/*
 * Короткое «чем занимается» для карточки каталога: 2–3 услуги из анкеты без цен и эмодзи.
 * Если услуги написаны сплошным текстом — первая фраза.
 */
const PRICE = /\s*(?:[—–\-:]\s*)?(?:от\s*)?\(?\s*(?:от\s*)?\d[\d\s.,]*\s*(?:₾|лари|лар|л\b|gel|lari|\$|usd|€)[^,;)]*\)?/gi;
const EMOJI = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu;

function clean(s: string): string {
  return s
    .replace(EMOJI, " ")
    .replace(PRICE, "")
    .replace(/\(\s*\)/g, "")
    .replace(/^[\s•·\-–—*✓✔︎\d.)]+/, "")
    .replace(/\s+([,;])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .replace(/[\s,;:.—–-]+$/, "")
    .trim();
}

/** КАПС из прайсов («СПИНА + ШВЗ») — в обычный регистр, иначе карточка «кричит». */
function calm(l: string): string {
  const letters = l.replace(/[^A-Za-zА-Яа-яЁё]/g, "");
  return letters.length >= 6 && letters === letters.toUpperCase() ? l.charAt(0) + l.slice(1).toLowerCase() : l;
}

/** Обрывки прайса и рекламные фразы, которые в карточке выглядят мусором: «Мин», «Ч;1, 5ч;2ч», «+ лет опыта», «Устали от…?» */
const junk = (l: string) =>
  /\?$/.test(l) ||
  /^\+/.test(l) ||
  /лет опыта|опыт работы|прайс|price list|выберите то/i.test(l) ||
  /\d\s*;|;\s*\d/.test(l) ||
  /^(мин|минут[аы]?|ч|час[аов]*)$/i.test(l) ||
  !/[A-Za-zА-Яа-яЁё\u10D0-\u10FF]{3,}/.test(l);

export function cardSummary(services: string, about = ""): string {
  const lines = (services || "")
    .split(/\n+/)
    .map(clean)
    .map(calm)
    .filter((l) => l.length >= 3 && !junk(l) && !/[:：]$/.test(l) && !/адрес|жду вас|записат|запись|пишите|звоните|whatsapp|telegram|instagram|https?:/i.test(l) && !/^(мои услуги|услуги|оказываю услуги|прайс|цены)$/i.test(l));
  const short = lines.filter((l) => l.length <= 60);
  if (short.length >= 2) return short.slice(0, 3).join(" · ");
  const text = clean((lines.join(". ") || clean(about)).replace(/^(мои услуги|оказываю услуги|услуги)\s*:\s*/i, ""));
  const first = text.split(/(?<=[^\sА-ЯЁа-яё]{0}[а-яёa-z]{3,}[.!?])\s+(?=[А-ЯЁA-Z])/)[0] ?? "";
  return first.length > 140 ? first.slice(0, 137).replace(/\s+\S*$/, "") + "…" : first;
}
