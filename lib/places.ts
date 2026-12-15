/* «Места» — общие типы, категории и подписи (можно и на сервере, и в браузере). */
import type { Locale } from "./i18n/config";
import { georgianToRussian, toRussianAddress } from "./place-addr";
import { cityIn, cityLabel } from "./cities";

export type Place = {
  id: string;
  slug: string;
  name: string;
  name_en?: string | null;
  name_ka?: string | null;
  cat: string;
  sub?: string | null;
  addr?: string | null;
  addr_ru?: string | null;
  lat?: number | null;
  lng?: number | null;
  geo_tried?: boolean;
  dup_of?: string | null; // дубль — основная карточка
  phones?: string[];
  site?: string | null;
  ig?: string | null;
  socials?: string[];
  email?: string | null;
  hours?: string | null;
  desc_ru?: string | null;
  desc_en?: string | null;
  src?: string | null;
  links?: string[];
  area?: string;
  city?: string;
  status: "published" | "hidden";
  photos?: string[];
  photo_kinds?: string[]; // подпись к каждому фото по порядку: интерьер, снаружи, блюда, меню, терраса, вид
  photo_src?: string | null; // откуда фото (страница заведения)
  menu_url?: string | null;
  delivery?: string[]; // ссылки на Wolt, Glovo, Bolt Food или собственную доставку
  tags?: string[];
  work_status?: string | null; // работает / закрыто / не найдено — по последней проверке
  checked?: string | null;
  edited?: boolean;
  claim_chat_id?: number | null;
  claim_at?: string | null;
  owner_chat_id?: number | null;
  owner_name?: string | null;
  owner_verified_at?: string | null;
  invite_code?: string | null; // ссылка-приглашение в команду организации
  team_requests?: boolean; // заявки организации получает и команда
  created_at?: string;
  updated_at?: string;
};

