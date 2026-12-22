import "server-only";
import { listPublishedMasters } from "./db";
import type { Locale } from "./i18n/config";
import { localizeMasters } from "./translate-db";
import type { PublicMaster } from "./types";

/*
 * Каталог для публичных страниц: держим в памяти сервера минуту, чтобы соседние страницы
 * (и описание + сама страница) не ходили в базу каждый раз. Кабинету, боту и админке нужны свежие данные —
 * они по-прежнему берут listPublishedMasters напрямую.
 */
const TTL = 60_000;
const mem = new Map<Locale, { at: number; p: Promise<PublicMaster[]> }>();

export function publicCatalog(lang: Locale): Promise<PublicMaster[]> {
  const hit = mem.get(lang);
  if (hit && Date.now() - hit.at < TTL) return hit.p;
  // Анкеты и переводы загружаем одновременно, а не по очереди
  const p = Promise.all([listPublishedMasters(), localizeMasters([], lang).catch(() => [])]).then(([list]) => localizeMasters(list, lang));
  mem.set(lang, { at: Date.now(), p });
  // Ошибку не запоминаем
  p.catch(() => mem.get(lang)?.p === p && mem.delete(lang));
  return p;
}
