"use client";

import { curOf, toGel } from "@/lib/money";
import { Fragment, useCallback, useEffect, useMemo, useState, useRef } from "react";
import Link from "next/link";
import { Bell, ChevronLeft, List, Map as MapIcon } from "lucide-react";
import { CATEGORIES, categoryLabel, categoryPlural } from "@/lib/categories";
import { Map, type MapPoint } from "./map/Map";
import { getDict, href, type Locale } from "@/lib/i18n";
import type { PublicMaster } from "@/lib/types";
import { MasterCard } from "./MasterCard";
import { masterPoints } from "./map/master-point";
import { useRouter } from "next/navigation";
import { CITIES, cityIn, cityLabel, type CityScope } from "@/lib/cities";
import { cityUrl, serviceHref } from "@/lib/site-cats";
import { CityPick } from "./CityPick";
import { Check, FilterBlock, FilterSheet, FiltersButton, LT, Pills, SortPick, ViewToggle, filterInput, useView } from "./ListTools";
import { RequestBand } from "./RequestBand";
import { saveCity } from "./use-city";
import { SUBCATS, subcatLabel, subcatsOf } from "@/lib/subcats";
import { detectIntent } from "@/lib/search-intent";
import { correctQuery, fuzzyHas, norm, words } from "@/lib/fuzzy";
import { FREE_TEXT, H247_TEXT, freeDay, is247 } from "@/lib/slots";

const F = {
  ru: { when: "Когда", mode: "Где", atClient: "Приедет ко мне", atPlace: "У специалиста", online: "Онлайн", lang: "Говорит на языке", price: "Цена, ₾", from: "От", to: "До", extra: "Дополнительно", withPrice: "Указана цена", withReviews: "Есть отзывы", bonus: "Дают скидку или подарок", photos: "Есть фото работ", sortRnd: "По умолчанию", sortReviews: "Больше отзывов", sortCheap: "Дешевле", showMore: (n: number) => `Показать ещё ${n}`, services: "Все услуги", notify: "Сообщать о новых", all: "Специалисты" },
  en: { when: "When", mode: "Where", atClient: "Comes to me", atPlace: "At their place", online: "Online", lang: "Speaks", price: "Price, ₾", from: "From", to: "To", extra: "More", withPrice: "Price is listed", withReviews: "Has reviews", bonus: "Discount or gift", photos: "Has work photos", sortRnd: "Default", sortReviews: "Most reviews", sortCheap: "Cheapest", showMore: (n: number) => `Show ${n} more`, services: "All services", notify: "Notify me of new ones", all: "Specialists" },
  ka: { when: "როდის", mode: "სად", atClient: "ჩემთან მოვა", atPlace: "სპეციალისტთან", online: "ონლაინ", lang: "საუბრობს", price: "ფასი, ₾", from: "დან", to: "მდე", extra: "დამატებით", withPrice: "ფასი მითითებულია", withReviews: "აქვს შეფასებები", bonus: "ფასდაკლება ან საჩუქარი", photos: "აქვს ნამუშევრების ფოტო", sortRnd: "ნაგულისხმევი", sortReviews: "მეტი შეფასება", sortCheap: "ჯერ იაფი", showMore: (n: number) => `კიდევ ${n}`, services: "ყველა მომსახურება", notify: "შემატყობინეთ ახლებზე", all: "სპეციალისტები" },
} as const;
const LANG_OPTS: [string, Record<Locale, string>][] = [
  ["Грузинский", { ru: "Грузинский", en: "Georgian", ka: "ქართული" }],
  ["Русский", { ru: "Русский", en: "Russian", ka: "რუსული" }],
  ["Английский", { ru: "Английский", en: "English", ka: "ინგლისური" }],
  ["Украинский", { ru: "Украинский", en: "Ukrainian", ka: "უკრაინული" }],
  ["Турецкий", { ru: "Турецкий", en: "Turkish", ka: "თურქული" }],
];

