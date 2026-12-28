import type { SeoContent } from "../seo-categories";

/* Раздел «Автосервис и ремонт авто» (07.12.2026). */
export const SEO_AUTO: SeoContent = {
  autoservice: {
    ru: {
      title: "Автосервис в Батуми — ремонт двигателя, АКПП и ходовой, цены и контакты",
      description:
        "Автосервисы и автомеханики в Батуми: диагностика, ремонт двигателя, коробки передач и ходовой части, автоэлектрика. Цены в профилях, отзывы, связь напрямую или через заявку.",
      h1: "Автосервис и ремонт авто в Батуми",
      lead: "Автомеханики и автосервисы, которые чинят двигатель, коробку передач, ходовую часть и электрику. Цены — в профилях, связь напрямую. Не нашли — оставьте заявку, и мастера откликнутся сами.",
      servicesTitle: "С чем помогают автомеханики",
      services: [
        "Компьютерная диагностика",
        "Ремонт двигателя",
        "Ремонт АКПП и механической коробки",
        "Ремонт ходовой части и подвески",
        "Автоэлектрика",
        "Плановое обслуживание: масло, фильтры, тормоза",
      ],
      chooseTitle: "Как выбрать автосервис",
      choose: [
        "Назовите марку, модель, год и что случилось — так мастер сразу поймёт, берётся ли он за ремонт.",
        "Попросите смету до начала работ: отдельно работа и запчасти.",
        "Спросите, какие запчасти ставят — оригинал или аналог — и какая гарантия на ремонт.",
        "Попросите вернуть или показать снятые детали.",
        "Читайте отзывы в профиле — их оставляют только через Telegram.",
      ],
      priceQ: "Сколько стоит ремонт машины в Батуми?",
      priceA: (p) =>
        p
          ? `Каждый мастер указывает цены в профиле. Сейчас в каталоге — ${p}. Точную стоимость назовут после диагностики: она зависит от машины, поломки и запчастей.`
          : "Каждый мастер указывает цены в профиле. Точную стоимость назовут после диагностики: она зависит от машины, поломки и запчастей.",
      faq: [
        { q: "Нужно ли везти машину в сервис?", a: "Обычно да — для диагностики и ремонта нужен подъёмник и оборудование. Если машина не едет, спросите у мастера про эвакуатор." },
        { q: "Можно ли привезти свои запчасти?", a: "Зависит от сервиса — уточните заранее и спросите, будет ли тогда гарантия на работу." },
        { q: "NomerOk берёт комиссию?", a: "Нет. Вы договариваетесь с мастером напрямую." },
      ],
    },
    en: {
      title: "Car repair in Batumi — engine, gearbox and suspension, prices and contacts",
      description: "Car repair shops and mechanics in Batumi: diagnostics, engine, gearbox and suspension repair, auto electrics. Prices in profiles, reviews, contact directly or leave a request.",
      h1: "Car repair & service in Batumi",
      lead: "Mechanics and car repair shops for engine, gearbox, suspension and electrics. Prices are in the profiles; contact them directly or leave a request.",
      servicesTitle: "What mechanics do",
      services: ["Computer diagnostics", "Engine repair", "Automatic and manual gearbox repair", "Suspension repair", "Auto electrics", "Routine service: oil, filters, brakes"],
      chooseTitle: "How to choose a car repair shop",
      choose: [
        "Give the make, model, year and the problem.",
        "Ask for an estimate before work starts: labour and parts separately.",
        "Ask about parts (original or aftermarket) and the warranty.",
        "Read reviews in the profile — they can only be left via Telegram.",
      ],
      priceQ: "How much does car repair cost in Batumi?",
      priceA: (p) => (p ? `Each mechanic lists prices in their profile. Currently in the directory: ${p}. The exact price comes after diagnostics.` : "Each mechanic lists prices in their profile. The exact price comes after diagnostics."),
      faq: [
        { q: "Can I bring my own parts?", a: "It depends on the shop — ask in advance and check the warranty." },
        { q: "Does NomerOk take a commission?", a: "No. You agree directly with the mechanic." },
      ],
    },
    ka: {
      title: "ავტოსერვისი ბათუმში — ძრავის, ავტომატიკის და სავალი ნაწილის შეკეთება",
      description: "ავტოსერვისები და ავტომექანიკოსები ბათუმში: დიაგნოსტიკა, ძრავის, გადაცემათა კოლოფის და სავალი ნაწილის შეკეთება. ფასები პროფილებში, დაუკავშირდით პირდაპირ.",
      h1: "ავტოსერვისი და მანქანის შეკეთება ბათუმში",
      lead: "ავტომექანიკოსები ძრავის, კოლოფის, სავალი ნაწილის და ელექტროობის შესაკეთებლად. ფასები პროფილებშია, დაუკავშირდით პირდაპირ ან დატოვეთ განაცხადი.",
      servicesTitle: "რაში გეხმარებიან ავტომექანიკოსები",
      services: ["კომპიუტერული დიაგნოსტიკა", "ძრავის შეკეთება", "გადაცემათა კოლოფის შეკეთება", "სავალი ნაწილის შეკეთება", "ავტოელექტრიკა"],
      chooseTitle: "როგორ ავირჩიოთ ავტოსერვისი",
      choose: ["მიუთითეთ მარკა, მოდელი, წელი და პრობლემა.", "მოითხოვეთ ხარჯთაღრიცხვა სამუშაოს დაწყებამდე.", "იკითხეთ ნაწილებსა და გარანტიაზე."],
      priceQ: "რა ღირს მანქანის შეკეთება ბათუმში?",
      priceA: (p) => (p ? `ფასებს თითოეული სპეციალისტი პროფილში უთითებს. ახლა კატალოგში — ${p}.` : "ფასებს თითოეული სპეციალისტი პროფილში უთითებს."),
      faq: [{ q: "NomerOk იღებს საკომისიოს?", a: "არა. პირდაპირ თანხმდებით სპეციალისტთან." }],
    },
  },
};
