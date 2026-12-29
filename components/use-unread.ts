"use client";

import { useEffect, useState } from "react";

/*
 * Сколько непрочитанных сообщений. Спрашиваем сервер, только если человек уже входил на этом устройстве
 * (метка nm_user ставится в личном разделе), и не чаще раза в минуту — чтобы не нагружать сайт на каждой странице.
 */
const FLAG = "nm_user";
const CACHE = "nm_unread";

export function markUser(on: boolean) {
  try {
    if (on) localStorage.setItem(FLAG, "1");
    else localStorage.removeItem(FLAG);
  } catch {}
}

export function useUnread(): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    let stop = false;
    const load = (fresh = false) => {
      try {
        if (localStorage.getItem(FLAG) !== "1") return setN(0);
        const [at, v] = (sessionStorage.getItem(CACHE) ?? "0:0").split(":").map(Number);
        if (!fresh && Date.now() - at < 60_000) return setN(v);
      } catch {
        return;
      }
      fetch("/api/board/chat", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => {
          if (stop) return;
          if (!d?.ok) markUser(false);
          const v = d?.unread ?? 0;
          setN(v);
          try {
            sessionStorage.setItem(CACHE, `${Date.now()}:${v}`);
          } catch {}
        })
        .catch(() => {});
    };
    load();
    const now = () => load(true);
    window.addEventListener("nm:boardread", now);
    return () => {
      stop = true;
      window.removeEventListener("nm:boardread", now);
    };
  }, []);
  return n;
}

/** Входил ли человек на этом устройстве: «Профиль» вместо «Вход и регистрация». */
export function useSigned(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    try {
      setOn(localStorage.getItem(FLAG) === "1");
    } catch {}
  }, []);
  return on;
}