type L3 = Record<Locale, string>;
export const PLACE_CATS: { id: string; emoji: string; label: L3 }[] = [
  { id: "food", emoji: "🍽", label: { ru: "Рестораны и кафе", en: "Restaurants & cafés", ka: "რესტორნები და კაფეები" } },
  { id: "stay", emoji: "🏨", label: { ru: "Отели и жильё", en: "Hotels & stays", ka: "სასტუმროები" } },
  { id: "groceries", emoji: "🛒", label: { ru: "Продукты и напитки", en: "Groceries & drinks", ka: "სურსათი და სასმელი" } },
  { id: "beauty", emoji: "💅", label: { ru: "Красота и уход", en: "Beauty & care", ka: "სილამაზე" } },
  { id: "public", emoji: "🏛", label: { ru: "Госуслуги и нотариусы", en: "Public services & notaries", ka: "საჯარო სერვისები და ნოტარიუსები" } },
  { id: "health", emoji: "🏥", label: { ru: "Медицина и аптеки", en: "Health & pharmacies", ka: "მედიცინა და აფთიაქები" } },
  { id: "education", emoji: "🎓", label: { ru: "Образование", en: "Education", ka: "განათლება" } },
  { id: "kids", emoji: "🧸", label: { ru: "Детские товары", en: "Kids", ka: "საბავშვო" } },
  { id: "clothes", emoji: "👗", label: { ru: "Одежда и обувь", en: "Clothes & shoes", ka: "ტანსაცმელი და ფეხსაცმელი" } },
  { id: "shops", emoji: "🛍", label: { ru: "Магазины", en: "Shops", ka: "მაღაზიები" } },
  { id: "electronics", emoji: "📱", label: { ru: "Электроника и связь", en: "Electronics & telecom", ka: "ელექტრონიკა" } },
  { id: "repair", emoji: "🛠", label: { ru: "Мастерские и ремонт", en: "Repair workshops", ka: "სახელოსნოები" } },
  { id: "home", emoji: "🏠", label: { ru: "Дом и стройка", en: "Home & building", ka: "სახლი და მშენებლობა" } },
  { id: "auto", emoji: "🚗", label: { ru: "Авто и транспорт", en: "Cars & transport", ka: "ავტო და ტრანსპორტი" } },
  { id: "culture", emoji: "🎭", label: { ru: "Культура и развлечения", en: "Culture & fun", ka: "კულტურა და გართობა" } },
  { id: "sport", emoji: "🏋️", label: { ru: "Спорт и фитнес", en: "Sport & fitness", ka: "სპორტი" } },
  { id: "tourism", emoji: "🧭", label: { ru: "Туризм и экскурсии", en: "Tours", ka: "ტურიზმი" } },
  { id: "events", emoji: "🎉", label: { ru: "Праздники и события", en: "Events", ka: "ღონისძიებები" } },
  { id: "realty", emoji: "🔑", label: { ru: "Недвижимость", en: "Real estate", ka: "უძრავი ქონება" } },
  { id: "finance", emoji: "🏦", label: { ru: "Банки и финансы", en: "Banks & finance", ka: "ბანკები" } },
  { id: "business", emoji: "💼", label: { ru: "Деловые услуги", en: "Business services", ka: "ბიზნეს მომსახურება" } },
  { id: "pets", emoji: "🐾", label: { ru: "Животные", en: "Pets", ka: "ცხოველები" } },
  { id: "flowers", emoji: "💐", label: { ru: "Цветы и подарки", en: "Flowers & gifts", ka: "ყვავილები და საჩუქრები" } },
  { id: "hobby", emoji: "📚", label: { ru: "Книги и хобби", en: "Books & hobbies", ka: "წიგნები და ჰობი" } },
  { id: "delivery", emoji: "📦", label: { ru: "Доставка и логистика", en: "Delivery", ka: "მიწოდება" } },
  { id: "coworking", emoji: "💻", label: { ru: "Коворкинги и офисы", en: "Coworking", ka: "კოვორკინგი" } },
  { id: "media", emoji: "🎬", label: { ru: "Медиа и творчество", en: "Media & creative", ka: "მედია" } },
  { id: "production", emoji: "🏭", label: { ru: "Производство", en: "Manufacturing", ka: "წარმოება" } },
  { id: "rent", emoji: "🚲", label: { ru: "Аренда и прокат", en: "Rentals", ka: "გაქირავება" } },
  { id: "services", emoji: "🧺", label: { ru: "Бытовые услуги", en: "Household services", ka: "საყოფაცხოვრებო" } },
];
/** Цвет раздела для обложек без фото: [светлый, насыщенный]. */
const TONES: Record<string, [string, string]> = {
  food: ["#fde7d4", "#f6b98a"], stay: ["#dcebfa", "#9cc6ee"], groceries: ["#e6f4d9", "#a9d68a"], beauty: ["#fbe1ec", "#f0a9c6"], health: ["#e0f2ef", "#8fd0c4"],
  public: ["#e4ebf3", "#9fb6d0"], education: ["#e8e4fb", "#b5a8ef"], kids: ["#fff1cf", "#f7d06e"], clothes: ["#f3e1f6", "#d6a6e2"], shops: ["#f1ece2", "#d5c3a0"], electronics: ["#dfe9f3", "#9db7d3"],
  repair: ["#e7ebee", "#aab8c3"], home: ["#efe7dc", "#cfb594"], auto: ["#e3e7ea", "#9fadb7"], culture: ["#f7e0f0", "#e1a2cf"], sport: ["#dff4ea", "#8fd4b2"],
  tourism: ["#dff2f7", "#8ccbdc"], events: ["#fde3e3", "#f3a5a5"], realty: ["#e5edf5", "#a7bed6"], finance: ["#e6efe6", "#a8c8a8"], business: ["#e8e8ee", "#b0b0c4"],
  pets: ["#f6ecdf", "#e0bf92"], flowers: ["#fce4ec", "#f2a7bf"], hobby: ["#ece6f7", "#c2b0e6"], delivery: ["#f1ebe1", "#d2bd98"], coworking: ["#e2edf7", "#a3c1e0"],
  media: ["#f0e4ef", "#cfa3c9"], production: ["#e9e9e4", "#bdbdb0"], rent: ["#e1f1f1", "#9fd0d0"], services: ["#eaeef0", "#b4c2c9"],
};
export const placeTone = (cat: string): [string, string] => TONES[cat] ?? ["#eef0f2", "#c4ccd2"];

export const placeCat = (id: string) => PLACE_CATS.find((c) => c.id === id) ?? PLACE_CATS[PLACE_CATS.length - 1];

