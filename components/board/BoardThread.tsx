"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, SendHorizontal } from "lucide-react";
import { BT, boardWhen } from "@/lib/board-text";
import type { Locale } from "@/lib/i18n/config";

type Msg = { id: number; side: "buyer" | "seller"; text: string; created_at: string };

/** Одна переписка: сообщения и поле ответа. Новые подтягиваются каждые 8 секунд, пока вкладка открыта. */
export function BoardThread({ id, lang, side, active, initial }: { id: string; lang: Locale; side: "buyer" | "seller"; active: boolean; initial: Msg[] }) {
  const t = BT[lang];
  const [list, setList] = useState<Msg[]>(initial);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const box = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const d = await fetch(`/api/board/chat?id=${id}`, { cache: "no-store" })
      .then((r) => r.json())
      .catch(() => null);
    if (d?.ok) {
      setList((old) => (old.length === d.messages.length && old.at(-1)?.id === d.messages.at(-1)?.id ? old : d.messages));
      window.dispatchEvent(new Event("nm:boardread"));
    }
  }, [id]);
  useEffect(() => {
    load();
    const x = setInterval(() => document.visibilityState === "visible" && load(), 8000);
    return () => clearInterval(x);
  }, [load]);
  useEffect(() => {
    document.body.dataset.chat = "1";
    return () => {
      delete document.body.dataset.chat;
    };
  }, []);
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [list.length]);

  async function send() {
    const v = text.trim();
    if (!v || busy) return;
    setBusy(true);
    setErr("");
    const r = await fetch("/api/board/message", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat: id, text: v }) }).catch(() => null);
    const d = await r?.json().catch(() => null);
    setBusy(false);
    if (!d?.ok) return setErr(d?.error === "limit" ? t.msgLimit : t.msgFail);
    setText("");
    load();
  }
  return (
    <>
      <div ref={box} className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-4" aria-live="polite">
        <p className="mx-auto w-fit rounded-full bg-[#fdf6e6] px-3 py-1 text-center text-[12.5px] text-[#5a4410]">{active ? t.chatHint : t.chatClosed}</p>
        {list.map((m) => (
          <div key={m.id} className={`flex ${m.side === side ? "justify-end" : ""}`}>
            <div className={`max-w-[82%] rounded-2xl px-3.5 py-2 ${m.side === side ? "bg-brand text-white" : "bg-cream"}`}>
              <p className="whitespace-pre-line text-[15px] leading-snug [overflow-wrap:anywhere]">{m.text}</p>
              <p className={`mt-0.5 text-right text-[11px] ${m.side === side ? "text-white/70" : "text-muted"}`} suppressHydrationWarning>
                {boardWhen(m.created_at, lang)}
              </p>
            </div>
          </div>
        ))}
      </div>
      <div className="border-t border-line p-3">
        {err && (
          <p className="mb-2 text-[13.5px] text-danger" role="alert">
            {err}
          </p>
        )}
        <div className="flex items-end gap-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(pointer: fine)").matches) {
                e.preventDefault();
                send();
              }
            }}
            rows={Math.min(5, text.split("\n").length)}
            maxLength={1500}
            placeholder={t.writePh}
            aria-label={t.writePh}
            className="field min-h-12 resize-none"
          />
          <button type="button" onClick={send} disabled={!text.trim() || busy} aria-label={t.send} title={t.send} className="btn-primary h-12 w-12 shrink-0 px-0">
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <SendHorizontal className="h-5 w-5" />}
          </button>
        </div>
      </div>
    </>
  );
}
