"use client";

import { curOf, toGel } from "@/lib/money";
import { useEffect, useMemo, useState, useRef } from "react";
import Link from "next/link";
import { List, Map as MapIcon, Search, X } from "lucide-react";
import { CATEGORIES, categoryLabel, categoryPlural } from "@/lib/categories";
import { Map, type MapPoint } from "./map/Map";
import { getDict, href, type Locale } from "@/lib/i18n";
import type { PublicMaster } from "@/lib/types";
import { MasterCard } from "./MasterCard";
import { masterPoints } from "./map/master-point";
import { useRouter } from "next/navigation";
import { ALL_GEORGIA, CITIES, cityIn, cityLabel, type CityScope } from "@/lib/cities";
import { MapPin } from "lucide-react";
import { CategoryIcon } from "@/lib/category-icons";
import { SUBCATS, subcatLabel, subcatsOf } from "@/lib/subcats";
import { detectIntent } from "@/lib/search-intent";
import { correctQuery, fuzzyHas, norm, words } from "@/lib/fuzzy";
import { FREE_TEXT, H247_TEXT, freeDay, is247 } from "@/lib/slots";

const F = {
  ru: { where: "Где", any: "Любой формат", atClient: "Выезд к клиенту", atPlace: "Принимает у себя", online: "Онлайн", lang: "Любой язык", price: "С ценой", sort: "По умолчанию", reviews: "С отзывами", cheap: "Сначала дешевле", reset: "Сбросить", more: (n: number) => `Ещё ${n}`, less: "Свернуть", bonus: "С бонусом", showMore: (n: number) => `Показать ещё (${n})` },
  en: { where: "Where", any: "Any format", atClient: "Comes to you", atPlace: "At their place", online: "Online", lang: "Any language", price: "With price", sort: "Default", reviews: "With reviews", cheap: "Cheapest first", reset: "Reset", more: (n: number) => `${n} more`, less: "Show less", bonus: "With a bonus", showMore: (n: number) => `Show more (${n})` },
  ka: { where: "სად", any: "ნებისმიერი", atClient: "გამოძახებით", atPlace: "თავისთან", online: "ონლაინ", lang: "ნებისმიერი ენა", price: "ფასით", sort: "ნაგულისხმევი", reviews: "შეფასებებით", cheap: "ჯერ იაფი", reset: "გასუფთავება", more: (n: number) => `კიდევ ${n}`, less: "აკეცვა", bonus: "ბონუსით", showMore: (n: number) => `მეტის ნახვა (${n})` },
} as const;
const LANG_OPTS: [string, string][] = [["Грузинский", "ქართ. / KA"], ["Русский", "Рус. / RU"], ["Английский", "Eng / EN"], ["Украинский", "Укр. / UA"], ["Турецкий", "Türk / TR"]];

const INTENT_HINT = { ru: "Похоже, вам нужен:", en: "Looks like you need:", ka: "როგორც ჩანს, გჭირდებათ:" } as const;

/**
 * pageCat — каталог стоит на странице направления (/services/<cat>): оно выбрано сразу.
 * catPages — у каких направлений есть своя страница: чипы ведут на неё (отдельная страница с SEO-текстом), остальные фильтруют на месте.
 */
const IN_CAT_PH = { ru: "Имя, услуга или район", en: "Name, service or area", ka: "სახელი, მომსახურება ან უბანი" } as const;
const HERO_Q = { ru: (q: string) => `По запросу «${q}»`, en: (q: string) => `Results for “${q}”`, ka: (q: string) => `ძიება: „${q}“` } as const;
const HERO_LIST = { ru: (w: string) => `Все специалисты ${w}`, en: (w: string) => `All specialists ${w}`, ka: (w: string) => `ყველა სპეციალისტი ${w}` } as const;

