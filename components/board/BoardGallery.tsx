"use client";

/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Img } from "../Img";

/** Фото объявления: лента со свайпом, миниатюры, просмотр на весь экран. */
export function BoardGallery({ photos, title }: { photos: string[]; title: string }) {
  const [n, setN] = useState(0);
  const [full, setFull] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  const touch = useRef<number | null>(null);
  const many = photos.length > 1;
  const show = useCallback(
    (k: number) => {
      const next = (k + photos.length) % photos.length;
      setN(next);
      const el = strip.current;
      el?.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
    },
    [photos.length],
  );
  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFull(false);
      if (e.key === "ArrowRight" && many) show(n + 1);
      if (e.key === "ArrowLeft" && many) show(n - 1);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [full, many, n, show]);
  const arrow = (dir: 1 | -1, cls: string) => (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        show(n + dir);
      }}
      aria-label={dir > 0 ? "→" : "←"}
      className={`absolute top-1/2 z-10 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full ${dir > 0 ? "right-3" : "left-3"} ${cls}`}
    >
      {dir > 0 ? <ChevronRight className="h-6 w-6" /> : <ChevronLeft className="h-6 w-6" />}
    </button>
  );
  return (
    <div>
      <div className="relative -mx-4 overflow-hidden bg-cream sm:mx-0 sm:rounded-2xl">
        <div
          ref={strip}
          onScroll={(e) => {
            const el = e.currentTarget;
            const k = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
            if (k !== n && k < photos.length) setN(k);
          }}
          className="no-scrollbar flex aspect-[4/3] snap-x snap-mandatory overflow-x-auto"
        >
          {photos.map((u, k) => (
            <button key={u + k} type="button" onClick={() => setFull(true)} className="relative h-full w-full shrink-0 snap-center" aria-label={`${title} ${k + 1}/${photos.length}`}>
              {/* соседние фото грузим заранее, остальные — когда до них долистают */}
              {Math.abs(k - n) <= 1 && <Img src={u} alt={`${title} — ${k + 1}`} sizes="(max-width: 1024px) 100vw, 700px" className="object-contain" priority={k === 0} />}
            </button>
          ))}
        </div>
        {many && arrow(-1, "hidden bg-white/90 shadow sm:flex")}
        {many && arrow(1, "hidden bg-white/90 shadow sm:flex")}
        {many && (
          <span className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-1 text-[12.5px] font-medium text-white">
            {n + 1} / {photos.length}
          </span>
        )}
      </div>
      {many && (
        <div className="no-scrollbar mt-2 hidden gap-2 overflow-x-auto sm:flex">
          {photos.map((u, k) => (
            <button key={u + k} type="button" onClick={() => show(k)} aria-current={k === n} className={`relative h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-cream ${k === n ? "outline-2 -outline-offset-2 outline-brand" : "opacity-75 hover:opacity-100"}`}>
              <Img src={u} alt="" sizes="80px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
      {full && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/92"
          onClick={() => setFull(false)}
          onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            const dx = e.changedTouches[0].clientX - (touch.current ?? 0);
            if (many && Math.abs(dx) > 50) show(n + (dx < 0 ? 1 : -1));
          }}
        >
          <button type="button" aria-label="×" onClick={() => setFull(false)} className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20">
            <X className="h-6 w-6" />
          </button>
          {many && arrow(-1, "flex bg-white/10 text-white hover:bg-white/20")}
          <img src={photos[n]} alt={title} className="max-h-full max-w-full object-contain" onClick={(e) => e.stopPropagation()} />
          {many && arrow(1, "flex bg-white/10 text-white hover:bg-white/20")}
        </div>
      )}
    </div>
  );
}