export function placeName(p: Pick<Place, "name" | "name_en" | "name_ka">, lang: Locale): string {
  if (lang === "en") return p.name_en || p.name;
  if (lang === "ka") return p.name_ka || p.name;
  // грузинское название без латиницы — русскими буквами
  if (/[\u10A0-\u10FF]/.test(p.name) && !/[A-Za-zА-Яа-яЁё]/.test(p.name)) return p.name_en || georgianToRussian(p.name);
  return p.name;
}
export function placeDesc(p: Pick<Place, "desc_ru" | "desc_en">, lang: Locale): string | null {
  return lang === "ru" ? p.desc_ru || null : p.desc_en || p.desc_ru || null;
}
/** Адрес на языке страницы: для русской версии — русский вариант, если есть. */
export function placeAddr(p: Pick<Place, "addr" | "addr_ru"> & { city?: string | null }, lang: Locale): string | null {
  if (lang === "ru") return p.addr_ru || toRussianAddress(p.addr, cityLabel(p.city ?? "batumi", "ru")) || p.addr || null;
  return p.addr || p.addr_ru || null;
}

/** Виды заведений в разделе «Рестораны и кафе» (по подкатегории из карт). */
export const FOOD_KINDS: { id: string; label: L3; subs: string[] }[] = [
  { id: "restaurants", label: { ru: "Рестораны", en: "Restaurants", ka: "რესტორნები" }, subs: ["Ресторан", "Заведение питания"] },
  { id: "cafes", label: { ru: "Кафе", en: "Cafés", ka: "კაფეები" }, subs: ["Кафе"] },
  { id: "coffee", label: { ru: "Кофейни", en: "Coffee shops", ka: "ყავის სახლები" }, subs: ["Кофейня"] },
  { id: "bars", label: { ru: "Бары и пабы", en: "Bars & pubs", ka: "ბარები" }, subs: ["Бар", "Паб", "Лаунж-бар"] },
  { id: "fastfood", label: { ru: "Фастфуд", en: "Fast food", ka: "სწრაფი კვება" }, subs: ["Быстрое питание"] },
  { id: "sweets", label: { ru: "Десерты и мороженое", en: "Desserts", ka: "დესერტები" }, subs: ["Мороженое", "Кондитерская", "Выпечка и кондитерская"] },
];
/** Кухни и признаки для фильтра (совпадают с тегами мест). */
export const FOOD_TAGS = ["грузинская кухня", "хинкали", "хачапури", "шашлык", "азиатская кухня", "суши", "пицца", "бургеры", "шаурма и донер", "турецкая кухня", "узбекская кухня", "итальянская кухня", "индийская кухня", "морепродукты", "кофе", "десерты", "завтраки", "вино", "пиво", "кальян", "вид на море", "терраса", "банкетный зал", "живая музыка", "детская комната", "доставка", "халяль", "вегетарианское"];

/** Те же метки по группам — для панели фильтров. */
export const FOOD_TAG_GROUPS: { label: string; tags: string[] }[] = [
  { label: "Кухня и блюда", tags: FOOD_TAGS.slice(0, FOOD_TAGS.indexOf("кофе")) },
  { label: "Напитки и время", tags: ["кофе", "десерты", "завтраки", "вино", "пиво", "кальян"] },
  { label: "Особенности", tags: ["вид на море", "терраса", "банкетный зал", "живая музыка", "детская комната", "доставка", "халяль", "вегетарианское", "круглосуточно"] },
];

/** Короткая справка из известных фактов — для карточек без описания. */
export function placeSummary(p: Place, lang: Locale, catLabel: string): string {
  if (lang !== "ru") return "";
  const parts: string[] = [];
  const kind = (p.sub || catLabel).toLowerCase();
  const addr = placeAddr(p, lang);
  const cityRu = cityLabel(p.city ?? "batumi", "ru");
  parts.push(`${kind[0].toUpperCase()}${kind.slice(1)} ${cityIn(p.city ?? "batumi", "ru")}${addr ? ` по адресу: ${addr.replace(new RegExp(`^${cityRu},\\s*`), "")}` : ""}.`);
  const cuisine = (p.tags ?? []).filter((t) => /кухня|шашлык|суши|пицца|бургеры|шаурма|морепродукты/.test(t));
  if (cuisine.length) parts.push(`Кухня: ${cuisine.join(", ")}.`);
  if (p.hours) parts.push(`Часы работы: ${prettyHours(p.hours, lang)}.`);
  const ch = [p.phones?.length ? "телефон" : "", p.site ? "сайт" : "", p.ig ? "Instagram" : "", p.socials?.some((u) => /facebook/.test(u)) ? "Facebook" : ""].filter(Boolean);
  if (ch.length) parts.push(`Есть ${ch.join(", ")} — контакты ниже.`);
  return parts.join(" ");
}

