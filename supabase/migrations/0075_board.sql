-- Доска объявлений (28.12.2026): объявления, переписка покупателя с продавцом, сохранённые поиски.
create table if not exists public.board_items (
  id               uuid primary key default gen_random_uuid(),
  owner_chat_id    bigint not null,                    -- Telegram продавца (или внутренний номер входа по почте/Google)
  seller_key       text not null,                      -- открытый код продавца для страницы «Все объявления продавца»
  seller_type      text not null default 'private',    -- private | company
  contact_name     text,
  contact_phone    text,
  contact_mode     text not null default 'both',       -- both | msg | call
  cat              text not null,
  sub              text not null,
  city             text not null default 'batumi',
  district         text,
  title            text not null,
  description      text,
  price            numeric,
  currency         text not null default 'GEL',
  price_gel        numeric,                            -- примерный пересчёт — только для сортировки и фильтра
  price_kind       text not null default 'fixed',      -- fixed | free | ask
  haggle           boolean not null default false,
  swap             boolean not null default false,
  ship             boolean not null default false,     -- отправит в другой город
  old_price        numeric,
  condition        text,                               -- new | used
  attrs            jsonb not null default '{}',
  year             int,
  mileage          int,
  photos           text[] not null default '{}',
  status           text not null default 'pending',    -- draft | pending | published | archived | sold | hidden
  close_reason     text,
  reports          int not null default 0,
  views            int not null default 0,
  contacts         int not null default 0,
  rank_at          timestamptz not null default now(), -- порядок в ленте: публикация или бесплатное поднятие
  published_at     timestamptz,
  expires_at       timestamptz,
  expire_warned_at timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists board_items_feed on public.board_items (status, rank_at desc);
create index if not exists board_items_cat on public.board_items (status, cat, sub, rank_at desc);
create index if not exists board_items_owner on public.board_items (owner_chat_id, created_at desc);
create index if not exists board_items_seller on public.board_items (seller_key);
alter table public.board_items enable row level security;

create table if not exists public.board_chats (
  id             uuid primary key default gen_random_uuid(),
  code           text unique not null,                 -- короткий код для ответа из Telegram (#c…)
  item_id        uuid not null references public.board_items(id) on delete cascade,
  buyer_chat_id  bigint not null,
  seller_chat_id bigint not null,
  buyer_name     text,
  seller_name    text,
  last_text      text,
  last_at        timestamptz not null default now(),
  buyer_unread   int not null default 0,
  seller_unread  int not null default 0,
  created_at     timestamptz not null default now(),
  unique (item_id, buyer_chat_id)
);
create index if not exists board_chats_buyer on public.board_chats (buyer_chat_id, last_at desc);
create index if not exists board_chats_seller on public.board_chats (seller_chat_id, last_at desc);
alter table public.board_chats enable row level security;

create table if not exists public.board_messages (
  id         bigint generated always as identity primary key,
  chat_id    uuid not null references public.board_chats(id) on delete cascade,
  side       text not null,                            -- buyer | seller
  text       text not null,
  created_at timestamptz not null default now()
);
create index if not exists board_messages_chat on public.board_messages (chat_id, id);
alter table public.board_messages enable row level security;

create table if not exists public.board_alerts (
  id         uuid primary key default gen_random_uuid(),
  chat_id    bigint not null,
  query      jsonb not null default '{}',
  label      text not null,
  created_at timestamptz not null default now()
);
create index if not exists board_alerts_chat on public.board_alerts (chat_id);
alter table public.board_alerts enable row level security;

create or replace function public.board_bump(iid uuid, field text) returns void language plpgsql as $$
begin
  if field = 'views' then update public.board_items set views = views + 1 where id = iid;
  elsif field = 'contacts' then update public.board_items set contacts = contacts + 1 where id = iid;
  end if;
end $$;

-- Сколько объявлений в рубриках (считает база: Supabase отдаёт за раз не больше 1000 строк)
create or replace function public.board_counts(c text default null) returns table (cat text, sub text, n bigint) language sql stable as $$
  select cat, sub, count(*) from public.board_items where status = 'published' and (c is null or city = c) group by cat, sub;
$$;
