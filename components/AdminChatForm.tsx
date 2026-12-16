"use client";

import { useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";

function Send() {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className="btn-primary h-11 shrink-0 px-5 text-[14px] disabled:opacity-60">
      {pending ? "Отправляю…" : "Отправить"}
    </button>
  );
}

/** Поле ответа в «💬 Сообщениях»: фокус сразу в поле, Ctrl+Enter — отправить, быстрые фразы вставляются в текст. */
export function AdminChatForm({ action, chat, masterId, firstName }: { action: (fd: FormData) => void; chat: number; masterId: string | null; firstName: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    ref.current?.focus();
    document.getElementById("end")?.scrollIntoView({ block: "end" });
  }, []);
  const quick = [firstName ? `Здравствуйте, ${firstName}! ` : "Здравствуйте! ", "Спасибо, что написали! ", "Всё исправили — проверьте, пожалуйста. ", "\n\nДмитрий, NomerOk"];
  const insert = (t: string) => {
    const el = ref.current;
    if (!el) return;
    const at = el.selectionStart ?? el.value.length;
    el.value = el.value.slice(0, at) + t + el.value.slice(el.selectionEnd ?? at);
    el.focus();
    el.selectionStart = el.selectionEnd = at + t.length;
  };
  return (
    <form ref={form} action={action} className="sticky bottom-0 border-t border-line bg-white p-3">
      <input type="hidden" name="chat" value={chat} />
      {masterId && <input type="hidden" name="m" value={masterId} />}
      <div className="mb-2 flex flex-wrap gap-1.5">
        {quick.map((q) => (
          <button key={q} type="button" onClick={() => insert(q)} className="rounded-full border border-line px-2.5 py-1 text-[12px] text-muted hover:border-brand hover:text-ink">
            {q.trim()}
          </button>
        ))}
      </div>
      <div className="flex items-end gap-2">
        <textarea
          ref={ref}
          name="text"
          required
          rows={3}
          placeholder="Сообщение… (Ctrl+Enter — отправить)"
          className="field min-w-0 grow py-2 text-[14px]"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              form.current?.requestSubmit();
            }
          }}
        />
        <Send />
      </div>
      <p className="mt-1.5 text-[11.5px] text-muted">Придёт от бота NomerOk с подписью «Сообщение от NomerOk». Ответ появится здесь и в Telegram.</p>
    </form>
  );
}
