import type { Article } from "./articles";
import { CATEGORIES } from "./categories";

/* Перекрёстные ссылки в журнале: город статьи и «Читайте также» по общим темам. */

const CITY_WORDS: [string, RegExp][] = [
  ["tbilisi", /tbilisi|тбилис/i],
  ["batumi", /batumi|батум/i],
  ["kutaisi", /kutaisi|кутаис/i],
  ["rustavi", /rustavi|рустав/i],
  ["kobuleti", /kobuleti|кобулет/i],
  ["zugdidi", /zugdidi|зугдид/i],
  ["poti", /\bpoti\b|-poti|поти\b/i],
  ["gori", /\bgori\b|-gori|\bгори\b/i],
  ["telavi", /telavi|телав/i],
  ["borjomi", /borjomi|боржом/i],
];

/** Город статьи: указан явно (автоновости) или угадывается по адресу/заголовку («…-batumi», «в Тбилиси»). */
export function articleCity(a: Pick<Article, "slug" | "title"> & { city?: string | null }): string | null {
  if (a.city) return a.city;
  for (const [id, re] of CITY_WORDS) if (re.test(a.slug) || re.test(a.title)) return id;
  return null;
}

const fresh = (a: Article) => {
  const days = (Date.now() - Date.parse(a.date)) / 86400_000;
  return days < 3 ? 2 : days < 14 ? 1 : 0;
};

// Слова, по которым статьи не «похожи» (есть почти в каждой)
const STOP = new Set(["сколько", "стоит", "стоят", "цены", "ценах", "батуми", "тбилиси", "грузии", "грузия", "грузию", "который", "которые", "можно", "нужно", "чтобы", "когда", "также", "очень", "более", "после", "перед", "через", "почему", "какой", "какие", "какая", "специалист", "специалиста", "специалисты", "мастер", "мастера", "услуги", "услуга", "выбрать", "найти", "nomerok", "сейчас", "своими", "всегда", "только", "стоимость"]);
const COMMON = "работа работы работе работу люди людей время места место можете сделать много часто лучше просто нужен нужна здесь будет этого такой своей своих всего вопрос ответ первый первые новый новые новая важно сначала правильно стоимость рассказываем рассказали разбираем".split(" ");
const STOP_STEM = new Set(COMMON.map((w) => w.slice(0, 6)));
/** Новостные рубрики: к статьям-советам их не подмешиваем. */
const NEWSY = new Set(["news", "events", "build"]);
const stemCache = new WeakMap<Article, Set<string>>();
/** Основы слов статьи (первые 6 букв слов от 5 букв): «поясницы» и «поясничный» совпадут. */
function stems(a: Article): Set<string> {
  const hit = stemCache.get(a);
  if (hit) return hit;
  const text = `${a.h1} ${a.title} ${a.description} ${a.lead}`.toLowerCase().replace(/ё/g, "е");
  const out = new Set((text.match(/[а-яa-z]{5,}/g) ?? []).filter((w) => !STOP.has(w)).map((w) => w.slice(0, 6)).filter((w) => !STOP_STEM.has(w)));
  stemCache.set(a, out);
  return out;
}
/** Близкие по смыслу направления: статья тренера ближе к статьям о здоровье, чем о стрижках. */
const AFFINITY: Record<string, string> = { fitness: "body", massage: "body", doctor: "body", dentist: "body", psychologist: "body", speech: "kids", nanny: "kids", tutor: "kids", languages: "kids", music: "kids" };
const groupOf = (cat: string) => AFFINITY[cat] ?? CATEGORIES.find((c) => c.id === cat)?.group;

/** «Похожие статьи»: общие слова в заголовке и описании, общие разделы каталога и их группа, тот же город, та же рубрика, свежесть. Новости одна за другой не идут — в подборке разные рубрики. */
export function relatedArticles(a: Article, all: Article[], n = 6): Article[] {
  const city = articleCity(a);
  const cats = new Set(a.cats ?? []);
  const groups = new Set((a.cats ?? []).map(groupOf).filter(Boolean));
  const words = stems(a);
  const scored = all
    // к статье-совету новости не подмешиваем: человек читает про спину, а не про продажи квартир
    .filter((x) => x.slug !== a.slug && (NEWSY.has(a.rubric ?? "") || !NEWSY.has(x.rubric ?? "")))
    .map((x) => {
      let s = 0;
      let shared = 0;
      for (const c of x.cats ?? []) if (cats.has(c)) shared++;
      s += Math.min(2, shared) * 2;
      if (!shared && (x.cats ?? []).some((c) => groups.has(groupOf(c)))) s += 1.5;
      let common = 0;
      for (const w of stems(x)) if (words.has(w)) common++;
      s += Math.min(4, common) * 1.5;
      const xc = articleCity(x);
      if (city && xc === city) s += 6;
      else if (city && xc && xc !== city) s -= 2; // статья про другой город — ниже
      if (x.rubric === a.rubric) s += 1.5;
      if (x.rubric === "news" && a.rubric !== "news") s -= 1.5; // к статье-совету новости — только если очень по теме
      if ((x.rubric === "news" || x.rubric === "events") && s > 1) s += fresh(x); // свежесть — только если по теме или городу
      if (x.cover) s += 0.5;
      return { x, s };
    })
    .sort((p, q) => q.s - p.s || q.x.date.localeCompare(p.x.date));
  // разнообразие: не больше 2 новостей и 3 статей одной рубрики
  const out: Article[] = [];
  const per: Record<string, number> = {};
  for (const { x } of scored) {
    const r = x.rubric ?? "home";
    if ((per[r] ?? 0) >= (r === "news" ? 2 : 3)) continue;
    per[r] = (per[r] ?? 0) + 1;
    out.push(x);
    if (out.length >= n) break;
  }
  return out;
}
