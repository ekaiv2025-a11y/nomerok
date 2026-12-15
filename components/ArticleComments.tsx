"use client";

import { useRef, useState } from "react";
import { CheckCircle2, Loader2, MessageCircle } from "lucide-react";
import { getDict } from "@/lib/i18n";
import { Field, Honeypot, fc } from "./form-kit";

export type PublicComment = { id: string; author_name: string; text: string; reply: string | null; created_at: string };

const date = (iso: string) => new Date(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });

/** Комментарии под статьёй: список опубликованных и форма. Новые появляются после проверки. */
export function ArticleComments({ slug, comments }: { slug: string; comments: PublicComment[] }) {
  const d = getDict("ru");
  const startedAt = useRef(Date.now());
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState("sending");
    setErrors({});
    setMessage("");
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, name: f.get("name"), text: f.get("text"), website: f.get("website"), startedAt: startedAt.current }),
      });
      const data = await res.json().catch(() => ({}));
      if (data.ok) return setState("done");
      if (data.fields) setErrors(data.fields);
      setMessage(data.fields ? "" : data.error || "Не получилось отправить. Попробуйте ещё раз.");
      setState("error");
    } catch {
      setMessage("Нет связи с сайтом. Проверьте интернет и попробуйте ещё раз.");
      setState("error");
    }
  }

  return (
    <section className="mt-10" id="comments">
      <h2 className="flex items-center gap-2 text-[21px] font-bold">
        <MessageCircle className="h-5 w-5 text-brand" /> Комментарии{comments.length ? ` · ${comments.length}` : ""}
      </h2>

      {comments.length > 0 ? (
        <ul className="mt-3 space-y-3">
          {comments.map((c) => (
            <li key={c.id} className="rounded-2xl border border-line bg-white p-4">
              <p className="text-[13px] text-muted">
                <b className="text-ink">{c.author_name}</b> · {date(c.created_at)}
              </p>
              <p className="mt-1.5 whitespace-pre-line text-[15px] text-[#3a3935]">{c.text}</p>
              {c.reply && (
                <div className="mt-3 rounded-xl bg-brand-soft p-3">
                  <p className="text-[13px] font-semibold text-brand-dark">Ответ NomerOk</p>
                  <p className="mt-1 whitespace-pre-line text-[14px] text-[#3d5a4c]">{c.reply}</p>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[15px] text-muted">Пока никто не написал. Поделитесь опытом или задайте вопрос — ответим.</p>
      )}

      {state === "done" ? (
        <div className="mt-4 rounded-2xl border border-brand/30 bg-brand-soft p-5 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-brand" />
          <p className="mt-2 font-semibold">Спасибо! Комментарий появится после проверки.</p>
          <p className="mt-1 text-[14px] text-[#3d5a4c]">Обычно это занимает не больше суток.</p>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="relative mt-4 space-y-4 rounded-2xl border border-line bg-white p-4" noValidate>
          <Honeypot label={d.form.honeypot} />
          <Field label="Ваше имя" error={errors.name}>
            <input name="name" autoComplete="given-name" maxLength={40} className={fc(errors.name)} required />
          </Field>
          <Field label="Комментарий" error={errors.text}>
            <textarea name="text" rows={4} maxLength={1500} className={fc(errors.text)} placeholder="Ваш опыт, вопрос или уточнение к статье" required />
          </Field>
          <p className="text-[13px] text-muted">Комментарии публикуются после проверки. Без ссылок и рекламы. Не оставляйте телефон и личные данные — комментарий увидят все.</p>
          {message && <p className="rounded-xl bg-[#fdecea] p-3 text-[14px] text-danger">{message}</p>}
          <button type="submit" disabled={state === "sending"} className="btn-primary h-11 px-6">
            {state === "sending" && <Loader2 className="h-4 w-4 animate-spin" />} Отправить
          </button>
        </form>
      )}
    </section>
  );
}