export function Catalog({ masters: initial, cityCounts: serverCounts, lang, city, pageCat, pageSub, catPages = [], hero = false }: { /** облегчённые анкеты (slimMaster) выбранного города и направления */ masters: PublicMaster[]; /** сколько специалистов по городам, если переданы не все */ cityCounts?: Record<string, number>; lang: Locale; city: CityScope; pageCat?: string; pageSub?: string; catPages?: string[]; /** над каталогом новая шапка главной: поиск, город и направления уже там */ hero?: boolean }) {
  const t = getDict(lang).catalog;
  const router = useRouter();
  // Город: показываем специалистов выбранного города; в списке — Батуми и города, где уже кто-то есть
  // Страница кешируется на CDN, поэтому порядок перемешиваем у посетителя: бонусы первыми, внутри — случайно,
  // заполненные анкеты (стоят выше в ответе сервера) в среднем чуть выше. Решение владельца: «постоянный рандом».
  const [mix, setMix] = useState(0);
  useEffect(() => setMix(1), []);
  // Весь каталог с текстами анкет приходит отдельно — только когда он нужен (поиск, другое направление, «никого нет»)
  const [index, setIndex] = useState<{ m: PublicMaster; t: string }[] | null>(null);
  const [indexState, setIndexState] = useState<"idle" | "loading" | "done">("idle");
  const loadIndex = () => {
    if (indexState !== "idle") return;
    setIndexState("loading");
    fetch(`/api/catalog?lang=${lang}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.items?.length && setIndex(d.items))
      .catch(() => {})
      .finally(() => setIndexState("done"));
  };
  const all = useMemo(() => {
    if (!index) return initial;
    const have = new Set(initial.map((m) => m.id));
    return [...initial, ...index.map((x) => x.m).filter((m) => !have.has(m.id))];
  }, [initial, index]);
  const texts = useMemo(() => new globalThis.Map((index ?? []).map((x) => [x.m.id, x.t])), [index]);
  // Случайное число у анкеты постоянное: когда догрузились тексты, карточки не прыгают
  const luck = useRef<Record<string, number>>({});
  const masters = useMemo(() => {
    const list = all.filter((m) => city === "all" || (m.city ?? "batumi") === city);
    if (!mix) return list;
    const n = initial.length || 1;
    const rnd = (id: string) => (luck.current[id] ??= Math.random() * 120);
    return list
      .map((m, i) => ({ m, k: (Number(!!m.bonus) * 1000) - (i / n) * 40 + rnd(m.id) }))
      .sort((a, b) => b.k - a.k)
      .map((x) => x.m);
  }, [all, initial, city, mix]);
  const inPageCat = (m: PublicMaster) => !pageCat || m.category === pageCat || (m.extra_categories ?? []).includes(pageCat);
  const cityCounts = useMemo(() => {
    if (serverCounts) return serverCounts;
    const c: Record<string, number> = {};
    for (const m of all) if (inPageCat(m)) c[m.city ?? "batumi"] = (c[m.city ?? "batumi"] ?? 0) + 1;
    return c;
  }, [all, pageCat, serverCounts]); // eslint-disable-line react-hooks/exhaustive-deps
  const cities = CITIES.filter((c) => c.id === "batumi" || c.id === city || cityCounts[c.id]);
  // На главной можно выбрать всю Грузию (без ?city=); на страницах направлений — только город (без ?city= — Батуми)
  const home = !pageCat;
  const [cat, setCat] = useState<string>(pageCat ?? "all");
  // Главная: без ?city= — вся Грузия. Страницы направлений: без ?city= — Батуми, ?city=all — вся Грузия.
  const homeQ = city === "all" ? "" : `?city=${city}`;
  const cityQ = city === "batumi" ? "" : `?city=${city}`;
  // Вся Грузия: страницы направлений — по городам, поэтому на главной фильтруем на месте
  const pageHref = (c: string) => (c === "all" ? `/${lang}${homeQ}#masters` : catPages.includes(c) ? `/${lang}/services/${c}${cityQ}#masters` : null);
  // Ссылка вида nomerok.ge/ru?cat=plumber сразу открывает нужное направление (удобно для баннеров и чатов)
  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get("cat");
    if (c && CATEGORIES.some((x) => x.id === c)) {
      setCat(c);
      document.getElementById("masters")?.scrollIntoView({ block: "start" });
    }
  }, []);
  const [sub, setSub] = useState<string>(pageSub ?? "all");
  // На странице направления подразделы — ссылки на свои страницы (/services/<cat>/<sub>), их видят поисковики
  const subHref = (sb: string) => (pageCat ? `/${lang}/services/${pageCat}${sb === "all" ? "" : `/${sb}`}${cityQ}#masters` : null);
  const chooseCat = (c: string, sb = "all") => {
    setCat(c);
    setSub(sb);
    // На главной фильтр без своей страницы — запоминаем в адресе, чтобы не сбрасывался при обновлении
    if (!pageCat) {
      try {
        const u = new URL(window.location.href);
        if (c === "all") u.searchParams.delete("cat");
        else u.searchParams.set("cat", c);
        u.hash = "masters";
        window.history.replaceState(null, "", u.toString());
      } catch {}
    }
  };
  const [q, setQ] = useState("");
  // ?q=массаж — открываем каталог сразу с поиском (так же переносим поиск при смене города)
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("q");
    if (v) setQ(v.slice(0, 80));
  }, []);
  // Поиск и плитки направлений в шапке главной (HomeHero) передают запрос сюда без перезагрузки
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ q?: string; cat?: string }>).detail ?? {};
      if (d.cat) {
        setQ("");
        chooseCat(d.cat);
      } else if (d.q !== undefined) {
        chooseCat("all");
        setQ(d.q.slice(0, 80));
      }
    };
    window.addEventListener("nm:catalog", on);
    return () => window.removeEventListener("nm:catalog", on);
  });
  const [fMode, setFMode] = useState("");
  const [fLang, setFLang] = useState("");
  const [fPrice, setFPrice] = useState(false);
  const [fBonus, setFBonus] = useState(false);
  const [fFree, setFFree] = useState(false);
  const [f247, setF247] = useState(false);
  // ?bonus=1 (кнопка «Мастера с бонусом» на главной) — сразу включаем фильтр
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("bonus") === "1") {
      setFBonus(true);
      document.getElementById("masters")?.scrollIntoView({ block: "start" });
    }
  }, []);
  const [sort, setSort] = useState("");
  // Смена города: запоминаем выбор (главная потом откроется на нём) и переносим поиск и направление
  const switchCity = (v: string) => {
    try {
      document.cookie = `nm_city=${v}; path=/; max-age=31536000; samesite=lax`;
    } catch {}
    const sp = new URLSearchParams();
    if (home ? v !== "all" : v !== "batumi") sp.set("city", v);
    if (!pageCat && cat !== "all") sp.set("cat", cat);
    if (q.trim()) sp.set("q", q.trim());
    const qs = sp.toString() ? `?${sp}` : "";
    router.push(pageCat ? `/${lang}/services/${pageCat}${qs}#masters` : `/${lang}${qs}#masters`);
  };
  const [view, setView] = useState<"list" | "map">("list");

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const m of masters) for (const id of new Set([m.category, ...(m.extra_categories ?? [])])) c[id] = (c[id] ?? 0) + 1;
    return c;
  }, [masters]);

  // Сначала категории, где больше специалистов; «Другое» всегда в конце
  const visibleCats = CATEGORIES.filter((c) => counts[c.id]).sort((a, b) => (a.id === "other" ? 1 : b.id === "other" ? -1 : counts[b.id] - counts[a.id]));
  const [allCats, setAllCats] = useState(false);
  const TOP_CATS = 11;
  const shownCats = allCats || visibleCats.length <= TOP_CATS + 2 ? visibleCats : visibleCats.filter((c, i) => i < TOP_CATS || c.id === cat);
  const hiddenCats = visibleCats.length - shownCats.length;

  // Словарь для исправления опечаток: названия разделов и уточнений на трёх языках + слова из анкет
  const vocab = useMemo(() => {
    const set = new Set<string>();
    const add = (t: string) => words(t).forEach((w) => w.length >= 4 && set.add(w));
    for (const c of CATEGORIES) for (const l of ["ru", "ka", "en"] as Locale[]) add(categoryLabel(c.id, l));
    for (const [c, subs] of Object.entries(SUBCATS)) for (const sb of subs) for (const l of ["ru", "ka", "en"] as Locale[]) add(subcatLabel(c, sb.id, l));
    for (const m of all) add(`${m.name} ${texts.get(m.id) ?? m.summary ?? ""}`);
    return [...set];
  }, [all, texts]);
  // «репеьитор» → «репетиторы»: по исправленному запросу понимаем, кто нужен
  const fixedQ = useMemo(() => (q.trim().length >= 4 ? correctQuery(q, vocab) : q), [q, vocab]);
  const intents = useMemo(() => {
    const direct = detectIntent(q);
    return direct.length ? direct : detectIntent(fixedQ);
  }, [q, fixedQ]);
  const { list: filtered, other: elsewhere } = useMemo(() => {
    const query = q.trim().toLowerCase();
    // Запрос понятен по смыслу («течёт кран» → сантехник) — показываем специалистов этого направления
    const byIntent = (m: PublicMaster) =>
      intents.some((it) => (m.category === it.cat || (m.extra_categories ?? []).includes(it.cat)) && (!it.sub || subcatsOf(m, it.cat).includes(it.sub)));
    const match = (m: PublicMaster) => {
      if (fMode === "at_client" && !(m.work_mode === "at_client" || m.work_mode === "both")) return false;
      if (fMode === "at_place" && !(m.work_mode === "at_place" || m.work_mode === "both")) return false;
      if (fMode === "online" && m.work_mode !== "online") return false;
      if (fLang && !(m.languages ?? []).includes(fLang)) return false;
      if (fPrice && m.price_from == null) return false;
      if (fBonus && !m.bonus) return false;
      if (fFree && (m.away || freeDay(m.slots) !== "today")) return false;
      if (f247 && !is247(m.work_hours)) return false;
      if (cat !== "all" && m.category !== cat && !(m.extra_categories ?? []).includes(cat)) return false;
      if (cat !== "all" && sub !== "all" && !subcatsOf(m, cat).includes(sub)) return false;
      if (!query) return true;
      // Ищем по названию категории на всех трёх языках — человек может писать на любом
      const catNames = [m.category, ...(m.extra_categories ?? [])].flatMap((id) => ["ru", "ka", "en"].map((l) => categoryLabel(id, l as Locale))).join(" ");
      const subNames = [m.category, ...(m.extra_categories ?? [])].flatMap((c) => subcatsOf(m, c).flatMap((id) => (["ru", "ka", "en"] as Locale[]).map((l) => subcatLabel(c, id, l)))).join(" ");
      const hay = norm(`${m.name} ${texts.get(m.id) ?? m.summary ?? ""} ${catNames} ${subNames}`);
      if (byIntent(m)) return true;
      // каждое слово запроса — в анкете точно или с опечаткой
      const hayWords = words(hay);
      return norm(query).split(/\s+/).every((w) => fuzzyHas(hay, hayWords, w));
    };
    const list = masters.filter(match);
    // В других городах — чтобы не говорить «никого нет», если специалист есть, но не здесь
    const other: Record<string, number> = {};
    if (city !== "all" && (query || cat !== "all")) for (const m of all) if ((m.city ?? "batumi") !== city && match(m)) other[m.city ?? "batumi"] = (other[m.city ?? "batumi"] ?? 0) + 1;
    if (sort === "reviews") return { list: [...list].sort((a, b) => (b.reviews ?? 0) - (a.reviews ?? 0) || (b.rating ?? 0) - (a.rating ?? 0)), other };
    // разные валюты сравниваем по примерному курсу — только для порядка, числа не показываем
    const gel = (m: PublicMaster) => (m.price_from == null ? 1e9 : toGel(m.price_from, curOf(m)));
    if (sort === "cheap") return { list: [...list].sort((a, b) => gel(a) - gel(b)), other };
    return { list, other };
  }, [masters, all, texts, city, cat, sub, q, intents, fMode, fLang, fPrice, fBonus, fFree, f247, sort]);
  const elsewhereList = CITIES.filter((c) => elsewhere[c.id]).sort((a, b) => elsewhere[b.id] - elsewhere[a.id]);
  const foundAll = filtered.length + Object.values(elsewhere).reduce((a, b) => a + b, 0);
  const needIndex = q.trim().length > 0 || (!!pageCat && cat !== pageCat) || filtered.length === 0;
  useEffect(() => {
    if (needIndex) loadIndex();
  }, [needIndex]); // eslint-disable-line react-hooks/exhaustive-deps
  const searching = needIndex && indexState !== "done" && filtered.length === 0;
  // Показываем по 16 карточек — страница не тянет сразу всех специалистов
  const PAGE = hero ? 12 : 16;
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => setLimit(PAGE), [cat, sub, q, fMode, fLang, fPrice, fBonus, fFree, f247, sort, city]);
  const shown = filtered.slice(0, limit);
  // Лента: следующая порция подгружается сама, когда кнопка «Показать ещё» показалась на экране
  const moreRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    const el = moreRef.current;
    // на главной лента не бесконечная: ниже объявления, афиша, журнал и футер — до них нужно дойти
    if (hero || !el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setLimit((l) => l + PAGE), { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [limit, filtered.length, hero]);
  const rest = filtered.length - shown.length;
  // Запоминаем, что искали (через 1.5 с после ввода) — админ видит, каких специалистов не хватает
  useEffect(() => {
    const query = q.trim();
    if (query.length < 3 || indexState !== "done") return;
    const id = setTimeout(() => {
      fetch("/api/search-log", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ q: query, cat: intents[0]?.cat ?? null, found: filtered.length, foundAll, city }),
      }).catch(() => {});
    }, 1500);
    return () => clearTimeout(id);
  }, [q, indexState]); // eslint-disable-line react-hooks/exhaustive-deps
  const ft = F[lang];
  const anyFilter = !!(fMode || fLang || fPrice || fBonus || fFree || f247 || sort);
  const inCat = cat === "all" ? masters : masters.filter((m) => (m.category === cat || (m.extra_categories ?? []).includes(cat)) && (sub === "all" || subcatsOf(m, cat).includes(sub)));
  const freeCount = inCat.filter((m) => !m.away && freeDay(m.slots) === "today").length;
  const count247 = inCat.filter((m) => !m.away && is247(m.work_hours)).length;
  const bonusCount = inCat.filter((m) => m.bonus).length;

  // Уточнения внутри направления (например, «Красота» → парикмахер, маникюр…)
  const subCounts = useMemo(() => {
    const c: Record<string, number> = {};
    if (cat === "all" || !SUBCATS[cat]) return c;
    for (const m of masters) for (const s of subcatsOf(m, cat)) c[s] = (c[s] ?? 0) + 1;
    return c;
  }, [masters, cat]);
  const visibleSubs = cat !== "all" ? (SUBCATS[cat] ?? []).filter((s) => subCounts[s.id]) : [];

  const mapPoints: MapPoint[] = filtered
    .filter((m) => m.place_lat != null && m.place_lng != null && (m.work_mode === "at_place" || m.work_mode === "both"))
    .flatMap((m) => masterPoints(m, lang));
  const reqCat = cat !== "all" ? cat : intents[0]?.cat;
  const requestHref = href(
    lang,
    `/request?${new URLSearchParams({ ...(reqCat ? { category: reqCat } : {}), ...(city !== "all" ? { city } : {}), ...(q.trim().length > 2 ? { text: q.trim() } : {}) }).toString()}`,
  );

  return (
    <section id="masters" className={`mx-auto max-w-6xl px-4 sm:px-6 ${hero ? "scroll-mt-20" : ""}`}>
      {hero && (
        <h2 className="pt-2 text-[22px] font-bold sm:text-[26px]">
          {q.trim() ? HERO_Q[lang](q.trim()) : cat !== "all" ? `${categoryPlural(cat, lang)} ${cityIn(city, lang)}` : HERO_LIST[lang](cityIn(city, lang))}
        </h2>
      )}
      {/* В новой шапке поиск уже есть — здесь строка поиска появляется, когда запрос задан (чтобы уточнить или сбросить) */}
      {(!hero || q) && (
      <div className={`flex h-12 items-center rounded-full border-2 border-line bg-white pl-4 pr-1.5 focus-within:border-brand ${hero ? "mt-3" : ""}`}>
        <Search className="h-4 w-4 shrink-0 text-muted" aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={loadIndex}
          placeholder={pageCat ? IN_CAT_PH[lang] : t.searchPlaceholder}
          className="h-full min-w-0 flex-1 bg-transparent px-3 text-[16px] outline-none sm:text-[15px]"
          aria-label={t.searchAria}
        />
        {q && (
          <button onClick={() => setQ("")} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-cream" aria-label={t.clear}>
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      )}

      {intents.length > 0 && (
        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
          {INTENT_HINT[lang]}
          {intents.map((it) => (
            <button
              key={it.cat + (it.sub ?? "")}
              type="button"
              onClick={() => {
                setQ("");
                chooseCat(it.cat, it.sub ?? "all");
              }}
              className="rounded-full bg-brand-soft px-2.5 py-0.5 font-semibold text-brand-dark hover:bg-[#d6eadf]"
            >
              {it.sub ? subcatLabel(it.cat, it.sub, lang) : categoryLabel(it.cat, lang)}
            </button>
          ))}
        </p>
      )}

      {!hero && (home || cities.length > 1) && (
        <label className="mt-3 inline-flex h-10 items-center gap-2 rounded-full border border-line bg-white pl-3.5 pr-2 text-[14px] font-semibold">
          <MapPin className="h-4 w-4 text-brand" aria-hidden />
          <select
            value={city}
            onChange={(e) => switchCity(e.target.value)}
            className="h-full bg-transparent pr-1 outline-none"
            aria-label="City"
          >
            {(
              <option value="all">
                {ALL_GEORGIA.label[lang]} · {Object.values(cityCounts).reduce((a, b) => a + b, 0)}
              </option>
            )}
            {cities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label[lang]}
                {cityCounts[c.id] ? ` · ${cityCounts[c.id]}` : ""}
              </option>
            ))}
          </select>
        </label>
      )}

      {visibleCats.length > 1 && !pageCat && (!hero || cat !== "all") && (
        <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" style={{ scrollbarWidth: "none" }}>
          <Chip active={cat === "all"} onClick={() => chooseCat("all")} href={pageCat ? pageHref("all") : null}>
            <CategoryIcon id="all" className={ICO} />
            {t.all} · {masters.length}
          </Chip>
          {shownCats.map((c) => (
            <Chip key={c.id} active={cat === c.id} onClick={() => chooseCat(c.id)} href={c.id === pageCat ? null : pageHref(c.id)}>
              <CategoryIcon id={c.id} className={ICO} />
              {c.plural[lang]} <span className="opacity-60">{counts[c.id]}</span>
            </Chip>
          ))}
          {(hiddenCats > 0 || allCats) && visibleCats.length > TOP_CATS + 2 && (
            <button type="button" onClick={() => setAllCats((v) => !v)} className="h-9 shrink-0 whitespace-nowrap rounded-full px-3 text-[13px] font-semibold text-brand underline-offset-2 hover:underline">
              {allCats ? ft.less : ft.more(hiddenCats)}
            </button>
          )}
        </div>
      )}

      {visibleSubs.length > 1 && (
        <div className="-mx-4 mt-2.5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" style={{ scrollbarWidth: "none" }}>
          <SubChip active={sub === "all"} onClick={() => setSub("all")} href={pageSub ? subHref("all") : null}>
            {t.all}
          </SubChip>
          {visibleSubs.map((s) => (
            <SubChip key={s.id} active={sub === s.id} onClick={() => setSub(s.id)} href={pageCat && s.id !== sub ? subHref(s.id) : null}>
              {s.label[lang]} · {subCounts[s.id]}
            </SubChip>
          ))}
        </div>
      )}

      <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" style={{ scrollbarWidth: "none" }}>
        <select value={fMode} onChange={(e) => setFMode(e.target.value)} className={`h-9 rounded-full border bg-white px-3 text-[13px] outline-none ${fMode ? "border-brand text-brand-dark" : "border-line"}`} aria-label={ft.where}>
          <option value="">{ft.any}</option>
          <option value="at_client">{ft.atClient}</option>
          <option value="at_place">{ft.atPlace}</option>
          <option value="online">{ft.online}</option>
        </select>
        <select value={fLang} onChange={(e) => setFLang(e.target.value)} className={`h-9 rounded-full border bg-white px-3 text-[13px] outline-none ${fLang ? "border-brand text-brand-dark" : "border-line"}`}>
          <option value="">{ft.lang}</option>
          {LANG_OPTS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <button type="button" onClick={() => setFPrice((v) => !v)} className={`h-9 shrink-0 whitespace-nowrap rounded-full border px-3 text-[13px] ${fPrice ? "border-brand bg-brand-soft text-brand-dark" : "border-line bg-white"}`}>
          {fPrice ? "✓ " : ""}{ft.price}
        </button>
        {freeCount > 0 && (
          <button type="button" onClick={() => setFFree((v) => !v)} className={`h-9 shrink-0 whitespace-nowrap rounded-full border px-3 text-[13px] font-semibold ${fFree ? "border-brand bg-brand text-white" : "border-brand/40 bg-brand-soft text-brand-dark"}`}>
            {fFree ? "✓ " : "🟢 "}{FREE_TEXT[lang].filter} · {freeCount}
          </button>
        )}
        {count247 > 0 && (
          <button type="button" onClick={() => setF247((v) => !v)} className={`h-9 shrink-0 whitespace-nowrap rounded-full border px-3 text-[13px] font-semibold ${f247 ? "border-ink bg-ink text-white" : "border-line bg-white"}`}>
            {f247 ? "✓ " : "🌙 "}{H247_TEXT[lang].filter} · {count247}
          </button>
        )}
        {bonusCount > 0 && (
          <button type="button" onClick={() => setFBonus((v) => !v)} className={`h-9 shrink-0 whitespace-nowrap rounded-full border px-3 text-[13px] font-semibold ${fBonus ? "border-accent bg-[#fdf3dc] text-[#6b4f12]" : "border-[#f0d58a] bg-[#fffaf0] text-[#6b4f12]"}`}>
            {fBonus ? "✓ " : "🎁 "}{ft.bonus} · {bonusCount}
          </button>
        )}
        <select value={sort} onChange={(e) => setSort(e.target.value)} className={`h-9 rounded-full border bg-white px-3 text-[13px] outline-none ${sort ? "border-brand text-brand-dark" : "border-line"}`}>
          <option value="">↕ {ft.sort}</option>
          <option value="reviews">⭐ {ft.reviews}</option>
          <option value="cheap">₾ {ft.cheap}</option>
        </select>
        {anyFilter && (
          <button type="button" onClick={() => { setFMode(""); setFLang(""); setFPrice(false); setFBonus(false); setFFree(false); setF247(false); setSort(""); }} className="h-9 shrink-0 whitespace-nowrap px-2 text-[13px] text-muted underline">
            {ft.reset}
          </button>
        )}
      </div>

      <div className="mt-4 flex items-center gap-1 rounded-full bg-cream p-1 text-[13px] font-medium sm:w-fit">
        {(["list", "map"] as const).map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setView(v)}
            className={`flex h-8 flex-1 items-center justify-center gap-1.5 rounded-full px-4 sm:flex-none ${view === v ? "bg-white shadow-sm" : "text-muted hover:text-ink"}`}
          >
            {v === "list" ? <List className="h-4 w-4" /> : <MapIcon className="h-4 w-4" />}
            {v === "list" ? t.viewList : t.viewMap}
          </button>
        ))}
      </div>

      {view === "map" ? (
        <div className="mt-4">
          {mapPoints.length > 0 ? (
            <>
              <Map height={480} points={mapPoints} />
              <p className="mt-2 text-[13px] text-muted">{t.mapNote}</p>
            </>
          ) : (
            <div className="rounded-2xl border border-dashed border-line bg-cream px-5 py-10 text-center text-[15px] text-muted">{t.mapEmpty}</div>
          )}
        </div>
      ) : filtered.length > 0 ? (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {shown.map((m) => (
            <MasterCard key={m.id} m={m} lang={lang} />
          ))}
          {rest > 0 && (
            <button ref={moreRef} onClick={() => setLimit((l) => l + PAGE)} className="col-span-2 flex h-12 items-center justify-center rounded-2xl border border-line bg-white text-[15px] font-semibold transition hover:border-ink sm:col-span-3 lg:col-span-4">
              {F[lang].showMore(Math.min(rest, PAGE))} · {shown.length}/{filtered.length}
            </button>
          )}
          {rest === 0 && cat && filtered.length < 4 && <AlertCard lang={lang} cat={cat} city={city} />}
          {rest === 0 && <Link href={requestHref} className="col-span-2 flex flex-col justify-center rounded-2xl border border-dashed border-brand/40 bg-brand-soft p-5 sm:col-span-1 transition hover:border-brand">
            <p className="font-semibold text-brand-dark">{t.notFoundTitle}</p>
            <p className="mt-1 text-[14px] text-[#3d5a4c]">{t.notFoundText}</p>
            <span className="mt-3 text-[14px] font-semibold text-brand">{t.notFoundCta}</span>
          </Link>}
        </div>
      ) : searching ? (
        <div className="mt-6 rounded-2xl border border-dashed border-line bg-cream px-5 py-10 text-center text-[15px] text-muted" role="status">{SEARCHING[lang]}</div>
      ) : (
        <div className="mt-6 rounded-2xl border border-dashed border-line bg-cream px-5 py-10 text-center">
          <p className="font-semibold">{masters.length === 0 ? t.emptyFirst : elsewhereList.length ? ELSE_T[lang].title(cityLabel(city, lang)) : t.emptyQuery}</p>
          {elsewhereList.length > 0 ? (
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {elsewhereList.map((c) => (
                <button key={c.id} type="button" onClick={() => switchCity(c.id)} className="rounded-full border border-line bg-white px-3.5 py-2 text-[14px] font-semibold hover:border-ink">
                  {c.label[lang]} · {elsewhere[c.id]} →
                </button>
              ))}
            </div>
          ) : (
            <p className="mx-auto mt-1 max-w-md text-[14px] text-muted">{t.emptyHint}</p>
          )}
          <Link href={requestHref} className="btn-primary mt-5">
            {t.leaveRequest}
          </Link>
          {cat && (
            <div className="mx-auto mt-4 max-w-sm">
              <AlertCard lang={lang} cat={cat} city={city} />
            </div>
          )}
        </div>
      )}
    </section>
  );
}

