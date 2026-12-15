-- «Сообщить, когда появится специалист» (15.12.2026): человек подписывается в боте на раздел и город,
-- бот пишет ему, когда в этом разделе публикуется новая анкета (не чаще раза в 3 дня).
create table if not exists public.category_alerts (
  chat_id     bigint not null,
  cat         text not null,
  city        text not null default 'all',
  lang        text not null default 'ru',
  created_at  timestamptz not null default now(),
  notified_at timestamptz,
  primary key (chat_id, cat, city)
);
create index if not exists category_alerts_cat_idx on public.category_alerts (cat, city);
alter table public.category_alerts enable row level security;
