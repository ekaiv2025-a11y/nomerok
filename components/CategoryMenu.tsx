"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, ChevronRight } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { siteCats, type SiteGroup } from "@/lib/site-cats";
import { CatArt } from "./CatArt";
import { CatTile } from "./CatTiles";

const T = {
  ru: { title: "Все категории", back: "Назад", more: (n: number) => `Ещё ${n}` },
  en: { title: "All categories", back: "Back", more: (n: number) => `${n} more` },
  ka: { title: "ყველა კატეგორია", back: "უკან", more: (n: number) => `კიდევ ${n}` },
} as const;
const SHOW = 5;

/** «Все категории». Компьютер: панель под шапкой — слева категории, справа их разделы. Телефон: экран с плитками по категориям. */
export function CategoryMenu({ lang, city, onClose }: { lang: Locale; city: string; onClose: () => void }) {
  const t = T[lang];
  const cats = useMemo(() => siteCats(lang, city), [lang, city]);
  const [cur, setCur] = useState(cats[0].id);
  const [phone, setPhone] = useState<boolean | null>(null);
  const right = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const m = window.matchMedia("(max-width: 767px)");
    const sync = () => setPhone(m.matches);
    sync();
    m.addEventListener("change", sync);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    document.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => {
      m.removeEventListener("change", sync);
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = "";
    };
  }, []);
  useEffect(() => {
    right.current?.scrollTo({ top: 0 });
  }, [cur]);
  // курсор идёт наискосок к разделам — соседнюю категорию по дороге не открываем
  const wait = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hover = (id: string) => {
    clearTimeout(wait.current);
    wait.current = setTimeout(() => setCur(id), 90);
  };
  useEffect(() => () => clearTimeout(wait.current), []);
  if (phone === null) return null;

  if (phone)
    return createPortal(
      <div role="dialog" aria-modal="true" aria-label={t.title} className="fixed inset-0 z-[70] flex flex-col bg-white">
        <div className="flex h-14 shrink-0 items-center px-1">
          <button type="button" onClick={onClose} aria-label={t.back} className="flex h-11 w-11 items-center justify-center rounded-full active:bg-cream">
            <ArrowLeft className="h-6 w-6" />
          </button>
          <p className="flex-1 pr-11 text-center text-[16px] font-semibold">{t.title}</p>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-2.5 pb-12">
          {cats.map((c) => (
            <section key={c.id} className="pt-5 first:pt-1">
              <Link href={c.href} onClick={onClose} className="flex min-h-11 items-center gap-2 px-1.5 text-[21px] font-bold">
                {c.label}
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand text-white">
                  <ArrowRight className="h-4 w-4" strokeWidth={2.5} aria-hidden />
                </span>
              </Link>
              <div className="mt-1 grid grid-cols-6 gap-1.5">
                {c.tiles.map((x, i) => (
                  <CatTile key={x.href} item={x} onClick={onClose} className={`h-[88px] ${(c.tiles.length === 5 && i > 2) || c.tiles.length < 3 || c.tiles.length === 4 ? "col-span-3" : "col-span-2"}`} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>,
      document.body,
    );
  const active = cats.find((c) => c.id === cur)!;
  return (
    <>
      <div className="fixed inset-0 -z-10 bg-black/35" onClick={onClose} aria-hidden />
      <div role="dialog" aria-label={t.title} className="absolute inset-x-0 top-full rounded-b-[36px] bg-white shadow-[0_24px_50px_rgba(28,27,24,0.18)]">
        <div className="mx-auto grid h-[min(640px,calc(100dvh-130px))] max-w-6xl grid-cols-[290px_1fr] gap-10 px-6 pb-8 pt-4 lg:grid-cols-[310px_1fr] lg:gap-14">
          <ul className="overflow-y-auto">
            {cats.map((c) => (
              <li key={c.id}>
                <button type="button" onMouseEnter={() => hover(c.id)} onFocus={() => setCur(c.id)} onClick={() => setCur(c.id)} aria-pressed={cur === c.id} className={`flex h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[15.5px] ${cur === c.id ? "bg-[#f1efe8]" : ""}`}>
                  <CatArt id={c.id} className="h-6 w-9 shrink-0" />
                  <span className="flex-1">{c.label}</span>
                  <ChevronRight className="h-4 w-4 text-muted" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <div ref={right} className="overflow-y-auto pr-2">
            <Head href={active.href} onClose={onClose} className="text-[26px] leading-tight">
              {active.label}
            </Head>
            <div key={active.id} className="mt-4 columns-2 gap-10 lg:columns-3">
              {active.groups.map((g) => (
                <Group key={g.label} g={g} more={t.more} onClose={onClose} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function Head({ href, onClose, className, children }: { href: string; onClose: () => void; className: string; children: React.ReactNode }) {
  return (
    <Link href={href} onClick={onClose} className={`inline-flex items-center gap-1 font-bold hover:text-brand ${className}`}>
      {children}
      <ChevronRight className="mt-0.5 h-[0.85em] w-[0.85em] shrink-0" strokeWidth={2.75} aria-hidden />
    </Link>
  );
}

function Group({ g, more, onClose }: { g: SiteGroup; more: (n: number) => string; onClose: () => void }) {
  const [all, setAll] = useState(false);
  const list = all || g.items.length <= SHOW + 1 ? g.items : g.items.slice(0, SHOW);
  return (
    <div className="mb-6 break-inside-avoid">
      {g.href ? (
        <Head href={g.href} onClose={onClose} className="text-[16px] leading-snug">
          {g.label}
        </Head>
      ) : (
        <p className="text-[16px] font-bold leading-snug">{g.label}</p>
      )}
      <ul className="mt-2">
        {list.map((i) => (
          <li key={i.href}>
            <Link href={i.href} onClick={onClose} className="block py-[5px] text-[14.5px] leading-snug hover:text-brand">
              {i.label}
            </Link>
          </li>
        ))}
        {list.length < g.items.length && (
          <li>
            <button type="button" onClick={() => setAll(true)} className="py-[5px] text-[14.5px] text-muted hover:text-brand">
              {more(g.items.length - list.length)}
            </button>
          </li>
        )}
      </ul>
    </div>
  );
}
