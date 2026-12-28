"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { BoardIcon } from "@/components/board/BoardIcon";
import type { Locale } from "@/lib/i18n/config";
import { siteCats, type SiteCat } from "@/lib/site-cats";

const T = {
  ru: { title: "Категории", all: (x: string) => `Всё в категории «${x}»`, back: "Назад", close: "Закрыть" },
  en: { title: "Categories", all: (x: string) => `Everything in “${x}”`, back: "Back", close: "Close" },
  ka: { title: "კატეგორიები", all: (x: string) => `ყველაფერი: «${x}»`, back: "უკან", close: "დახურვა" },
} as const;

/** «Все категории». Компьютер: слева категории, справа их разделы. Телефон: список на весь экран, нажали — открылись разделы. */
export function CategoryMenu({ lang, city, onClose }: { lang: Locale; city: string; onClose: () => void }) {
  const t = T[lang];
  const cats = useMemo(() => siteCats(lang, city), [lang, city]);
  const [cur, setCur] = useState(cats[0].id);
  const [deep, setDeep] = useState<SiteCat | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [phone, setPhone] = useState(false);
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
    return () => (m.removeEventListener("change", sync), document.removeEventListener("keydown", esc));
  }, []);
  useEffect(() => {
    if (!phone) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [phone]);
  useEffect(() => {
    panel.current?.scrollTo({ top: 0 });
  }, [deep]);
  const active = cats.find((c) => c.id === cur)!;

  if (phone)
    return createPortal(
      <div role="dialog" aria-modal="true" aria-label={t.title} className="fixed inset-0 z-[70] flex flex-col bg-white">
        <div className="flex h-14 shrink-0 items-center gap-1 border-b border-line px-2">
          {deep ? (
            <button type="button" onClick={() => setDeep(null)} aria-label={t.back} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-cream">
              <ChevronLeft className="h-6 w-6" />
            </button>
          ) : (
            <span className="w-2" />
          )}
          <p className="min-w-0 flex-1 truncate text-[18px] font-bold">{deep ? deep.label : t.title}</p>
          <button type="button" onClick={onClose} aria-label={t.close} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-cream">
            <X className="h-6 w-6" />
          </button>
        </div>
        <div ref={panel} className="flex-1 overflow-y-auto overscroll-contain pb-10">
          {!deep ? (
            <ul>
              {cats.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => setDeep(c)} className="flex w-full items-center gap-3.5 border-b border-line px-4 py-3.5 text-left text-[16px] font-medium active:bg-cream">
                    <BoardIcon name={c.icon} className="h-6 w-6 shrink-0 text-brand" />
                    <span className="flex-1">{c.label}</span>
                    <ChevronRight className="h-5 w-5 text-muted" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <>
              <Link href={deep.href} onClick={onClose} className="block border-b border-line px-4 py-3.5 text-[16px] font-semibold text-brand active:bg-cream">
                {t.all(deep.label)}
              </Link>
              {deep.groups.map((g) => (
                <div key={g.label} className="px-4 pt-5">
                  <p className="text-[17px] font-bold">
                    {g.href ? (
                      <Link href={g.href} onClick={onClose} className="block py-1">
                        {g.label}
                      </Link>
                    ) : (
                      g.label
                    )}
                  </p>
                  <ul className="mt-0.5">
                    {g.items.map((i) => (
                      <li key={i.href}>
                        <Link href={i.href} onClick={onClose} className="block py-2.5 text-[16px] text-[#3a3935] active:text-brand">
                          {i.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </>
          )}
        </div>
      </div>,
      document.body,
    );
  return (
    <>
      <div className="fixed inset-0 -z-10 bg-black/30" onClick={onClose} aria-hidden />
      <div role="dialog" aria-label={t.title} className="absolute inset-x-0 top-full mt-2 grid max-h-[min(640px,72dvh)] grid-cols-[250px_1fr] overflow-hidden rounded-3xl bg-white shadow-[0_20px_50px_rgba(28,27,24,0.2)]">
        <ul className="overflow-y-auto border-r border-line py-3">
          {cats.map((c) => (
            <li key={c.id}>
              <Link href={c.href} onClick={onClose} onMouseEnter={() => setCur(c.id)} onFocus={() => setCur(c.id)} className={`flex items-center gap-3 px-5 py-2.5 text-[15px] font-medium ${cur === c.id ? "bg-brand-soft text-brand-dark" : "hover:bg-cream"}`}>
                <BoardIcon name={c.icon} className="h-5 w-5 shrink-0 text-brand" />
                <span className="flex-1">{c.label}</span>
                <ChevronRight className="h-4 w-4 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
        <div className="overflow-y-auto p-6">
          <Link href={active.href} onClick={onClose} className="text-[22px] font-bold hover:text-brand">
            {active.label}
          </Link>
          <div className="mt-4 columns-2 gap-8 lg:columns-3">
            {active.groups.map((g) => (
              <div key={g.label} className="mb-5 break-inside-avoid">
                <p className="text-[15px] font-bold">
                  {g.href ? (
                    <Link href={g.href} onClick={onClose} className="hover:text-brand">
                      {g.label}
                    </Link>
                  ) : (
                    g.label
                  )}
                </p>
                <ul className="mt-1.5 space-y-1.5">
                  {g.items.map((i) => (
                    <li key={i.href}>
                      <Link href={i.href} onClick={onClose} className="text-[14px] leading-snug text-[#3a3935] hover:text-brand">
                        {i.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
