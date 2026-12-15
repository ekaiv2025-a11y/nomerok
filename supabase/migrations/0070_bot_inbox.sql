-- Ответы людей боту (15.12.2026): то, что раньше приходило админу только в Telegram, теперь видно и в админке «Отклики».
create table if not exists public.bot_inbox (
  id         bigserial primary key,
  created_at timestamptz not null default now(),
  chat_id    bigint not null,
  name       text not null default '',
  username   text,
  master_id  uuid,
  text       text not null default ''
);
create index if not exists bot_inbox_created_idx on public.bot_inbox (created_at desc);
alter table public.bot_inbox enable row level security;
