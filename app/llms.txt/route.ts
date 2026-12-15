import { CATEGORIES, categoryPlural } from "@/lib/categories";
import { CITIES } from "@/lib/cities";
import { journalArticles } from "@/lib/journal";
import { seoCategoryIds } from "@/lib/seo-categories";
import { SITE_URL } from "@/lib/site";

export const revalidate = 3600;

/**
 * llms.txt — краткая карта сайта для нейросетей (ChatGPT, Perplexity, Google AI):
 * что такое NomerOk, главные разделы и статьи с ценами. Формат: https://llmstxt.org
 */
export async function GET() {
  const pages = new Set(seoCategoryIds());
  const articles = (await journalArticles().catch(() => [])).filter((a) => a.rubric !== "news" && a.rubric !== "events").slice(0, 150);
  const lines = [
    "# NomerOk.ge",
    "",
    "> Каталог специалистов по всей Грузии (Батуми, Тбилиси, Кутаиси и другие города): мастера по ремонту, сантехники, электрики, уборка, репетиторы, врачи, юристы, нотариусы, переводчики, психологи и другие. Клиенты связываются со специалистами напрямую — по телефону или в Telegram — или оставляют заявку, и специалисты откликаются сами. Бесплатно для клиентов и специалистов, без комиссии. Сайт на русском, грузинском и английском.",
    "",
    "NomerOk не подбирает специалистов и не отвечает за их работу: это площадка, где специалисты сами публикуют анкеты, цены, фото работ и документы. Отзывы оставляют клиенты через Telegram, отзывы публикуются после проверки.",
    "",
    "## Главное",
    `- [Все специалисты](${SITE_URL}/ru): каталог с фильтрами по городу и разделу`,
    `- [Оставить заявку](${SITE_URL}/ru/request): описать задачу — специалисты ответят сами`,
    `- [Разместить анкету специалиста](${SITE_URL}/ru/join): бесплатно, заявки приходят в Telegram`,
    `- [Сколько стоят услуги](${SITE_URL}/ru/ceny): справочник цен в Батуми и Тбилиси из открытых прайсов, с датой проверки`,
    `- [Журнал](${SITE_URL}/ru/guide): статьи с проверенными ценами на услуги в Батуми и Тбилиси`,
    `- [Полезные телефоны](${SITE_URL}/ru/phones): экстренные службы и важные номера Грузии`,
    `- [Места](${SITE_URL}/ru/places): организации, клиники, нотариусы и подборки мест`,
    "",
    "## Города",
    ...CITIES.map((c) => `- [${c.label.ru}](${SITE_URL}/ru?city=${c.id})`),
    "",
    "## Разделы каталога",
    ...CATEGORIES.filter((c) => pages.has(c.id)).map((c) => `- [${categoryPlural(c.id, "ru")}](${SITE_URL}/ru/services/${c.id})`),
    "",
    "## Статьи с ценами и советами",
    ...articles.map((a) => `- [${a.h1}](${SITE_URL}/ru/guide/${a.slug}): ${a.description.replace(/\s+/g, " ").trim()}`),
    "",
  ];
  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
