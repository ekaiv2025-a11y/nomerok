"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { BadgeCheck, Loader2 } from "lucide-react";
import { Img } from "@/components/Img";
import { SELLER } from "@/lib/board";
import type { Locale } from "@/lib/i18n/config";
import { resizeImage } from "@/lib/image-resize";
import { PA } from "@/lib/phone-text";
import { PhoneAuth } from "./PhoneAuth";

type P = {
  lang: Locale;
  name: string;
  type: "private" | "company";
  photo: string | null;
  phone: string | null;
  hasPass: boolean;
  /** куда уходят сообщения: Telegram (свой / подключённый), почта или никуда */
  notify: { kind: "own" | "tg" | "none"; email: string | null; canMail: boolean; link: string | null };
};

export function ProfileSettings(p: P) {
  const { lang } = p;
  const t = PA[lang];
  const router = useRouter();
  const [name, setName] = useState(p.name);
  const [type, setType] = useState(p.type);
  const [photo, setPhoto] = useState(p.photo);
  const [old, setOld] = useState("");
  const [pass, setPass] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [mailStep, setMailStep] = useState(false);
  const [newPhone, setNewPhone] = useState(!p.phone);
  const [busy, setBusy] = useState("");
  const [ok, setOk] = useState("");
  const [err, setErr] = useState<{ field: string; text: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);

  async function call(action: string, body: Record<string, unknown>) {
    setBusy(action);
    setErr(null);
    setOk("");
    const r = await fetch("/api/board/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, lang, ...body }) })
      .then((x) => x.json())
      .catch(() => null);
    setBusy("");
    if (!r?.ok) {
      setErr({ field: r?.field ?? action, text: r?.error ?? t.err.net });
      return false;
    }
    setOk(action);
    return true;
  }
  async function pick(list: FileList | null) {
    const f = list?.[0];
    if (!f) return;
    setBusy("photo");
    setErr(null);
    const fd = new FormData();
    fd.append("photo", await resizeImage(f));
    const r = await fetch("/api/board/photo", { method: "POST", body: fd })
      .then((x) => x.json())
      .catch(() => null);
    setBusy("");
    if (file.current) file.current.value = "";
    if (!r?.ok) return setErr({ field: "photo", text: r?.error ?? t.err.net });
    setPhoto(r.url);
    if (await call("save", { name, seller_type: type, photo: r.url })) router.refresh();
  }
  const E = ({ f }: { f: string[] }) =>
    err && f.includes(err.field) ? (
      <p className="mt-1.5 text-[14px] text-danger" role="alert">
        {err.text}
      </p>
    ) : null;
  const Ok = ({ a }: { a: string }) =>
    ok === a ? (
      <span className="text-[14px] text-brand" role="status">
        {t.saved}
      </span>
    ) : null;
  const card = "rounded-2xl border border-line p-4 sm:p-5";
  const h = "text-[18px] font-bold";
  const ghost = "btn h-10 border border-line px-4 text-[14px] hover:border-ink";
  const link = "text-[14px] font-semibold text-brand hover:underline";
  return (
    <div className="space-y-4">
      <section className={card}>
        <div className="flex items-center gap-4">
          <span className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-soft text-[30px] font-bold text-brand-dark">{photo ? <Img src={photo} alt="" sizes="80px" className="object-cover" /> : (name.trim()[0] ?? "?").toUpperCase()}</span>
          <div className="flex flex-wrap items-center gap-3">
            <input ref={file} type="file" accept="image/*" onChange={(e) => pick(e.target.files)} className="sr-only" id="pf-photo" tabIndex={-1} aria-label={t.photo} />
            <button type="button" onClick={() => file.current?.click()} disabled={busy === "photo"} className={ghost}>
              {busy === "photo" && <Loader2 className="h-4 w-4 animate-spin" />} {photo ? t.changePhoto : t.addPhoto}
            </button>
            {photo && (
              <button type="button" className={link} onClick={async () => (await call("save", { name, seller_type: type, photo: null })) && (setPhoto(null), router.refresh())}>
                {t.removePhoto}
              </button>
            )}
          </div>
        </div>
        <E f={["photo"]} />
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await call("save", { name, seller_type: type, photo })) router.refresh();
          }}
        >
          <label className="mt-4 block text-[14px] font-medium">
            {t.name}
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" className={`field mt-1.5 h-12 ${err?.field === "name" ? "field-error" : ""}`} />
          </label>
          <E f={["name"]} />
          <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label={t.who}>
            {(["private", "company"] as const).map((k) => (
              <button key={k} type="button" role="radio" aria-checked={type === k} onClick={() => setType(k)} className={`rounded-full border px-4 py-2 text-[14px] font-medium ${type === k ? "border-brand bg-brand text-white" : "border-line hover:border-brand"}`}>
                {SELLER[k][lang]}
              </button>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-3">
            <button type="submit" disabled={!!busy} className="btn-primary h-11 px-6 text-[14.5px]">
              {busy === "save" && <Loader2 className="h-4 w-4 animate-spin" />} {t.save}
            </button>
            <Ok a="save" />
          </div>
        </form>
      </section>

      <section className={card} id="phone">
        <h2 className={h}>{t.phone}</h2>
        {p.phone && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[16px]">{p.phone}</p>
              <p className="flex items-center gap-1 text-[13.5px] text-brand">
                <BadgeCheck className="h-4 w-4" /> {t.phoneOk}
              </p>
            </div>
            {!newPhone && (
              <button type="button" onClick={() => setNewPhone(true)} className={ghost}>
                {t.changePhone}
              </button>
            )}
          </div>
        )}
        {newPhone && (
          <div className="mt-3 max-w-md">
            {!p.phone && <p className="mb-3 text-[14.5px] text-muted">{t.bindHint}</p>}
            <PhoneAuth lang={lang} next={`/${lang}/board/profile`} mode="bind" />
          </div>
        )}
      </section>

      {(p.phone || p.notify.email) && (
        <section className={card}>
          <h2 className={h}>{t.pass}</h2>
          <form
            className="mt-2 max-w-md space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await call("password", { old, password: pass })) {
                setOld("");
                setPass("");
                router.refresh();
              }
            }}
          >
            <input type="text" name="username" autoComplete="username" value={p.phone ?? p.notify.email ?? ""} readOnly hidden />
            {p.hasPass && (
              <label className="block text-[14px] font-medium">
                {t.oldPass}
                <input type="password" autoComplete="current-password" value={old} onChange={(e) => setOld(e.target.value)} className={`field mt-1.5 h-12 ${err?.field === "old" ? "field-error" : ""}`} />
                <E f={["old"]} />
              </label>
            )}
            <label className="block text-[14px] font-medium">
              {t.newPassShort}
              <input type="password" autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} className={`field mt-1.5 h-12 ${err?.field === "password" ? "field-error" : ""}`} />
              <E f={["password", "phone"]} />
            </label>
            <p className="text-[13px] text-muted">{t.passHint}</p>
            <div className="flex items-center gap-3">
              <button type="submit" disabled={!!busy || !pass} className={ghost}>
                {p.hasPass ? t.passSet : t.passNew}
              </button>
              <Ok a="password" />
            </div>
          </form>
        </section>
      )}

      <section className={card}>
        <h2 className={h}>{t.notify}</h2>
        <p className={`mt-2 text-[15px] ${p.notify.kind === "none" && !p.notify.email ? "rounded-xl bg-[#fdf6e6] p-3" : ""}`}>{p.notify.kind !== "none" ? t.notifyTg : p.notify.email ? t.notifyMail(p.notify.email) : t.notifyNone}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {p.notify.kind === "none" && p.notify.link && (
            <a href={p.notify.link} target="_blank" rel="noopener noreferrer" className="btn h-11 bg-[#229ED9] px-5 text-[14.5px] text-white hover:bg-[#1c89bd]">
              {t.tgConnect}
            </a>
          )}
          {p.notify.kind === "tg" && (
            <button type="button" className={link} onClick={async () => (await call("tg_off", {})) && router.refresh()}>
              {t.tgOff}
            </button>
          )}
        </div>
        {p.notify.kind !== "own" && !p.notify.email && p.notify.canMail && (
          <form
            className="mt-4 max-w-md"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!mailStep) {
                if (await call("email_send", { email })) setMailStep(true);
              } else if (await call("email_verify", { email, code })) router.refresh();
            }}
          >
            {mailStep && <p className="mb-2 text-[14px] text-muted">{t.mailCode(email)}</p>}
            <div className="flex gap-2">
              {mailStep ? (
                <input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" aria-label={t.code} className="field h-11" />
              ) : (
                <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t.mailPh} aria-label={t.mailPh} className="field h-11" />
              )}
              <button type="submit" disabled={!!busy} className={`${ghost} h-11 shrink-0`}>
                {mailStep ? t.confirm : t.mailAdd}
              </button>
            </div>
            <E f={["email", "code", "email_send", "email_verify"]} />
          </form>
        )}
      </section>
    </div>
  );
}