/** Карточка достаточно полная, чтобы показывать её поисковикам. */
/** В поиск — места с собственным описанием редакции хотя бы в пару предложений (короткие карточки — noindex). */
export const placeIndexable = (p: Place) => (p.desc_ru ?? p.desc_en ?? "").trim().length >= 250;

/** Часы работы OSM «Mo-Fr 09:00-18:00» → по-человечески. */
export function prettyHours(h: string, lang: Locale): string {
  if (h.trim() === "24/7") return lang === "ru" ? "Круглосуточно" : lang === "ka" ? "24/7" : "24/7";
  const D: Record<string, L3> = {
    Mo: { ru: "Пн", en: "Mon", ka: "ორშ" }, Tu: { ru: "Вт", en: "Tue", ka: "სამ" }, We: { ru: "Ср", en: "Wed", ka: "ოთხ" },
    Th: { ru: "Чт", en: "Thu", ka: "ხუთ" }, Fr: { ru: "Пт", en: "Fri", ka: "პარ" }, Sa: { ru: "Сб", en: "Sat", ka: "შაბ" }, Su: { ru: "Вс", en: "Sun", ka: "კვ" },
  };
  const daily = lang === "ru" ? "Ежедневно" : lang === "ka" ? "ყოველდღე" : "Daily";
  return h
    .replace(/\bMo-Su\b/g, daily)
    .replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su)\b/g, (d) => D[d][lang])
    .replace(/\boff\b|\bclosed\b/gi, lang === "ru" ? "выходной" : lang === "ka" ? "დასვენება" : "closed")
    .replace(/\bPH\b/g, lang === "ru" ? "праздники" : lang === "ka" ? "დღესასწაულები" : "holidays")
    .replace(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/g, "$1–$2")
    .replace(/([А-Яа-яA-Za-zა-ჰ]{2,3})-([А-Яа-яA-Za-zა-ჰ]{2,3})/g, "$1–$2")
    .replace(/;\s*/g, " · ");
}

/**
 * Открыто ли сейчас (по времени Грузии, UTC+4) — для простых записей вида «Mo-Fr 09:00-18:00; Sa 10:00-15:00», «24/7».
 * true/false — если удалось понять часы; null — если формат сложный (тогда ничего не показываем).
 */
export function openNow(h: string | null | undefined, now = new Date()): boolean | null {
  if (!h) return null;
  const s = h.trim();
  if (s === "24/7") return true;
  const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
  const g = new Date(now.getTime() + 4 * 3600_000); // Грузия: UTC+4 без перехода на летнее время
  const day = (g.getUTCDay() + 6) % 7; // 0 = Пн
  const min = g.getUTCHours() * 60 + g.getUTCMinutes();
  const toMin = (t: string) => {
    const [a, b] = t.split(":").map(Number);
    return a * 60 + b;
  };
  const daySet = (spec: string): Set<number> | null => {
    const out = new Set<number>();
    for (const part of spec.split(",")) {
      const m = part.trim().match(/^(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))?$/);
      if (!m) return null;
      const a = DAYS.indexOf(m[1]);
      const b = m[2] ? DAYS.indexOf(m[2]) : a;
      for (let i = a; ; i = (i + 1) % 7) {
        out.add(i);
        if (i === b) break;
      }
    }
    return out;
  };
  // для каждого дня — интервалы; позднее правило перекрывает раннее (как в OSM)
  const sched = new globalThis.Map<number, [number, number][] | "off">();
  for (const rule of s.split(";").map((x) => x.trim()).filter(Boolean)) {
    const m = rule.match(/^(?:([A-Za-z,\- ]+?)\s+)?((?:\d{1,2}:\d{2}-\d{1,2}:\d{2}(?:\s*,\s*)?)+|off|closed)$/);
    if (!m) return null;
    const days = m[1] ? daySet(m[1].replace(/\s+/g, "")) : new Set([0, 1, 2, 3, 4, 5, 6]);
    if (!days) return null;
    const val: [number, number][] | "off" = /off|closed/.test(m[2]) ? "off" : m[2].split(",").map((x) => x.trim().split("-").map(toMin) as [number, number]);
    for (const d of days) sched.set(d, val);
  }
  if (!sched.size) return null;
  const inRange = (d: number, t: number, overnightOnly: boolean) => {
    const v = sched.get(d);
    if (!v || v === "off") return false;
    return v.some(([a, b]) => {
      const end = b <= a ? b + 1440 : b; // «до 02:00» — после полуночи
      return overnightOnly ? end > 1440 && t + 1440 < end : t >= a && t < end;
    });
  };
  return inRange(day, min, false) || inRange((day + 6) % 7, min, true);
}

