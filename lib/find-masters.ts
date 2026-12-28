import "server-only";
import { slimMaster, searchText } from "./catalog-slim";
import { CATEGORIES, categoryLabel } from "./categories";
import { inScope, type CityScope } from "./cities";
import { correctQuery, fuzzyHas, norm, words } from "./fuzzy";
import type { Locale } from "./i18n/config";
import { publicCatalog } from "./public-catalog";
import { detectIntent } from "./search-intent";
import { SUBCATS, subcatLabel, subcatsOf } from "./subcats";
import type { PublicMaster } from "./types";

const LANGS: Locale[] = ["ru", "ka", "en"];

/** Специалисты по запросу — те же правила, что в каталоге: смысл («течёт кран»), опечатки, слова из анкеты. */
export async function findMasters(q: string, lang: Locale, city: CityScope): Promise<{ list: PublicMaster[]; cat: string | null; elsewhere: number }> {
  const all = (await publicCatalog(lang).catch(() => [])).filter((m) => !m.demo);
  const query = q.trim();
  if (query.length < 2) return { list: [], cat: null, elsewhere: 0 };
  let intents = detectIntent(query);
  if (!intents.length && query.length >= 4) {
    const vocab = new Set<string>();
    const add = (t: string) => words(t).forEach((w) => w.length >= 4 && vocab.add(w));
    for (const c of CATEGORIES) for (const l of LANGS) add(categoryLabel(c.id, l));
    for (const [c, subs] of Object.entries(SUBCATS)) for (const s of subs) for (const l of LANGS) add(subcatLabel(c, s.id, l));
    intents = detectIntent(correctQuery(query, [...vocab]));
  }
  const cats = (m: PublicMaster) => [m.category, ...(m.extra_categories ?? [])];
  const byIntent = (m: PublicMaster) => intents.some((it) => cats(m).includes(it.cat) && (!it.sub || subcatsOf(m, it.cat).includes(it.sub)));
  const match = (m: PublicMaster) => {
    if (byIntent(m)) return true;
    const names = cats(m).flatMap((c) => LANGS.map((l) => categoryLabel(c, l))).join(" ");
    const subs = cats(m).flatMap((c) => subcatsOf(m, c).flatMap((s) => LANGS.map((l) => subcatLabel(c, s, l)))).join(" ");
    const hay = norm(`${m.name} ${searchText(m)} ${names} ${subs}`);
    const hw = words(hay);
    return norm(query).split(/\s+/).every((w) => fuzzyHas(hay, hw, w));
  };
  const found = all.filter(match);
  const here = found.filter((m) => inScope(m.city, city));
  // сначала — подходящие по смыслу запроса, потом те, у кого слово просто встретилось в анкете
  here.sort((a, b) => Number(byIntent(b)) - Number(byIntent(a)));
  return { list: here.map(slimMaster), cat: intents[0]?.cat ?? null, elsewhere: found.length - here.length };
}
