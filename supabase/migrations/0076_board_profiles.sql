-- NomerOk — обновление 76: доска объявлений — вход по номеру телефона, профиль продавца, отзывы.
-- Профиль на доске. chat_id — тот же ключ, что у заявок: Telegram человека или внутренний id аккаунта сайта.
create table if not exists public.board_profiles (
  chat_id            bigint primary key,
  key                text not null unique,
  name               text not null default '',
  seller_type        text not null default 'private',
  photo              text,
  phone              text unique,
  phone_verified_at  timestamptz,
  pass_hash          text,
  fails              int not null default 0,
  locked_until       timestamptz,
  notify_chat_id     bigint,
  lang               text not null default 'ru',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists board_profiles_notify on public.board_profiles (notify_chat_id) where notify_chat_id is not null;
alter table public.board_profiles enable row level security;

-- Отзывы о продавцах: только после переписки, на сайте — после проверки
create table if not exists public.board_reviews (
  id              uuid primary key default gen_random_uuid(),
  seller_chat_id  bigint not null,
  author_chat_id  bigint not null,
  author_name     text,
  item_id         uuid references public.board_items(id) on delete set null,
  item_title      text,
  stars           int not null check (stars between 1 and 5),
  outcome         text not null default 'deal',
  text            text,
  reply           text,
  status          text not null default 'pending',
  created_at      timestamptz not null default now()
);
create unique index if not exists board_reviews_once on public.board_reviews (author_chat_id, item_id) where item_id is not null;
create index if not exists board_reviews_seller on public.board_reviews (seller_chat_id, status, created_at desc);
alter table public.board_reviews enable row level security;

-- Коды по номеру телефона: кто получил код в Telegram (номер подтверждён самим Telegram)
alter table public.auth_codes add column if not exists tg_id bigint;
alter table public.auth_codes add column if not exists tg_name text;

-- Сколько СМС отправлено (чтобы никто не потратил весь пакет)
create table if not exists public.sms_log (
  id          bigserial primary key,
  ip_hash     text,
  created_at  timestamptz not null default now()
);
create index if not exists sms_log_at on public.sms_log (created_at desc);
alter table public.sms_log enable row level security;

-- Кто нажал в боте «получить код»: следующий присланный контакт — для этого
create table if not exists public.phone_asks (
  tg_id       bigint primary key,
  lang        text not null default 'ru',
  created_at  timestamptz not null default now()
);
alter table public.phone_asks enable row level security;
