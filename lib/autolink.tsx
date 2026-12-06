import Link from "next/link";
import type { ReactNode } from "react";

/*
 * Ссылки прямо в тексте статей журнала.
 * 1) Ручные: [текст](/ru/guide/slug) или [текст](https://…) — пишет автор или бот новостей.
 * 2) Автоссылки по словарю: первое упоминание темы ведёт на статью или раздел каталога.
 *    Каждая цель — один раз на статью, всего не больше MAX_AUTO, на саму статью не ссылаемся.
 */
const MAX_AUTO = 5;
const W = "(?<![\\p{L}\\p{N}])"; // начало слова
const E = "(?![\\p{L}\\p{N}])"; // конец слова
const any = "\\p{L}*"; // окончания: котёл, котла, котлом…

/*
 * Правило: ссылка ставится только на понятную фразу, по которой ясно, куда она ведёт
 * («найти сантехника», «чистка кондиционера»), а не на отдельное слово вроде «Тбилиси» или «юрист».
 * batumi: true — статья только про Батуми, в статьях о других городах на неё не ссылаемся.
 */
type Rule = { re: RegExp; href: string; cat?: string; batumi?: boolean };
const r = (src: string, href: string, o: { cat?: string; batumi?: boolean } = {}): Rule => ({ re: new RegExp(`${W}(?:${src})${E}`, "iu"), href, ...o });
const G = (slug: string) => `/ru/guide/${slug}`;
const S = (cat: string) => `/ru/services/${cat}`;

// «найти / вызвать / нужен (хорошего) электрика», «электрик в Батуми»
const WANT = `(?:найти|найд${any}|ищ${any}|поиск${any}|вызвать|вызов${any}|вызыва${any}|заказать|нуж(?:ен|на|ны|но))(?: \\p{L}+)?`;
const TOWN = `(?:Батуми|Тбилиси|Кутаис${any}|Рустав${any}|Кобулет${any}|Зугдид${any})`;
const want = (stem: string, cat: string) => r(`${WANT} ${stem}|${stem} в ${TOWN}`, S(cat), { cat });

// Порядок важен: сначала длинные и точные фразы, потом общие
const RULES: Rule[] = [
  // статьи журнала
  r(`газов${any} кот(?:ёл|ел|л${any})`, G("gazovyy-kotel-zima-gruziya")),
  r(`чистк${any} кондиционер${any}`, G("chistka-kondicionera")),
  r(`генеральн${any} уборк${any}`, G("generalnaya-uborka-chek-list")),
  r(`(?:сн(?:ять|имать|имаете|имают)|аренд${any}) квартир${any}`, G("snyat-kvartiru-batumi-chek-list"), { batumi: true }),
  r(`грузинск${any} язык${any}`, G("gruzinskiy-yazyk-s-nulya")),
  r(`(?:оплат${any} коммунал${any}|коммуналк${any})`, G("kak-oplatit-kommunalku-gruziya")),
  r(`(?:пропал${any} свет|отключени${any} (?:света|электричества))`, G("propal-svet-batumi"), { batumi: true }),
  r(`(?:нет воды|отключени${any} воды)`, G("net-vody-batumi"), { batumi: true }),
  r(`(?:плесен${any}|сырост${any}) в квартир${any}`, G("plesen-v-kvartire-batumi"), { batumi: true }),
  r(`ремонт${any} (?:в )?новостро${any}`, G("remont-novostroyki-batumi"), { batumi: true }),
  r(`коворкинг${any} (?:в )?Батуми`, G("kovorkingi-batumi"), { batumi: true }),
  r(`ремонт${any} телефон${any}`, G("remont-telefonov-batumi"), { batumi: true }),
  r(`(?:выбрать|выбор${any}|найти|ищ${any}) репетитор${any}`, G("kak-vybrat-repetitora")),
  r(`(?:выбрать|выбор${any}|найти|ищ${any}) нян(?:я|ю|и|ей|ям|ями|ях|ь)`, G("kak-nayti-nyanyu-batumi"), { batumi: true }),
  r(`(?:выбрать|выбор${any}|найти|ищ${any}) психолог${any}`, G("kak-vybrat-psihologa")),
  r(`(?:срочно )?к ветеринар${any}`, G("kogda-srochno-k-veterinaru")),
  // разделы каталога — только фразы с намерением: «найти сантехника», «электрик в Тбилиси»
  want(`электрик${any}`, "electrician"),
  want(`сантехник${any}`, "plumber"),
  want(`(?:мастер${any} по кондиционер${any}|кондиционерщик${any})`, "aircon"),
  want(`(?:клинер${any}|уборщиц${any}|клининг${any})`, "cleaning"),
  want(`грузчик${any}`, "moving"),
  want(`(?:юрист${any}|адвокат${any})`, "lawyer"),
  want(`бухгалтер${any}`, "accountant"),
  want(`переводчик${any}`, "translator"),
  want(`(?:риелтор${any}|риэлтор${any})`, "realtor"),
  want(`фотограф${any}`, "photo"),
  want(`стоматолог${any}`, "dentist"),
  want(`массажист${any}`, "massage"),
  r(`(?:оставьте|оставить|разместите|разместить) заявк${any}`, "/ru/request"),
  r(`(?:полезн${any} телефон${any}|экстренн${any} номер${any})`, "/ru/phones"),
];

