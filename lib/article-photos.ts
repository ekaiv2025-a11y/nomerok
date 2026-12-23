/*
 * Обложки для статей журнала, написанных вручную: что искать на Wikimedia Commons (по-английски).
 * Сайт сам найдёт фото со свободной лицензией и подпишет автора (lib/commons.ts).
 * Нет строки — обложка подбирается по теме (cats) или городу статьи.
 */
export const ARTICLE_PHOTO: Record<string, string> = {
  "kommunalnye-sluzhby-gruzii": "electricity meters apartment building",
  "mastera-i-byt-tbilisi": "Tbilisi Sololaki street houses",
  "mastera-i-byt-kutaisi": "Kutaisi Colchis Fountain",
  "mastera-i-byt-rustavi": "Rustavi city Georgia",
  "mastera-i-byt-kobuleti": "Kobuleti beach",
  "mastera-i-byt-zugdidi": "Zugdidi Dadiani Palace",
  "mastera-i-byt-poti": "Poti cathedral Georgia",
  "mastera-i-byt-gori": "Gori fortress",
  "mastera-i-byt-telavi": "Telavi Alazani valley",
  "mastera-i-byt-borjomi": "Borjomi central park",
  "gazovyy-kotel-zima-gruziya": "gas boiler heating",
  "kak-oplatit-kommunalku-gruziya": "utility bill payment terminal",
  "kovorkingi-batumi": "coworking space laptops",
  "hachapuri-i-hinkali-batumi": "Adjarian khachapuri",
  "remont-telefonov-batumi": "smartphone repair",
  "plesen-v-kvartire-batumi": "mold damp wall",
  "chistka-kondicionera": "air conditioner split system",
  "snyat-kvartiru-batumi-chek-list": "Batumi residential buildings",
  "pereezd-bez-nervov": "moving boxes cardboard",
  "generalnaya-uborka-chek-list": "cleaning supplies bucket mop",
  "kak-opisat-zadachu-masteru": "toolbox hand tools",
  "kak-vybrat-repetitora": "child studying homework",
  "gruzinskiy-yazyk-s-nulya": "Georgian alphabet Mkhedruli",
  "kak-vybrat-psihologa": "psychotherapy office armchair",
  "kogda-srochno-k-veterinaru": "veterinarian examining dog",
  "anketa-specialista-kotoraya-prodaet": "person using smartphone",
  "kak-prosit-otzyvy": "handshake business",
  "propal-svet-batumi": "power lines electricity pole",
  "net-vody-batumi": "water tap faucet",
  "kak-vybrat-mastera-batumi": "handyman tools work",
  "remont-novostroyki-batumi": "Batumi new buildings construction",
  "kak-nayti-nyanyu-batumi": "children toys playroom",
};

/** Запасной запрос по разделу каталога (первый из cats статьи). */
export const CAT_PHOTO: Record<string, string> = {
  plumber: "plumber pipes repair",
  electrician: "electrician electrical panel",
  repair: "apartment renovation interior",
  handyman: "handyman tools work",
  aircon: "air conditioner split system",
  cleaning: "cleaning supplies bucket mop",
  moving: "moving boxes cardboard",
  tutor: "child studying homework",
  languages: "language textbooks study",
  nanny: "children toys playroom",
  autoservice: "car mechanic garage engine",
  vet: "veterinarian examining dog",
  petsitter: "dog walker with dogs park",
  groomer: "dog grooming salon",
  dogtrainer: "dog training obedience",
  psychologist: "psychotherapy office armchair",
  realtor: "Batumi residential buildings",
  appliances: "household appliance repair",
  food: "Georgian cuisine khinkali",
  it: "laptop on desk workspace",
  photo: "photographer camera",
  beauty: "beauty salon interior",
  // статьи специалистов: обложка по их направлению, а не случайная
  fitness: "personal trainer gym workout",
  massage: "massage therapy back",
  doctor: "doctor stethoscope clinic",
  dentist: "dental clinic chair",
  speech: "speech therapy child",
  music: "piano lesson",
  tattoo: "tattoo studio artist",
  lawyer: "lawyer documents desk",
  notary: "notary stamp documents",
  accountant: "accounting calculator documents",
  translator: "dictionary books translation",
};

/** Обложка, выбранная вручную (точное фото с Commons, с автором и лицензией) — когда поиск по теме даёт не то. */
export const COVER_PICK: Record<string, { url: string; credit: string; license: string; source: string }> = {
  // фотограф в Батуми: закат с пальмами на набережной
  "fotograf-batumi-ceny-2026": {
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/78/Batumi_Sunset_On_The_Black_Sea_%2855651140%29.jpeg/1280px-Batumi_Sunset_On_The_Black_Sea_%2855651140%29.jpeg",
    credit: "Kyle Lamothe",
    license: "CC BY 3.0",
    source: "https://commons.wikimedia.org/wiki/File:Batumi_Sunset_On_The_Black_Sea_(55651140).jpeg",
  },
  // фотограф в Тбилиси: серные бани Абанотубани
  "fotograf-tbilisi-ceny-2026": {
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dd/2014_Tbilisi%2C_%C5%81a%C5%BAnie_siarkowe_w_Abanotubani_%2813%29.jpg/1280px-2014_Tbilisi%2C_%C5%81a%C5%BAnie_siarkowe_w_Abanotubani_%2813%29.jpg",
    credit: "Marcin Konsek",
    license: "CC BY-SA 4.0",
    source: "https://commons.wikimedia.org/wiki/File:2014_Tbilisi,_%C5%81a%C5%BAnie_siarkowe_w_Abanotubani_(13).jpg",
  },
  // статья тренера о боли в пояснице: женщина за ноутбуком держится за поясницу
  "bol-v-poyasnitse-ne-vsegda-problema-poyasnitsy": {
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/48/Feeling_discomfort_at_home_while_working_on_a_laptop_during_the_day.jpg/1280px-Feeling_discomfort_at_home_while_working_on_a_laptop_during_the_day.jpg",
    credit: "Shixart1985",
    license: "CC BY 2.0",
    source: "https://commons.wikimedia.org/wiki/File:Feeling_discomfort_at_home_while_working_on_a_laptop_during_the_day.jpg",
  },
};
