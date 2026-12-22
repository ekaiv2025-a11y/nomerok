import type { MasterLinks } from "./links";
import type { Locale } from "./i18n/config";

export type MasterStatus = "pending" | "published" | "hidden" | "rejected";
export type RequestStatus = "new" | "sent" | "taken" | "in_work" | "done" | "spam";

export type WorkMode = "at_client" | "at_place" | "both" | "online";
/** Фото работы; sec — раздел портфолио (вид работ из lib/subcats, например «interior»). */
export type PortfolioItem = { url: string; caption: string; sec?: string };
/** Дополнительный адрес, где принимает специалист */
export type PlacePoint = { address: string; lat: number; lng: number };
export type DocKind = "diploma" | "certificate" | "license" | "other";
export type DocStatus = "pending" | "verified" | "rejected";
/** Документ специалиста. path — путь в закрытом хранилище (открывается по временной ссылке). */
export type MasterDocument = {
  id: string;
  path: string;
  title: string;
  kind: DocKind;
  type: "image" | "pdf";
  /** Показывать клиентам (после проверки). Иначе — только для проверки администрацией. */
  public: boolean;
  status: DocStatus;
  uploaded_at: string;
};
/** Документ для страницы специалиста: только проверенные и открытые. */
export type PublicDocument = { id: string; title: string; kind: DocKind; type: "image" | "pdf"; url: string };

export type Master = {
  id: string;
  slug: string;
  name: string;
  category: string;
  services: string;
  about: string;
  /** Образование, лицензия, место работы — важно для врачей, юристов, репетиторов */
  credentials: string;
  experience_years: number | null;
  languages: string[];
  price_from: number | null;
  price_unit: string;
  /** валюта цены: GEL (по умолчанию) или USD */
  price_currency?: string;
  phone: string;
  telegram: string | null;
  whatsapp: boolean;
  photo_url: string | null;
  status: MasterStatus;
  admin_note: string;
  consent_at: string | null;
  /** Язык, на котором специалист заполнял анкету — на нём пишет бот */
  lang: Locale;
  /** Telegram: чат со специалистом (появляется после /start в боте) */
  tg_chat_id: number | null;
  tg_username: string | null;
  /** Секретный код для ссылки t.me/бот?start=m_… */
  tg_link_token: string;
  /** Когда номер подтверждён через Telegram */
  phone_verified_at: string | null;
  /** Telegram подтверждён, но в анкете другой номер (см. бот) */
  tg_verified_at?: string | null;
  /** Вход через почту/Google/Facebook (lib/accounts.ts) */
  account_id?: string | null;
  /** Почта для заявок (если нет Telegram) и когда она подтверждена */
  email?: string | null;
  email_verified_at?: string | null;
  /** короткая ссылка nomerok.ge/<short> */
  short?: string | null;
  slots?: { d: string; t: string }[];
  /** Уточнения направлений, выбранные специалистом (id из lib/subcats) — если пусто, определяются по тексту */
  subcats?: string[];
  /** Получать ли новые заявки своей категории */
  notify_requests: boolean;
  /** Дополнительные направления (до 3), по ним тоже приходят заявки */
  extra_categories: string[];
  /** «В отпуске / не принимаю заявки» — до даты away_until (или без срока) */
  is_away: boolean;
  away_until: string | null;
  /** Последняя активность: бот, кабинет, отклик на заявку */
  last_active_at: string | null;
  inactive_warned_at: string | null;
  /** сколько напоминаний «как у вас дела?» уже отправлено (0047) */
  inactive_nudges?: number;
  /** Профиль в архиве — клиенты его не видят */
  archived_at: string | null;
  archived_reason: "inactive" | "missed" | "admin" | "deleted" | null;
  /** Личных заявок подряд без ответа */
  missed_direct: number;
  /** Фото работ (до 12) */
  portfolio: PortfolioItem[];
  /** Где работает: выезд к клиенту, у себя, и то и другое, онлайн */
  work_mode: WorkMode;
  /** Город (id из lib/cities), по умолчанию batumi */
  city: string;
  /** Соцсети, Telegram-канал, сайт */
  links: MasterLinks;
  /** Точка, где принимает (показывается на карте) */
  place_address: string;
  place_lat: number | null;
  place_lng: number | null;
  /** Второй адрес (сейчас до одного), см. lib/extra-places.ts */
  extra_places: PlacePoint[];
  /** Районы выезда */
  service_area: string;
  work_hours: string;
  documents: MasterDocument[];
  /** Когда отправили недельную сводку в бот */
  stats_sent_at: string | null;
  /** Прайс: строки «услуга — цена от» (0050) */
  price_list?: import("./price-list").PriceItem[];
  /** Анкета составлена редакцией по открытым данным (0048) */
  source_url?: string | null;
  imported_at?: string | null;
  created_at: string;
  updated_at: string;
};

