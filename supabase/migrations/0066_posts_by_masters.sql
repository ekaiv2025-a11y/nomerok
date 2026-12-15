-- Статьи от специалистов (15.12.2026): специалист пишет статью в кабинете, админ проверяет и публикует.
-- status: draft | pending (на проверке) | published | rejected (отклонена, причина в reject_reason)
alter table public.posts add column if not exists author_master_id uuid references public.masters(id) on delete set null;
alter table public.posts add column if not exists reject_reason text;
create index if not exists posts_author_idx on public.posts (author_master_id, created_at desc);