/** Все ручные ссылки [текст](/ru/…) из текстов статьи — для opts.reserved. */
export function manualHrefs(texts: string[]): string[] {
  const out: string[] = [];
  for (const t of texts) for (const m of t.matchAll(MD)) out.push(m[2].replace(/^https:\/\/(www\.)?nomerok\.ge/, "") || "/");
  return out;
}

const MD = /\[([^\]\n]{1,120})\]\(((?:\/[\w\-/?=&#.%]*)|(?:https:\/\/[^\s)]+))\)/g;
const linkCls = "font-medium text-brand underline decoration-brand/40 underline-offset-2 hover:decoration-brand";

export function makeLinker(selfHref: string, opts: { auto?: boolean; city?: string | null; reserved?: string[] } = {}) {
  // reserved — ручные ссылки статьи: на эти страницы автоссылку не ставим, чтобы не было двух ссылок на одно и то же
  const used = new Set<string>([selfHref, ...(opts.reserved ?? [])]);
  const city = opts.city ?? null;
  // статьи о Батуми не подсовываем в тексты про другие города; каталог — с фильтром по городу статьи
  const rules = RULES.filter((x) => !(x.batumi && city && city !== "batumi"));
  const hrefOf = (x: Rule) => (x.cat && city && city !== "batumi" ? `${x.href}?city=${city}` : x.href);
  let auto = opts.auto === false ? MAX_AUTO : 0;
  let key = 0;

  function autoLink(text: string): ReactNode[] {
    const out: ReactNode[] = [];
    let rest = text;
    while (rest && auto < MAX_AUTO) {
      // ищем самое раннее совпадение среди ещё не использованных целей
      let best: { i: number; len: number; href: string } | null = null;
      for (const rule of rules) {
        const href = hrefOf(rule);
        if (used.has(href)) continue;
        const m = rule.re.exec(rest);
        if (m && (best === null || m.index < best.i)) best = { i: m.index, len: m[0].length, href };
      }
      if (!best) break;
      if (best.i > 0) out.push(rest.slice(0, best.i));
      out.push(
        <Link key={`a${key++}`} href={best.href} className={linkCls}>
          {rest.slice(best.i, best.i + best.len)}
        </Link>,
      );
      used.add(best.href);
      auto++;
      rest = rest.slice(best.i + best.len);
    }
    if (rest) out.push(rest);
    return out;
  }

  /** Текст абзаца/пункта/совета → текст со ссылками. */
  return function linkify(text: string): ReactNode[] {
    const out: ReactNode[] = [];
    let last = 0;
    for (const m of text.matchAll(MD)) {
      const i = m.index ?? 0;
      if (i > last) out.push(...autoLink(text.slice(last, i)));
      const href = m[2].replace(/^https:\/\/(www\.)?nomerok\.ge/, "") || "/";
      used.add(href);
      out.push(
        href.startsWith("/") ? (
          <Link key={`m${key++}`} href={href} className={linkCls}>
            {m[1]}
          </Link>
        ) : (
          <a key={`m${key++}`} href={href} target="_blank" rel="noopener noreferrer nofollow" className={linkCls}>
            {m[1]}
          </a>
        ),
      );
      last = i + m[0].length;
    }
    if (last < text.length) out.push(...autoLink(text.slice(last)));
    return out;
  };
}