/** То, что можно показывать посетителю сайта: без телефона и служебных полей. */
export type PublicMaster = Pick<
  Master,
  | "id"
  | "slug"
  | "name"
  | "category"
  | "services"
  | "about"
  | "credentials"
  | "experience_years"
  | "languages"
  | "price_from"
  | "price_unit"
  | "price_currency"
  | "price_list"
  | "photo_url"
  | "created_at"
  | "updated_at"
  | "extra_categories"
  | "away_until"
  | "portfolio"
  | "work_mode"
  | "place_address"
  | "place_lat"
  | "place_lng"
  | "extra_places"
  | "service_area"
  | "work_hours"
  | "city"
  | "links"
> & { /** анкету составила редакция по открытым данным (сайт клиники), контакт — клиники */ imported?: boolean; source_url?: string | null; docs_verified: boolean; has_tg: boolean; active?: "today" | "week" | null; seen_days?: number | null; /** давно не заходил: 1 — больше 30 дней, 2 — больше 60 (в конец каталога) */ quiet?: 0 | 1 | 2; /** не отвечает на личные заявки — кнопки «Написать через сайт» нет, контакты остаются */ direct_off?: boolean; slots?: { d: string; t: string }[]; short?: string | null; away: boolean; verified: boolean; demo: boolean; rating: number | null; reviews: number; bonus?: boolean; bonusText?: string; bonusKind?: "ref" | "repost"; taken30?: number; /** «Отвечает быстро» — обычно откликается на заявки в течение часа */ fast?: boolean; /** короткое «чем занимается» для карточки, посчитано на сервере */ summary?: string; subcats?: string[]; /** имя в оригинале, если показали транслитом */ name_orig?: string; /** анкета переведена автоматически с этого языка */ tr_from?: Locale };

export type MasterContacts = {
  phone: string;
  telegram: string | null;
  whatsapp: boolean;
};

export type ClientRequest = {
  id: string;
  category: string;
  description: string;
  when_text: string;
  name: string;
  phone: string;
  master_id: string | null;
  status: RequestStatus;
  admin_note: string;
  lang: Locale;
  client_tg_chat_id: number | null;
  city: string;
  client_link_token: string;
  sent_count: number;
  /** Когда клиенту отправили вопрос «Удалось договориться?» */
  followup_at: string | null;
  /** agreed — договорились, none — никто не помог, closed — заявка больше не нужна */
  /** дом или ЖК, если клиент указал (для «Работал в вашем ЖК») */
  building?: string | null;
  outcome: "agreed" | "none" | "closed" | null;
  outcome_master_id: string | null;
  outcome_at: string | null;
  review_invited_at: string | null;
  direct_checked_at: string | null;
  /** фото от клиента (ссылки) */
  photos?: string[];
  /** ждёт, пока клиент подключит Telegram или войдёт на сайт — до этого специалистам не рассылается */
  pending_client?: boolean;
  /** одобрена администратором (0055); null — ждёт одобрения, специалистам не рассылается */
  approved_at?: string | null;
  created_at: string;
};

export type RequestResponse = { id: number; request_id: string; master_id: string; created_at: string };

export type NewMaster = Omit<
  Master,
  "id" | "slug" | "created_at" | "updated_at" | "admin_note" | "tg_chat_id" | "tg_username" | "tg_link_token" | "phone_verified_at" | "notify_requests" | "lang" | "extra_categories" | "is_away" | "away_until" | "last_active_at" | "inactive_warned_at" | "inactive_nudges" | "archived_at" | "archived_reason" | "missed_direct" | "portfolio" | "work_mode" | "place_address" | "place_lat" | "place_lng" | "extra_places" | "service_area" | "work_hours" | "documents" | "stats_sent_at" | "city" | "links"
> & {
  admin_note?: string;
  lang?: Locale;
};

export type NewRequest = Pick<ClientRequest, "category" | "description" | "when_text" | "name" | "phone" | "master_id"> & { lang?: Locale; city?: string };

export type ReviewStatus = "pending" | "published" | "rejected";
export type Review = {
  id: string;
  master_id: string;
  request_id: string | null;
  author_name: string;
  author_chat_id: number;
  rating: number;
  text: string;
  photos: string[];
  status: ReviewStatus;
  reply: string;
  reply_at: string | null;
  created_at: string;
};
export type PublicReview = Pick<Review, "id" | "author_name" | "rating" | "text" | "photos" | "reply" | "reply_at" | "created_at">;

export type ComplaintStatus = "new" | "in_review" | "resolved" | "rejected";
export type Complaint = {
  id: string;
  master_id: string | null;
  master_name: string;
  reason: string;
  text: string;
  contact: string;
  photos: string[];
  status: ComplaintStatus;
  admin_note: string;
  created_at: string;
};
