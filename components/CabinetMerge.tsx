"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import type { Locale } from "@/lib/i18n";

type Card = { id: string; name: string; what: string; where: string; reviews: number };

const T = {
  ru: {
    title: (n: number) => `У вас ${n + 1} анкеты — объединить в одну?`,
    lead: "Если это вы и ваша работа (например, одна анкета — студия, другая — выезд), лучше держать одну анкету: заявки, отзывы и просмотры будут собираться в одном месте. В основную перейдут отзывы, заявки, фото работ, услуги и адрес — в ней будет «и у себя, и выезд». Вторая уйдёт в архив, а её старая ссылка будет вести на основную. Отменить нельзя.",
    keepThis: "Оставить эту анкету основной",
    keepOther: "Основной сделать ту",
    current: "Эта анкета (открыта сейчас)",
    ask: (keep: string, dup: string) => `Объединить? Основной останется «${keep}», анкета «${dup}» уйдёт в архив. Отменить нельзя.`,
    done: "✅ Готово — анкеты объединены.",
    fail: "Не получилось объединить — напишите нам, поможем.",
    reviews: (n: number) => (n ? `отзывов: ${n}` : "без отзывов"),
  },
  en: {
    title: (n: number) => `You have ${n + 1} profiles — merge into one?`,
    lead: "If both are you (e.g. one is your studio, the other home visits), keep one profile: requests, reviews and views will add up in one place. Reviews, requests, work photos, services and address move to the main one. The other is archived and its old link leads to the main one. This can't be undone.",
    keepThis: "Keep this one as main",
    keepOther: "Make that one main",
    current: "This profile (open now)",
    ask: (keep: string, dup: string) => `Merge? “${keep}” stays, “${dup}” will be archived. This can't be undone.`,
    done: "✅ Done — profiles merged.",
    fail: "Couldn't merge — message us and we'll help.",
    reviews: (n: number) => (n ? `reviews: ${n}` : "no reviews"),
  },
  ka: {
    title: (n: number) => `გაქვთ ${n + 1} ანკეტა — გავაერთიანოთ ერთში?`,
    lead: "თუ ორივე თქვენია (მაგ. ერთი სტუდიაა, მეორე — გამოძახება), ჯობს ერთი ანკეტა: განაცხადები, შეფასებები და ნახვები ერთად შეგროვდება. მეორე არქივში გადავა, ძველი ბმული კი მთავარზე გადაგიყვანთ. გაუქმება შეუძლებელია.",
    keepThis: "ეს დავტოვოთ მთავრად",
    keepOther: "ის გავხადოთ მთავარი",
    current: "ეს ანკეტა (ახლა ღიაა)",
    ask: (keep: string, dup: string) => `გავაერთიანოთ? დარჩება „${keep}“, „${dup}“ არქივში გადავა.`,
    done: "✅ მზადაა — ანკეტები გაერთიანდა.",
    fail: "ვერ მოხერხდა — მოგვწერეთ.",
    reviews: (n: number) => (n ? `შეფასებები: ${n}` : "შეფასებების გარეშე"),
  },
} as const;

/** Кабинет → «Главная»: у специалиста несколько анкет — объединить самому. */
export function CabinetMerge({ lang, me, twins }: { lang: Locale; me: Card; twins: Card[] }) {
  const t = T[lang];
  const [busy, setBusy] = useState<string | null>(null);
  const [state, setState] = useState<"" | "done" | "fail">("");

  async function merge(keep: Card, dup: Card) {
    if (!confirm(t.ask(keep.name, dup.name))) return;
    setBusy(dup.id + keep.id);
    const r = await fetch("/api/cabinet/merge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ keep: keep.id, dup: dup.id }) }).catch(() => null);
    if (r?.ok) {
      setState("done");
      setTimeout(() => window.location.reload(), 900);
    } else {
      setState("fail");
      setBusy(null);
    }
  }

  const line = (c: Card) => [c.what, c.where, t.reviews(c.reviews)].filter(Boolean).join(" · ");
  return (
    <section className="rounded-2xl border-2 border-accent/50 bg-[#fffaf0] p-5">
      <h2 className="text-[17px] font-bold">🔗 {t.title(twins.length)}</h2>
      <p className="mt-1 text-[14px] leading-relaxed text-[#5a4410]">{t.lead}</p>
      <p className="mt-3 rounded-xl bg-white px-3 py-2 text-[14px]">
        <b>{t.current}:</b> {me.name} <span className="text-muted">· {line(me)}</span>
      </p>
      <ul className="mt-2 space-y-2">
        {twins.map((x) => (
          <li key={x.id} className="rounded-xl bg-white px-3 py-2 text-[14px]">
            <b>{x.name}</b> <span className="text-muted">· {line(x)}</span>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" disabled={!!busy} onClick={() => merge(me, x)} className="btn h-9 bg-accent px-3 text-[13px] font-semibold text-ink hover:bg-[#cf9620]">
                {busy === x.id + me.id ? <Loader2 className="h-4 w-4 animate-spin" /> : null} {t.keepThis}
              </button>
              <button type="button" disabled={!!busy} onClick={() => merge(x, me)} className="btn-ghost h-9 px-3 text-[13px]">
                {busy === me.id + x.id ? <Loader2 className="h-4 w-4 animate-spin" /> : null} {t.keepOther}
              </button>
            </div>
          </li>
        ))}
      </ul>
      {state === "done" && <p className="mt-3 text-[14px] font-semibold text-brand-dark">{t.done}</p>}
      {state === "fail" && <p className="mt-3 text-[14px] text-danger">{t.fail}</p>}
    </section>
  );
}
