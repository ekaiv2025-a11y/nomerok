import Link from "next/link";
import { Fragment } from "react";
import { href, type Locale } from "@/lib/i18n";
import { LEGAL_LINKS } from "@/lib/legal-text";

type Sec = { h: string; p?: string[]; li?: string[] };

/** Адреса Google и рекламных сетей в тексте — ссылками. */
function withLinks(text: string) {
  const keys = Object.keys(LEGAL_LINKS).sort((a, b) => b.length - a.length);
  const re = new RegExp(`(${keys.map((k) => k.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")).join("|")})`, "g");
  return text.split(re).map((part, i) =>
    LEGAL_LINKS[part] ? (
      <a key={i} href={LEGAL_LINKS[part]} target="_blank" rel="noopener noreferrer" className="text-brand underline">
        {part}
      </a>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

const MORE = {
  ru: { contacts: "Написать нам", rules: "Правила сайта", privacy: "Конфиденциальность и cookie", about: "О проекте" },
  en: { contacts: "Contact us", rules: "Site rules", privacy: "Privacy & cookies", about: "About" },
  ka: { contacts: "დაგვიკავშირდით", rules: "საიტის წესები", privacy: "კონფიდენციალურობა", about: "პროექტის შესახებ" },
} as const;

/** Страница-документ: «О проекте», «Политика конфиденциальности». */
export function LegalDoc({ lang, doc, self }: { lang: Locale; doc: { title: string; updated: string; intro: string; sections: Sec[] }; self: "/privacy" | "/about" }) {
  const t = MORE[lang];
  return (
    <div className="prose-page mx-auto max-w-2xl px-4 py-8 sm:py-12">
      <h1 className="text-[26px] font-bold sm:text-[32px]">{doc.title}</h1>
      <p className="mt-1 text-[13px] text-muted">{doc.updated}</p>
      <p className="mt-4">{doc.intro}</p>
      {doc.sections.map((s, i) => (
        <section key={i}>
          <h2>{s.h}</h2>
          {s.p?.map((x, j) => <p key={j}>{withLinks(x)}</p>)}
          {s.li && <ul>{s.li.map((x, j) => <li key={j}>{withLinks(x)}</li>)}</ul>}
        </section>
      ))}
      <div className="mt-8 flex flex-wrap gap-2">
        <Link href={href(lang, "/contacts")} className="btn-primary">{t.contacts}</Link>
        <Link href={href(lang, self === "/privacy" ? "/about" : "/privacy")} className="btn-ghost">{self === "/privacy" ? t.about : t.privacy}</Link>
        <Link href={href(lang, "/rules")} className="btn-ghost">{t.rules}</Link>
      </div>
    </div>
  );
}

export const LEGAL_NAV = MORE;
