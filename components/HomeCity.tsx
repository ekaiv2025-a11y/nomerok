import Link from "next/link";
import { BookOpen, HeartPulse, MapPinned, Phone, Ticket, type LucideIcon } from "lucide-react";
import { href, type Locale } from "@/lib/i18n";

type Row = { to: string; icon: LucideIcon; title: string; text: string };
const T: Record<Locale, { h: string; rows: Row[] }> = {
  ru: {
    h: "Город и жизнь в Грузии",
    rows: [
      { to: "/afisha", icon: Ticket, title: "Афиша", text: "Концерты, театр, выставки, события для детей" },
      { to: "/places", icon: HeartPulse, title: "Полезные места", text: "Клиники, нотариусы, городские службы" },
      { to: "/phones", icon: Phone, title: "Полезные телефоны", text: "Экстренные службы, вода, свет, газ" },
      { to: "/georgia", icon: MapPinned, title: "Путеводитель", text: "Города, районы, погода по месяцам" },
      { to: "/guide?r=life", icon: BookOpen, title: "Жизнь в Грузии", text: "Аренда, налоги, банки, документы по шагам" },
    ],
  },
  en: {
    h: "City and life in Georgia",
    rows: [
      { to: "/afisha", icon: Ticket, title: "Events", text: "Concerts, theatre, exhibitions, things for kids" },
      { to: "/places", icon: HeartPulse, title: "Useful places", text: "Clinics, notaries, city services" },
      { to: "/phones", icon: Phone, title: "Useful numbers", text: "Emergency services, water, power, gas" },
    ],
  },
  ka: {
    h: "ქალაქი და ცხოვრება საქართველოში",
    rows: [
      { to: "/afisha", icon: Ticket, title: "აფიშა", text: "კონცერტები, თეატრი, გამოფენები" },
      { to: "/places", icon: HeartPulse, title: "სასარგებლო ადგილები", text: "კლინიკები, ნოტარიუსები, საქალაქო სამსახურები" },
      { to: "/phones", icon: Phone, title: "სასარგებლო ნომრები", text: "გადაუდებელი სამსახურები, წყალი, დენი, გაზი" },
    ],
  },
};

/** Главная: справочники города одной полосой. */
export function HomeCity({ lang }: { lang: Locale }) {
  const { h, rows } = T[lang];
  return (
    <section className="mx-auto mt-14 max-w-6xl px-4 sm:px-6">
      <h2 className="text-[22px] font-bold sm:text-[26px]">{h}</h2>
      <ul className={`mt-3 grid gap-x-8 sm:grid-cols-2 ${rows.length > 3 ? "lg:grid-cols-5 lg:gap-x-6" : "lg:grid-cols-3"}`}>
        {rows.map((x) => (
          <li key={x.to}>
            <Link href={href(lang, x.to)} className="group flex items-start gap-3 border-t border-line py-3.5 lg:h-full lg:flex-col lg:gap-2.5 lg:py-5">
              <x.icon className="mt-0.5 h-6 w-6 shrink-0 text-brand" strokeWidth={1.75} aria-hidden />
              <span>
                <span className="block text-[16px] font-bold leading-snug group-hover:text-brand">{x.title}</span>
                <span className="mt-0.5 block text-[13.5px] leading-snug text-muted">{x.text}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
