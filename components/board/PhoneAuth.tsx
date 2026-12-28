"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { PA } from "@/lib/phone-text";
import type { Locale } from "@/lib/i18n/config";
import { formatPhone } from "@/lib/phone";

type Step = "login" | "phone" | "code" | "new" | "reset";

/**
 * Вход и регистрация: телефон или почта → код (письмо, бот или СМС) → имя и пароль.
 * mode="bind" — человек уже вошёл и только подтверждает номер телефона.
 */
export function PhoneAuth({ lang, next, mode = "auth", children }: { lang: Locale; next: string; mode?: "auth" | "bind"; children?: React.ReactNode }) {
  const t = PA[lang];
  const [step, setStep] = useState<Step>(mode === "bind" ? "phone" : "login");
  const [reset, setReset] = useState(false);
  const [phone, setPhone] = useState(mode === "bind" ? "+995 " : "");
  const [pass, setPass] = useState("");
  const [see, setSee] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [via, setVia] = useState<"sms" | "bot" | "mail">("sms");
  const [bot, setBot] = useState<string | null>(null);
  const [ticket, setTicket] = useState("");
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ field: string; text: string } | null>(null);
  const top = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const x = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(x);
  }, [wait]);

  const go = (s: Step) => {
    setErr(null);
    setStep(s);
  };

  async function call(body: Record<string, unknown>) {
    setBusy(true);
    setErr(null);
    const r = await fetch("/api/auth/phone", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone, lang, next, ...body }) })
      .then((x) => x.json())
      .catch(() => null);
    if (!r?.ok) setErr({ field: r?.field ?? "net", text: r?.error ?? t.err.net });
    // при входе страница уходит дальше — кнопку не отпускаем, чтобы не нажали второй раз
    if (r?.ok && r.url) window.location.href = r.url;
    else setBusy(false);
    return r?.ok ? r : null;
  }
  async function send(how?: "bot") {
    const r = await call({ action: "send", via: how });
    if (!r) return;
    setVia(r.via);
    setBot(r.bot);
    setPhone(r.via === "mail" ? r.phone : formatPhone(r.phone));
    setCode("");
    setWait(r.via === "bot" ? 0 : 60);
    setStep("code");
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (step === "login") return void call({ action: "login", password: pass });
    if (step === "phone") return void send();
    if (step === "code") {
      const r = await call({ action: "verify", code, mode: mode === "bind" ? "bind" : reset ? "reset" : "auth" });
      if (r?.step) {
        setTicket(r.ticket);
        setName(r.name ?? "");
        setPass("");
        setStep(r.step);
      }
      return;
    }
    const r = await call({ action: "finish", ticket, name, password: pass });
    if (!r) return;
  }

  const input = (bad: boolean) => `field mt-1.5 h-12 ${bad ? "field-error" : ""}`;
  const fail = (...f: string[]) => !!err && f.includes(err.field);
  const errBox = err && (
    <p className="text-[14px] text-danger" role="alert">
      {err.text}
    </p>
  );
  const passField = (label: string, auto: "current-password" | "new-password") => (
    <label className="block text-[14px] font-medium">
      {label}
      <span className="relative block">
        <input type={see ? "text" : "password"} name="password" autoComplete={auto} value={pass} onChange={(e) => setPass(e.target.value)} maxLength={200} required className={`${input(fail("password"))} pr-12`} />
        <button type="button" onClick={() => setSee(!see)} aria-label={see ? t.hide : t.show} title={see ? t.hide : t.show} className="absolute bottom-0 right-0 flex h-12 w-12 items-center justify-center text-muted hover:text-ink">
          {see ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
        </button>
      </span>
    </label>
  );
  const main = (label: string) => (
    <button type="submit" disabled={busy} className="btn-primary h-12 w-full text-[15px]">
      {busy && <Loader2 className="h-4 w-4 animate-spin" />} {label}
    </button>
  );
  const small = "text-[14px] font-medium text-brand underline-offset-2 hover:underline";
  const phoneField = (
    <label className="block text-[14px] font-medium">
      {mode === "bind" ? t.phone : t.ident}
      <input {...(mode === "bind" ? { type: "tel", inputMode: "tel", autoComplete: "tel" } : { type: "text", inputMode: "email", autoComplete: "username", autoCapitalize: "none", spellCheck: false, placeholder: t.identPh })} name="username" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={100} required className={`${input(fail("phone"))} text-[16px]`} />
    </label>
  );
  const first = step === "login" || step === "phone";
  return (
    <div>
      {mode === "auth" && first && !reset && (
        <div className="mb-5 grid grid-cols-2 gap-1 rounded-full bg-cream p-1" role="tablist">
          {(["login", "phone"] as const).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={step === k} onClick={() => go(k)} className={`h-10 rounded-full text-[14.5px] font-semibold ${step === k ? "bg-white shadow-sm" : "text-muted hover:text-ink"}`}>
              {k === "login" ? t.login : t.signup}
            </button>
          ))}
        </div>
      )}
      <form ref={top} onSubmit={submit} className="space-y-4" noValidate>
        {step === "login" && (
          <>
            {phoneField}
            {passField(t.pass, "current-password")}
            {errBox}
            {main(t.enter)}
            <p className="text-center">
              <button type="button" className={small} onClick={() => (setReset(true), go("phone"))}>
                {t.forgot}
              </button>
            </p>
          </>
        )}
        {step === "phone" && (
          <>
            {phoneField}
            {errBox}
            {main(t.next)}
            {reset && (
              <p className="text-center">
                <button type="button" className={small} onClick={() => (setReset(false), go("login"))}>
                  {t.login}
                </button>
              </p>
            )}
          </>
        )}
        {step === "code" && (
          <>
            {via !== "bot" ? (
              <p className="rounded-xl bg-brand-soft p-3 text-[14.5px] text-brand-dark" role="status">
                {via === "mail" ? t.sentMail(phone) : t.sentSms(phone)}
              </p>
            ) : (
              <div className="rounded-2xl bg-brand-soft p-4 text-brand-dark">
                <p className="text-[15px] font-semibold">{t.tgTitle}</p>
                <p className="mt-1 text-[14px] leading-snug">{t.tgHow(phone)}</p>
                {bot && (
                  <a href={bot} target="_blank" rel="noopener noreferrer" className="btn mt-3 h-11 w-full bg-[#229ED9] text-[15px] text-white hover:bg-[#1c89bd]">
                    {t.tgOpen}
                  </a>
                )}
              </div>
            )}
            <label className="block text-[14px] font-medium">
              {t.code}
              <input inputMode="numeric" autoComplete="one-time-code" autoFocus={via !== "bot"} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" required className={`${input(fail("code"))} text-center text-[22px] tracking-[0.3em]`} />
            </label>
            {errBox}
            {main(t.confirm)}
            <div className="flex flex-col items-center gap-2.5">
              {via !== "bot" && (
                <>
                  <button type="button" disabled={wait > 0 || busy} onClick={() => send()} className={`${small} disabled:text-muted disabled:no-underline`}>
                    {wait > 0 ? t.againIn(wait) : t.again}
                  </button>
                  {via === "sms" && (
                    <button type="button" disabled={busy} onClick={() => send("bot")} className={small}>
                      {t.noSms}
                    </button>
                  )}
                </>
              )}
              {via === "bot" && mode === "auth" && (
                <button type="button" onClick={() => (setPhone(""), go("phone"))} className={small}>
                  {t.useMail}
                </button>
              )}
              <button type="button" onClick={() => go("phone")} className={small}>
                {via === "mail" ? t.otherMail : t.otherPhone}
              </button>
            </div>
          </>
        )}
        {step === "new" && (
          <>
            <label className="block text-[14px] font-medium">
              {t.aboutYou}
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t.name} autoComplete="name" maxLength={60} required className={input(fail("name"))} />
              <span className="mt-1 block text-[13px] font-normal text-muted">{t.nameHint}</span>
            </label>
            {passField(t.newPass, "new-password")}
            <p className="!mt-1 text-[13px] text-muted">{t.passHint}</p>
            {errBox}
            {main(t.create)}
            <p className="text-center text-[12.5px] leading-snug text-muted">
              {t.agree[0]}{" "}
              <a href={`/${lang}/board/rules`} target="_blank" className="underline">
                {t.agree[1]}
              </a>{" "}
              {t.agree[2]}{" "}
              <a href={`/${lang}/privacy`} target="_blank" className="underline">
                {t.agree[3]}
              </a>
              .
            </p>
          </>
        )}
        {step === "reset" && (
          <>
            {passField(t.resetTitle, "new-password")}
            <p className="!mt-1 text-[13px] text-muted">{t.passHint}</p>
            {errBox}
            {main(t.save)}
          </>
        )}
      </form>
      {children && first && !reset && (
        <div className="mt-6">
          <p className="mb-4 flex items-center gap-3 text-[13px] text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">{t.or}</p>
          {children}
        </div>
      )}
    </div>
  );
}
