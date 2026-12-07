/*
 * Поиск с опечатками: «репеьитор» находит репетиторов, «сантехнек» — сантехников.
 * Сравниваем слова по «расстоянию» — сколько букв надо заменить, вставить, удалить или переставить местами.
 * Короткие слова (до 3 букв) — только точно, 4–6 букв — одна ошибка, 7 и больше — две.
 */

export const norm = (s: string) => s.toLowerCase().replace(/ё/g, "е");

export const words = (s: string) => norm(s).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1);

/** Сколько ошибок допускаем для слова такой длины */
export const tolerance = (len: number) => (len < 4 ? 0 : len < 7 ? 1 : 2);

/** Расстояние между словами (с перестановкой соседних букв); если больше max — возвращаем max + 1 */
export function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  if (a === b) return 0;
  let prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur.push(v);
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[b.length];
}

/** Похоже ли слово запроса на слово из текста — целиком или на его начало («репеьит» ≈ «репетиторы») */
export function close(q: string, w: string): boolean {
  const t = tolerance(q.length);
  if (!t) return false;
  if (distance(q, w, t) <= t) return true;
  // сравнение с началом слова — только для запросов от 5 букв, иначе «крот» совпадёт с «кровать»
  if (w.length <= q.length || q.length < 5) return false;
  // начало слова той же длины (и на букву длиннее/короче — если ошиблись пропуском или лишней буквой)
  for (const L of [q.length, q.length + 1, q.length - 1]) if (L >= 4 && L <= w.length && distance(q, w.slice(0, L), t) <= t) return true;
  return false;
}

/** Есть ли слово запроса в тексте: точно (как часть) или с опечаткой */
export function fuzzyHas(text: string, textWords: string[], q: string): boolean {
  if (text.includes(q)) return true;
  return tolerance(q.length) > 0 && textWords.some((w) => close(q, w));
}

/**
 * Исправляет опечатки в запросе по словарю (названия разделов, тексты анкет):
 * «репеьитор» → «репетиторы». Слова, которые и так встречаются, не трогаем.
 */
export function correctQuery(query: string, vocab: string[]): string {
  const qs = words(query);
  if (!qs.length) return query;
  const out = qs.map((q) => {
    if (q.length < 4 || vocab.some((v) => v.includes(q))) return q;
    const t = tolerance(q.length);
    let best: string | null = null;
    let bestD = t + 1;
    for (const v of vocab) {
      if (Math.abs(v.length - q.length) > t + 6) continue;
      const d = Math.min(distance(q, v, t), v.length > q.length && q.length >= 5 ? distance(q, v.slice(0, q.length), t) : t + 1);
      if (d < bestD) {
        bestD = d;
        best = v;
        if (d === 1 && t === 1) break;
      }
    }
    return best ?? q;
  });
  return out.join(" ");
}
