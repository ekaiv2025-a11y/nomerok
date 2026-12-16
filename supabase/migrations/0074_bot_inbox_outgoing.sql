-- Переписка в админке (16.12.2026): в bot_inbox храним и наши сообщения людям (direction = 'out'), чтобы видеть весь диалог.
alter table public.bot_inbox add column if not exists direction text not null default 'in';
create index if not exists bot_inbox_chat_idx on public.bot_inbox (chat_id, created_at desc);
