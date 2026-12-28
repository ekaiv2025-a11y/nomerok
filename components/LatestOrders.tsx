import Link from "next/link";
import { isLive, listOrders } from "@/lib/orders-db";
import { OrderCard } from "./OrderCard";
import { href, type Locale } from "@/lib/i18n";

const H = {
  ru: ["Заявки клиентов", "Вы специалист? Откликнитесь на заявку, и клиент получит ваши контакты.", "Все заявки"],
  en: ["Client requests", "Are you a specialist? Respond to a request and the client will get your contacts.", "All requests"],
  ka: ["კლიენტების განაცხადები", "სპეციალისტი ხართ? გამოეხმაურეთ განაცხადს და კლიენტი მიიღებს თქვენს კონტაქტებს.", "ყველა განაცხადი"],
} as const;

/** Главная: последние заказы — видно, что сервис живой. */
export async function LatestOrders({ lang }: { lang: Locale }) {
  // закрытые не показываем — только те, что ещё ищут
  const list = (await listOrders().catch(() => [])).filter(isLive).slice(0, 4);
  if (list.length === 0) return null;
  return (
    <section className="mx-auto mt-12 max-w-6xl px-4 sm:px-6">
      <div className="flex items-end justify-between gap-3">
        <h2 className="text-[22px] font-bold sm:text-[26px]">{H[lang][0]}</h2>
        <Link href={href(lang, "/orders")} className="shrink-0 pb-1 text-[14px] font-semibold text-brand hover:underline">
          {H[lang][2]}
        </Link>
      </div>
      <p className="mt-1 text-[14.5px] text-muted">{H[lang][1]}</p>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {list.map((o) => (
          <OrderCard key={o.id} o={o} lang={lang} />
        ))}
      </div>
    </section>
  );
}