const SEARCHING = { ru: "Ищем…", en: "Searching…", ka: "ვეძებთ…" } as const;

const ICO = "h-4 w-4 shrink-0 opacity-70";

const ALERT_T = {
  ru: { title: (w: string) => `🔔 Сообщить, когда появятся новые ${w}`, text: "Напишем в Telegram, как только опубликуем анкету. Отписаться — одной кнопкой." },
  en: { title: (w: string) => `🔔 Tell me when new ${w} appear`, text: "We'll message you in Telegram as soon as a new profile is published. Unsubscribe with one tap." },
  ka: { title: (w: string) => `🔔 შემატყობინეთ, როცა ახალი ${w} გამოჩნდება`, text: "Telegram-ში მოგწერთ, როგორც კი ახალი ანკეტა გამოქვეყნდება." },
} as const;

/** Мало специалистов в разделе — подписка в боте «напишите, когда появятся». */
function AlertCard({ lang, cat, city }: { lang: Locale; cat: string; city: CityScope }) {
  const w = `${categoryPlural(cat, lang).toLowerCase()}${city && city !== "all" ? ` ${cityIn(city, lang)}` : ""}`;
  return (
    <a href={`/api/tg-start?p=ca_${cat}_${city || "all"}`} target="_blank" rel="noopener" className="col-span-2 flex flex-col justify-center rounded-2xl border border-[#229ED9]/30 bg-[#eef8fd] p-5 text-left transition hover:border-[#229ED9] sm:col-span-1">
      <p className="font-semibold text-[#14608a]">{ALERT_T[lang].title(w)}</p>
      <p className="mt-1 text-[13.5px] text-[#3a5a6c]">{ALERT_T[lang].text}</p>
    </a>
  );
}