/** Значок для заведения без фото — по виду места. */
export function foodEmoji(sub: string | null | undefined): string {
  const s = (sub ?? "").toLowerCase();
  if (/кофейн/.test(s)) return "☕";
  if (/паб|пив/.test(s)) return "🍺";
  if (/лаунж/.test(s)) return "🍸";
  if (/бар/.test(s)) return "🍷";
  if (/быстр|фастфуд/.test(s)) return "🍔";
  if (/морожен/.test(s)) return "🍨";
  if (/кондитер|выпеч|пекар/.test(s)) return "🧁";
  if (/кафе/.test(s)) return "🥐";
  return "🍽";
}

/** Подпись вида места: «Заведение питания» из карт звучит казённо. */
export function subLabel(sub: string | null | undefined): string | null {
  if (!sub) return null;
  return sub === "Заведение питания" ? "Кафе-ресторан" : sub;
}

/** Заголовок раздела «Места» для города или всей Грузии. */
export function placesH1(lang: Locale, city?: string | null): string {
  if (!city) return lang === "ru" ? "Места Грузии" : lang === "ka" ? "საქართველოს ადგილები" : "Places in Georgia";
  const l = cityLabel(city, lang);
  return lang === "ru" ? `Места ${l}` : lang === "ka" ? `${l.replace(/ი$/, "")}ის ადგილები` : `Places in ${l}`;
}

