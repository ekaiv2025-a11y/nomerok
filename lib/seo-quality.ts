/*
 * Какие анкеты отдавать поисковикам. Анкеты почти без своего текста (только имя, направление и телефон)
 * Google считает «малоценными страницами», а AdSense из-за большого их числа отказывает сайту.
 * Такие анкеты остаются на сайте и в каталоге, но получают noindex и не попадают в карту сайта.
 * Как только специалист допишет «о себе» / услуги или получит отзыв — анкета снова индексируется.
 */
const MIN_OWN_TEXT = 220; // символов своего текста: «о себе» + услуги

export function indexableProfile(m: { about?: string | null; services?: string | null; reviews?: number | null; demo?: boolean; away?: boolean }): boolean {
  if (m.demo || m.away) return false;
  if ((m.reviews ?? 0) > 0) return true;
  const own = (m.about ?? "").trim().length + (m.services ?? "").trim().length;
  return own >= MIN_OWN_TEXT;
}