const INTENT_HINT = { ru: "Похоже, вам нужен:", en: "Looks like you need:", ka: "როგორც ჩანს, გჭირდებათ:" } as const;

/**
 * Список специалистов — устроен так же, как список объявлений: слева направления и фильтры, справа строки.
 * pageCat, pageSub — открытое направление и его раздел; feed — лента под плитками «Услуг», без колонки слева.
 * Строка поиска и город — в шапке: она передаёт запрос сюда событием nm:catalog.
 */
export function Catalog({ masters: initial, lang, city, pageCat, pageSub, subPages = false, feed = false, group }: { /** облегчённые анкеты (slimMaster) выбранного города и направления */ masters: PublicMaster[]; lang: Locale; city: CityScope; pageCat?: string; pageSub?: string; /** у разделов направления есть свои страницы */ subPages?: boolean; feed?: boolean; /** группа направления: «Дом и ремонт» */ group?: { label: string; href: string } }) {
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
  const cat = pageCat ?? "all";
  const cityQ = city === "batumi" ? "" : `?city=${city}`;
  const [sub, setSub] = useState<string>(pageSub ?? "all");
  // На странице направления подразделы — ссылки на свои страницы (/services/<cat>/<sub>), их видят поисковики
  const subHref = (sb: string) => (pageCat ? `/${lang}/services/${pageCat}${sb === "all" ? "" : `/${sb}`}${cityQ}#masters` : null);
  const [q, setQ] = useState("");
  // ?q=… в адресе и строка поиска над страницей (SiteSearch) — один и тот же запрос
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("q");
    if (v) setQ(v.slice(0, 80));
    const on = (e: Event) => setQ(((e as CustomEvent<{ q?: string }>).detail?.q ?? "").slice(0, 80));
    window.addEventListener("nm:catalog", on);
    return () => window.removeEventListener("nm:catalog", on);
  }, []);
  const [fMode, setFMode] = useState("");
  const [fLangs, setFLangs] = useState<string[]>([]);
  const [fPrice, setFPrice] = useState(false);
  const [fMin, setFMin] = useState("");
  const [fMax, setFMax] = useState("");
  const [fReviews, setFReviews] = useState(false);
  const [fPhotos, setFPhotos] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [fBonus, setFBonus] = useState(false);
  const [fFree, setFFree] = useState(false);
  const [f247, setF247] = useState(false);
  // ?bonus=1 (строка «дают скидку или подарок») — сразу включаем фильтр
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("bonus") === "1") {
      setFBonus(true);
      document.getElementById("masters")?.scrollIntoView({ block: "start" });
    }
  }, []);
  const [sort, setSort] = useState("");
  const switchCity = (v: string) => {
    saveCity(v);
    router.push(cityUrl(window.location.href, v));
  };
  const [view, setView] = useView();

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
    const min = Number(fMin.replace(",", ".")) || 0;
    const max = Number(fMax.replace(",", ".")) || 0;
    // Запрос понятен по смыслу («течёт кран» → сантехник) — показываем специалистов этого направления
    const byIntent = (m: PublicMaster) =>
      intents.some((it) => (m.category === it.cat || (m.extra_categories ?? []).includes(it.cat)) && (!it.sub || subcatsOf(m, it.cat).includes(it.sub)));
    const match = (m: PublicMaster) => {
      if (fMode === "at_client" && !(m.work_mode === "at_client" || m.work_mode === "both")) return false;
      if (fMode === "at_place" && !(m.work_mode === "at_place" || m.work_mode === "both")) return false;
      if (fMode === "online" && m.work_mode !== "online") return false;
      if (fLangs.length && !fLangs.some((l) => (m.languages ?? []).includes(l))) return false;
      if (fPrice && lowest(m) == null) return false;
      if ((min || max) && (lowest(m) == null || lowest(m)! < (min || 0) || lowest(m)! > (max || 1e9))) return false;
      if (fReviews && !m.reviews) return false;
      if (fPhotos && !(m.portfolio ?? []).length) return false;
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
    const gel = (m: PublicMaster) => lowest(m) ?? 1e9;
    if (sort === "cheap") return { list: [...list].sort((a, b) => gel(a) - gel(b)), other };
    return { list, other };
  }, [masters, all, texts, city, cat, sub, q, intents, fMode, fLangs, fPrice, fMin, fMax, fReviews, fPhotos, fBonus, fFree, f247, sort]);
  const elsewhereList = CITIES.filter((c) => elsewhere[c.id]).sort((a, b) => elsewhere[b.id] - elsewhere[a.id]);
  const foundAll = filtered.length + Object.values(elsewhere).reduce((a, b) => a + b, 0);
  const needIndex = q.trim().length > 0 || filtered.length === 0;
  useEffect(() => {
    if (needIndex) loadIndex();
  }, [needIndex]); // eslint-disable-line react-hooks/exhaustive-deps
  const searching = needIndex && indexState !== "done" && filtered.length === 0;
  // Показываем порциями — страница не тянет сразу всех специалистов
  const PAGE = 18;
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => setLimit(PAGE), [cat, sub, q, fMode, fLangs, fPrice, fMin, fMax, fReviews, fPhotos, fBonus, fFree, f247, sort, city]);
  const shown = filtered.slice(0, limit);
  // Лента: следующая порция подгружается сама, когда кнопка «Показать ещё» показалась на экране
  const moreRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    const el = moreRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setLimit((l) => l + PAGE), { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [limit, filtered.length]);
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
  const active = [fMode, fLangs.length, fPrice, fMin || fMax, fReviews, fPhotos, fBonus, fFree, f247].filter(Boolean).length;
  const reset = () => (setFMode(""), setFLangs([]), setFPrice(false), setFMin(""), setFMax(""), setFReviews(false), setFPhotos(false), setFBonus(false), setFFree(false), setF247(false));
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

  const closeSheet = useCallback(() => setSheet(false), []);
  const alertHref = cat !== "all" ? `/api/tg-start?p=ca_${cat}_${city || "all"}` : null;
  const showMap = view === "map";
  const rows = view === "rows" && !feed;
  const aside = !feed;

  const langs = LANG_OPTS.filter(([v]) => fLangs.includes(v) || inCat.some((m) => (m.languages ?? []).includes(v)));

  // Одни и те же фильтры: колонкой слева на компьютере, на весь экран — на телефоне
  const filters = (
    <div className="space-y-6">
      {(freeCount > 0 || count247 > 0) && (
        <FilterBlock title={ft.when}>
          {freeCount > 0 && (
            <Check on={fFree} onChange={setFFree}>
              {FREE_TEXT[lang].filter} <span className="text-muted">{freeCount}</span>
            </Check>
          )}
          {count247 > 0 && (
            <Check on={f247} onChange={setF247}>
              {H247_TEXT[lang].filter} <span className="text-muted">{count247}</span>
            </Check>
          )}
        </FilterBlock>
      )}
      <FilterBlock title={ft.mode}>
        <Pills value={fMode} onPick={setFMode} options={[["", LT[lang].any], ["at_client", ft.atClient], ["at_place", ft.atPlace], ["online", ft.online]]} />
      </FilterBlock>
      <FilterBlock title={ft.price}>
        <div className="flex gap-1.5">
          <input inputMode="numeric" value={fMin} onChange={(e) => setFMin(e.target.value.replace(/[^\d.,]/g, "").slice(0, 7))} placeholder={ft.from} aria-label={`${ft.price} ${ft.from}`} className={filterInput} />
          <input inputMode="numeric" value={fMax} onChange={(e) => setFMax(e.target.value.replace(/[^\d.,]/g, "").slice(0, 7))} placeholder={ft.to} aria-label={`${ft.price} ${ft.to}`} className={filterInput} />
        </div>
      </FilterBlock>
      {langs.length > 0 && <FilterBlock title={ft.lang}>
        {langs.map(([v, l]) => (
          <Check key={v} on={fLangs.includes(v)} onChange={(on) => setFLangs((x) => (on ? [...x, v] : x.filter((y) => y !== v)))}>
            {l[lang]}
          </Check>
        ))}
      </FilterBlock>}
      <FilterBlock title={ft.extra}>
        <Check on={fReviews} onChange={setFReviews}>{ft.withReviews}</Check>
        <Check on={fPhotos} onChange={setFPhotos}>{ft.photos}</Check>
        <Check on={fPrice} onChange={setFPrice}>{ft.withPrice}</Check>
        {bonusCount > 0 && (
          <Check on={fBonus} onChange={setFBonus}>
            {ft.bonus} <span className="text-muted">{bonusCount}</span>
          </Check>
        )}
      </FilterBlock>
    </div>
  );
  const notify = alertHref && (
    <a href={alertHref} target="_blank" rel="noopener" className="inline-flex h-9 items-center gap-1.5 text-[14.5px] hover:text-brand">
      <Bell className="h-4 w-4" aria-hidden /> {ft.notify}
    </a>
  );
  const sorter = <SortPick lang={lang} value={sort} onPick={setSort} options={[["", ft.sortRnd], ["reviews", ft.sortReviews], ["cheap", ft.sortCheap]]} />;
  const subLink = (id: string, label: string, n?: number) => {
    const to = pageCat && subPages && id !== sub ? subHref(id) : null;
    const cls = `flex w-full justify-between gap-2 py-1 text-left hover:text-brand ${sub === id ? "font-bold" : ""}`;
    const body = (
      <>
        {label} {n ? <span className="font-normal text-muted">{n}</span> : null}
      </>
    );
    return to ? (
      <Link href={to} className={cls}>
        {body}
      </Link>
    ) : (
      <button type="button" onClick={() => setSub(sub === id ? "all" : id)} className={cls}>
        {body}
      </button>
    );
  };

  return (
    <section id="masters" className="mx-auto max-w-6xl scroll-mt-20 px-4 sm:px-6">
      <div className={aside ? "lg:grid lg:grid-cols-[264px_minmax(0,1fr)] lg:gap-8" : ""}>
        {aside && (
          <aside className="hidden lg:block">
            <nav className="mb-7 text-[15px]" aria-label={ft.services}>
              <Link href={serviceHref(lang, null, city)} className="-ml-5 flex items-center gap-1 py-1 hover:text-brand">
                <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden /> {ft.services}
              </Link>
              {group && (
                <Link href={group.href} className="-ml-5 flex items-center gap-1 py-1 hover:text-brand">
                  <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden /> {group.label}
                </Link>
              )}
              {pageCat && <p className={`py-1 ${sub === "all" ? "font-bold" : ""}`}>{sub === "all" ? categoryPlural(pageCat, lang) : subLink("all", categoryPlural(pageCat, lang))}</p>}
              {visibleSubs.length > 0 && (
                <ul className="pl-3.5 text-[14.5px]">
                  {visibleSubs.map((s) => (
                    <li key={s.id}>{subLink(s.id, s.label[lang], subCounts[s.id])}</li>
                  ))}
                </ul>
              )}
            </nav>
            {filters}
            {active > 0 && (
              <button type="button" onClick={reset} className="btn-ghost mt-6 h-11 w-full">
                {LT[lang].reset}
              </button>
            )}
          </aside>
        )}
        <div className="min-w-0">
          {feed && <h2 className="text-[22px] font-bold sm:text-[24px] lg:hidden">{ft.all}</h2>}
          {/* телефон: город и фильтры, разделы, порядок */}
          <div className="flex items-center justify-between gap-3 lg:hidden">
            <CityPick lang={lang} city={city} className="h-9 text-[14.5px]" />
            <FiltersButton lang={lang} active={active} onClick={() => setSheet(true)} />
          </div>
          {visibleSubs.length > 1 && (
            <div className="no-scrollbar -mx-4 mt-1.5 flex gap-1.5 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:hidden">
              <SubChip active={sub === "all"} onClick={() => setSub("all")} href={pageSub ? subHref("all") : null}>
                {t.all}
              </SubChip>
              {visibleSubs.map((s) => (
                <SubChip key={s.id} active={sub === s.id} onClick={() => setSub(s.id)} href={pageCat && subPages && s.id !== sub ? subHref(s.id) : null}>
                  {s.label[lang]}
                </SubChip>
              ))}
            </div>
          )}
          <div className="mb-3 mt-1.5 flex items-center justify-between gap-3 lg:mb-5 lg:mt-0">
            <div className="flex items-center gap-4">
              {!feed && <ViewToggle lang={lang} view={view} onView={setView} map={mapPoints.length > 0} />}
              {feed && <h2 className="hidden text-[24px] font-bold lg:block">{ft.all}</h2>}
              <span className={feed ? "lg:hidden" : ""}>{sorter}</span>
            </div>
            <div className="flex items-center gap-4">
              {feed && (
                <span className="hidden items-center gap-5 lg:flex">
                  {sorter}
                  <FiltersButton lang={lang} active={active} onClick={() => setSheet(true)} />
                </span>
              )}
              {mapPoints.length > 0 && !feed && (
                <button type="button" onClick={() => setView(showMap ? "rows" : "map")} className="inline-flex h-9 items-center gap-1.5 text-[14.5px] hover:text-brand lg:hidden">
                  {showMap ? <List className="h-4 w-4" aria-hidden /> : <MapIcon className="h-4 w-4" aria-hidden />} {showMap ? LT[lang].rows : LT[lang].map}
                </button>
              )}
              <span className="hidden sm:block">{notify}</span>
            </div>
          </div>
          {intents.some((it) => it.cat !== pageCat) && (
            <p className="mb-4 flex flex-wrap items-center gap-1.5 text-[14px] text-muted">
              {INTENT_HINT[lang]}
              {intents
                .filter((it) => it.cat !== pageCat)
                .map((it) => (
                  <Link key={it.cat + (it.sub ?? "")} href={serviceHref(lang, it.cat, city)} className="rounded-full bg-brand-soft px-3 py-1 font-semibold text-brand-dark hover:bg-[#d6eadf]">
                    {it.sub ? subcatLabel(it.cat, it.sub, lang) : categoryPlural(it.cat, lang)}
                  </Link>
                ))}
            </p>
          )}

          {showMap ? (
            mapPoints.length > 0 ? (
              <>
                <Map height={560} points={mapPoints} />
                <p className="mt-2 text-[13px] text-muted">{t.mapNote}</p>
              </>
            ) : (
              <div className="rounded-2xl bg-cream px-5 py-10 text-center text-[15px] text-muted">{t.mapEmpty}</div>
            )
          ) : filtered.length > 0 ? (
            <div className={`grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 ${rows ? "lg:grid-cols-1 lg:gap-y-8" : feed ? "lg:grid-cols-4" : ""}`}>
              {shown.map((m, i) => (
                <Fragment key={m.id}>
                  {/* заявка — после первых карточек: человек уже посмотрел, кто есть */}
                  {i === 12 && <RequestBand lang={lang} href={requestHref} className="col-span-full my-1" />}
                  <MasterCard m={m} lang={lang} row={rows} as={pageCat} />
                </Fragment>
              ))}
              {rest > 0 && (
                <button ref={moreRef} onClick={() => setLimit((l) => l + PAGE)} className="btn-ghost col-span-full h-12">
                  {ft.showMore(Math.min(rest, PAGE))}
                </button>
              )}
              {rest === 0 && cat !== "all" && filtered.length < 4 && <AlertCard lang={lang} cat={cat} city={city} />}
              {rest === 0 && (filtered.length <= 12 || filtered.length > 20) && <RequestBand lang={lang} href={requestHref} className="col-span-full mt-2" />}
            </div>
          ) : searching ? (
            <div className="rounded-2xl bg-cream px-5 py-10 text-center text-[15px] text-muted" role="status">
              {SEARCHING[lang]}
            </div>
          ) : (
            <div className="rounded-2xl bg-cream px-5 py-10 text-center">
              <p className="font-semibold">{masters.length === 0 ? t.emptyFirst : elsewhereList.length ? ELSE_T[lang].title(cityLabel(city, lang)) : t.emptyQuery}</p>
              {elsewhereList.length > 0 ? (
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  {elsewhereList.map((c) => (
                    <button key={c.id} type="button" onClick={() => switchCity(c.id)} className="rounded-full border border-line bg-white px-3.5 py-2 text-[14px] font-semibold hover:border-ink">
                      {c.label[lang]} <span className="font-normal text-muted">{elsewhere[c.id]}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="mx-auto mt-1 max-w-md text-[14px] text-muted">{t.emptyHint}</p>
              )}
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {active > 0 && (
                  <button type="button" onClick={reset} className="btn-ghost">
                    {LT[lang].reset}
                  </button>
                )}
                <Link href={requestHref} className="btn-primary">
                  {t.leaveRequest}
                </Link>
              </div>
              {cat !== "all" && (
                <div className="mx-auto mt-4 max-w-sm">
                  <AlertCard lang={lang} cat={cat} city={city} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      {sheet && (
        <FilterSheet
          lang={lang}
          onClose={closeSheet}
          onReset={active ? reset : undefined}
          submit={
            <button type="button" onClick={closeSheet} className="btn-primary h-12 w-full">
              {LT[lang].show(filtered.length)}
            </button>
          }
        >
          {filters}
        </FilterSheet>
      )}
    </section>
  );
}

/** Самая низкая цена специалиста в лари (курс примерный — только для порядка и фильтра). */
function lowest(m: PublicMaster): number | null {
  const n = m.price_from || Math.min(...(m.price_list ?? []).map((x) => x.from || Infinity));
  return Number.isFinite(n) ? toGel(n, curOf(m)) : null;
}

const SEARCHING = { ru: "Ищем…", en: "Searching…", ka: "ვეძებთ…" } as const;

const ALERT_T = {
  ru: { title: (w: string) => `🔔 Сообщить, когда появятся новые ${w}`, text: "Напишем в Telegram, как только опубликуем анкету. Отписаться — одной кнопкой." },
  en: { title: (w: string) => `🔔 Tell me when new ${w} appear`, text: "We'll message you in Telegram as soon as a new profile is published. Unsubscribe with one tap." },
  ka: { title: (w: string) => `🔔 შემატყობინეთ, როცა ახალი ${w} გამოჩნდება`, text: "Telegram-ში მოგწერთ, როგორც კი ახალი ანკეტა გამოქვეყნდება." },
} as const;

/** Мало специалистов в разделе — подписка в боте «напишите, когда появятся». */
function AlertCard({ lang, cat, city }: { lang: Locale; cat: string; city: CityScope }) {
  const w = `${categoryPlural(cat, lang).toLowerCase()}${city && city !== "all" ? ` ${cityIn(city, lang)}` : ""}`;
  return (
    <a href={`/api/tg-start?p=ca_${cat}_${city || "all"}`} target="_blank" rel="noopener" className="col-span-full flex flex-col justify-center rounded-2xl border border-[#229ED9]/30 bg-[#eef8fd] p-5 text-left transition hover:border-[#229ED9]">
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

function SubChip({ active, onClick, children, href: to }: { active: boolean; onClick: () => void; children: React.ReactNode; href?: string | null }) {
  const cls = `inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-xl px-3.5 text-[14px] transition-colors ${active ? "bg-ink text-white" : "bg-[#f1efe8] hover:bg-[#e6e3d8]"}`;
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
