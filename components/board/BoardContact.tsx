"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Loader2, MessageCircle, Phone } from "lucide-react";
import { BT } from "@/lib/board-text";
import type { Locale } from "@/lib/i18n/config";

const KEEP = "nm_board_msg";

/**
 * Связь с продавцом: «Показать телефон» и сообщение. Номер приходит только по нажатию.
 * Не вошёл — текст запоминаем, после входа он снова в поле.
 */
export function BoardContact({ id, lang, mode, job }: { id: string; lang: Locale; mode: "both" | "msg" | "call"; job: boolean }) {
  const t = BT[lang];
  const [phone, setPhone] = useState<{ phone: string; tel: string } | null>(null);
  const [busy, setBusy] = useState<"" | "phone" | "msg">("");
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [chat, setChat] = useState<string | null>(null);

  useEffect(() => {
    try {
      const k = JSON.parse(sessionStorage.getItem(KEEP) || "null");
      if (k?.id === id && k.text) {
        setText(k.text);
        setOpen(true);
        sessionStorage.removeItem(KEEP);
      }
    } catch {}
  }, [id]);

  async function reveal() {
    setBusy("phone");
    setErr("");
    const d = await fetch(`/api/board/contact?id=${id}`)
      .then((r) => r.json())
      .catch(() => null);
    setBusy("");
    if (d?.ok) setPhone(d);
    else setErr(t.phoneFail);
  }
  async function send() {
    if (!text.trim()) return;
    setBusy("msg");
    setErr("");
    const r = await fetch("/api/board/message", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ item: id, text }) }).catch(() => null);
    if (r?.status === 401) {
      try {
        sessionStorage.setItem(KEEP, JSON.stringify({ id, text }));
      } catch {}
      location.href = `/${lang}/login?as=client&next=${encodeURIComponent(`/${lang}/board/item/${id}#contact`)}`;
      return;
    }
    const d = await r?.json().catch(() => null);
    setBusy("");
    if (d?.ok) {
      setChat(d.chat);
      setText("");
    } else setErr(d?.error === "own" ? t.own : d?.error === "limit" ? t.msgLimit : t.msgFail);
  }
  const canCall = mode !== "msg";
  const canWrite = mode !== "call";
  const openMsg = () => {
    setOpen(true);
    requestAnimationFrame(() => document.getElementById("contact")?.scrollIntoView({ behavior: "smooth", block: "center" }));
  };
  const phoneBtn = (cls: string, short = false) =>
    phone ? (
      <a href={`tel:${phone.tel}`} className={`btn-primary ${cls}`}>
        <Phone className="h-5 w-5" /> <span className="whitespace-nowrap">{phone.phone}</span>
      </a>
    ) : (
      <button type="button" onClick={reveal} disabled={busy === "phone"} className={`btn-primary ${cls}`}>
        {busy === "phone" ? <Loader2 className="h-5 w-5 animate-spin" /> : <Phone className="h-5 w-5" />} <span className={short ? "truncate" : ""}>{t.showPhone}</span>
      </button>
    );
  return (
    <div id="contact" className="scroll-mt-24">
      <div className="space-y-2">
        {canCall && phoneBtn("h-12 w-full")}
        {canWrite && !chat && !open && (
          <button type="button" onClick={openMsg} className="btn-ghost h-12 w-full">
            <MessageCircle className="h-5 w-5" /> {job ? t.writeJob : t.write}
          </button>
        )}
      </div>
      {canWrite && open && !chat && (
        <div className="mt-3">
          <div className="flex flex-wrap gap-1.5">
            {(job ? t.quickJob : t.quick).map((q) => (
              <button key={q} type="button" onClick={() => setText(q)} className="rounded-full border border-line bg-white px-3 py-1.5 text-left text-[13px] hover:border-brand">
                {q}
              </button>
            ))}
          </div>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={1500} placeholder={t.writePh} aria-label={t.writePh} className="field mt-2" />
          <button type="button" onClick={send} disabled={!text.trim() || busy === "msg"} className="btn-primary mt-2 h-11 w-full">
            {busy === "msg" && <Loader2 className="h-4 w-4 animate-spin" />} {t.send}
          </button>
        </div>
      )}
      {chat && (
        <div className="mt-3 rounded-xl bg-brand-soft p-3 text-[14px] text-brand-dark" role="status">
          {t.sent}{" "}
          <Link href={`/${lang}/board/messages?chat=${chat}`} className="font-semibold underline">
            {t.openChat}
          </Link>
        </div>
      )}
      {err && (
        <p className="mt-2 text-[14px] text-danger" role="alert">
          {err}
        </p>
      )}
      {/* Телефон: кнопки всегда под рукой */}
      <div data-sticky-bar className="fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-line bg-white px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 lg:hidden">
        {canCall && phoneBtn("h-12 min-w-0 flex-1 px-3", true)}
        {canWrite && (
          <button type="button" onClick={openMsg} className={`${canCall ? "btn-ghost" : "btn-primary"} h-12 min-w-0 flex-1 px-3`}>
            <MessageCircle className="h-5 w-5" /> <span className="truncate">{t.writeJob}</span>
          </button>
        )}
      </div>
    </div>
  );
}
