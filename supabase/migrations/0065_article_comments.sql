-- Комментарии к статьям журнала (15.12.2026): без входа на сайт, публикуются после проверки.
-- reply — ответ редакции NomerOk под комментарием.
create table if not exists public.article_comments (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null,
  author_name text not null,
  text        text not null,
  reply       text,
  status      text not null default 'pending' check (status in ('pending', 'published', 'rejected')),
  created_at  timestamptz not null default now()
);
create index if not exists article_comments_slug_idx on public.article_comments (slug, status, created_at);
create index if not exists article_comments_status_idx on public.article_comments (status, created_at desc);
alter table public.article_comments enable row level security;
