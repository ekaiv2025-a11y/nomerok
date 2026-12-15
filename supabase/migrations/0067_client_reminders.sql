-- Сезонные напоминания клиентам в Telegram (15.12.2026): «почистить кондиционер», «проверить котёл» и т. п.
-- Клиент сам подписывается по ссылке t.me/бот?start=rem_вид и может отписаться кнопкой.
create table if not exists public.client_reminders (
  chat_id        bigint not null,
  kind           text not null,
  lang           text not null default 'ru',
  created_at     timestamptz not null default now(),
  last_sent_year int,
  primary key (chat_id, kind)
);
alter table public.client_reminders enable row level security;