const ELSE_T = {
  ru: { title: (c: string) => `В городе ${c} по этому запросу пока никого нет — но есть в других городах:` },
  en: { title: (c: string) => `Nobody in ${c} for this search yet — but there are specialists in other cities:` },
  ka: { title: (c: string) => `${c}-ში ამ ძიებით ჯერ არავინაა — მაგრამ სხვა ქალაქებში არიან:` },
} as const;

function Chip({ active, onClick, children, href: to }: { active: boolean; onClick: () => void; children: React.ReactNode; href?: string | null }) {
  const cls = `inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-medium transition-colors ${
    active ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink"
  }`;
  // У направления есть своя страница — обычная ссылка (её видят и поисковики)
  if (to)
    return (
      <Link href={to} className={cls}>
        {children}
      </Link>
    );
  return (
    <button onClick={onClick} className={cls}>
      {children}
    </button>
  );
}

function SubChip({ active, onClick, children, href: to }: { active: boolean; onClick: () => void; children: React.ReactNode; href?: string | null }) {
  const cls = `inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium transition-colors ${active ? "bg-brand text-white" : "bg-brand-soft text-brand-dark hover:bg-[#d6eadf]"}`;
  if (to)
    return (
      <Link href={to} className={cls}>
        {children}
      </Link>
    );
  return (
    <button
      onClick={onClick}
      className={cls}
    >
      {children}
    </button>
  );
}
