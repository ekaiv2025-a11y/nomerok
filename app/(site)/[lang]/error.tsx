"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

const T = {
  ru: { title: "Страница не загрузилась", text: "Скорее всего, это минутный сбой. Обновите страницу — обычно этого достаточно.", retry: "Обновить", request: "Разместить заявку" },
  en: { title: "The page didn't load", text: "Most likely a brief glitch. Reload the page — that usually helps.", retry: "Reload", request: "Post a request" },
  ka: { title: "გვერდი ვერ ჩაიტვირთა", text: "სავარაუდოდ, წამიერი შეფერხებაა. განაახლეთ გვერდი.", retry: "განახლება", request: "განაცხადის განთავსება" },
} as const;

/** Сбой при сборке страницы (например, база не ответила): понятное сообщение вместо белого экрана. */
export default function SiteError({ reset }: { error: Error; reset: () => void }) {
  const p = useParams<{ lang?: string }>();
  const lang = p?.lang === "en" || p?.lang === "ka" ? p.lang : "ru";
  const t = T[lang];
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="text-[24px] font-bold">{t.title}</h1>
      <p className="mt-2 text-[15px] text-muted">{t.text}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={() => (reset(), window.location.reload())} className="btn-primary h-11 px-5">
          {t.retry}
        </button>
        <Link href={`/${lang}/request`} className="btn-ghost h-11 px-5">
          {t.request}
        </Link>
      </div>
    </div>
  );
}
