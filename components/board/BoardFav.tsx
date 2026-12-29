"use client";

import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { BT } from "@/lib/board-text";
import type { Locale } from "@/lib/i18n/config";

const KEY = "nm_board_fav";
export function readBoardFavs(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Сердечко на объявлении. Хранится в браузере, без регистрации. */
export function BoardFav({ id, lang, inline = false, plain = false }: { id: string; lang: Locale; inline?: boolean; /** рядом с названием, не на фото */ plain?: boolean }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const sync = () => setOn(readBoardFavs().includes(id));
    sync();
    window.addEventListener("nm:boardfav", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("nm:boardfav", sync);
      window.removeEventListener("storage", sync);
    };
  }, [id]);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={BT[lang].fav}
      title={BT[lang].fav}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const list = readBoardFavs();
        try {
          localStorage.setItem(KEY, JSON.stringify(list.includes(id) ? list.filter((x) => x !== id) : [id, ...list].slice(0, 100)));
        } catch {}
        window.dispatchEvent(new Event("nm:boardfav"));
      }}
      className={inline ? "btn-ghost h-11 px-4 text-[14px]" : plain ? "-mr-1.5 -mt-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink hover:bg-cream" : "absolute right-2 top-2 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-ink shadow-sm transition hover:scale-105"}
    >
      <Heart className={`h-5 w-5 ${on ? "fill-[#e0475b] text-[#e0475b]" : ""}`} strokeWidth={1.75} />
      {inline && BT[lang].fav}
    </button>
  );
}