export const PT: Record<Locale, Record<string, string>> = {
  ru: {
    nav: "Места",
    share: "Поделиться",
    copied: "✓ Ссылка скопирована",
    onMaps: "Открыть на карте",
    reviews: "Отзывы",
    leaveReview: "Оставить отзыв",
    noReviews: "Отзывов пока нет. Были здесь? Расскажите, как всё прошло — это поможет другим.",
    reviewHow: "Отзыв оставляется через Telegram — так мы защищаемся от накруток. Публикуем после проверки.",
    noLinks: "Сайта и соцсетей у нас пока нет. Знаете их? Подскажите — добавим.",
    title: "Места Грузии: клиники, госуслуги, нотариусы, кафе, сервисы",
    h1: "Места Грузии",
    allCities: "Все города",
    lead: "Адреса, телефоны, сайты и часы работы: клиники и аптеки, Дом юстиции и нотариусы, школы, кафе, сервисы и магазины. Выберите город и раздел или ищите по названию.",
    search: "Название, услуга или улица…",
    find: "Найти",
    found: "Найдено",
    nothing: "Ничего не нашли. Попробуйте другое слово.",
    all: "Все разделы",
    call: "Позвонить",
    site: "Сайт",
    route: "Маршрут",
    hours: "Часы работы",
    address: "Адрес",
    contacts: "Контакты",
    about: "О месте",
    near: "Рядом",
    owner: "Это ваше заведение?",
    ownerText: "Подтвердите через Telegram — сможете добавить фото, меню и актуальные часы работы.",
    ownerBtn: "Подтвердить в Telegram",
    ownerOk: "✓ Подтверждено владельцем",
    data: "Данные из открытых источников",
    stale: "Информация могла устареть — перед визитом лучше позвонить.",
    wrong: "Нашли ошибку?",
    wrongLink: "Сообщите нам",
    more: "Показать ещё",
    picks: "Подборки",
    prev: "← Назад",
    next: "Дальше →",
  },
  en: {
    nav: "Places",
    share: "Share",
    copied: "✓ Link copied",
    onMaps: "Open in maps",
    reviews: "Reviews",
    leaveReview: "Leave a review",
    noReviews: "No reviews yet. Been here? Tell others how it went.",
    reviewHow: "Reviews are left via Telegram to prevent fakes, and published after a check.",
    noLinks: "We don't have a website or social links yet. Know them? Tell us.",
    title: "Places in Georgia: clinics, public services, notaries, cafés, shops",
    h1: "Places in Georgia",
    allCities: "All cities",
    lead: "Addresses, phones, websites and hours: clinics and pharmacies, Public Service Halls and notaries, schools, cafés, services and shops. Pick a city and a category or search by name.",
    search: "Name, service or street…",
    find: "Search",
    found: "Found",
    nothing: "Nothing found. Try another word.",
    all: "All categories",
    call: "Call",
    site: "Website",
    route: "Directions",
    hours: "Opening hours",
    address: "Address",
    contacts: "Contacts",
    about: "About",
    near: "Nearby",
    owner: "Is this your business?",
    ownerText: "Confirm via Telegram to add photos, a menu and up-to-date hours.",
    ownerBtn: "Confirm in Telegram",
    ownerOk: "✓ Confirmed by owner",
    data: "Data from open sources",
    stale: "Information may be out of date — better call before visiting.",
    wrong: "Found a mistake?",
    wrongLink: "Tell us",
    more: "Show more",
    picks: "Collections",
    prev: "← Back",
    next: "Next →",
  },
  ka: {
    nav: "ადგილები",
    share: "გაზიარება",
    copied: "✓ ბმული დაკოპირდა",
    onMaps: "რუკაზე გახსნა",
    reviews: "შეფასებები",
    leaveReview: "შეფასების დატოვება",
    noReviews: "შეფასებები ჯერ არ არის. ყოფილხართ აქ? გაგვიზიარეთ.",
    reviewHow: "შეფასება Telegram-ით ტოვდება — ასე ვიცავთ ყალბი შეფასებებისგან.",
    noLinks: "საიტი და სოციალური ქსელები ჯერ არ გვაქვს. იცით? მოგვწერეთ.",
    title: "საქართველოს ადგილები: კლინიკები, საჯარო სერვისები, ნოტარიუსები, კაფეები",
    h1: "საქართველოს ადგილები",
    allCities: "ყველა ქალაქი",
    lead: "კლინიკები და აფთიაქები, იუსტიციის სახლი და ნოტარიუსები, სკოლები, კაფეები და სერვისები — მისამართები, ტელეფონები და საათები.",
    search: "სახელი, მომსახურება ან ქუჩა…",
    find: "ძებნა",
    found: "ნაპოვნია",
    nothing: "ვერაფერი ვიპოვეთ. სცადეთ სხვა სიტყვა.",
    all: "ყველა განყოფილება",
    call: "დარეკვა",
    site: "საიტი",
    route: "მარშრუტი",
    hours: "სამუშაო საათები",
    address: "მისამართი",
    contacts: "კონტაქტები",
    about: "ადგილის შესახებ",
    near: "ახლოს",
    owner: "ეს თქვენი დაწესებულებაა?",
    ownerText: "დაადასტურეთ Telegram-ით — შეძლებთ ფოტოების, მენიუს და საათების დამატებას.",
    ownerBtn: "დადასტურება Telegram-ში",
    ownerOk: "✓ დადასტურებულია მფლობელის მიერ",
    data: "მონაცემები ღია წყაროებიდან",
    stale: "ინფორმაცია შეიძლება მოძველებული იყოს — ვიზიტამდე დარეკეთ.",
    wrong: "იპოვეთ შეცდომა?",
    wrongLink: "მოგვწერეთ",
    more: "მეტის ჩვენება",
    picks: "კრებულები",
    prev: "← უკან",
    next: "შემდეგი →",
  },
};
