-- Второй адрес специалиста (02.12.2026): принимает в двух местах — например, в двух кабинетах или салонах.
-- [{ "address": "...", "lat": 41.6, "lng": 41.6 }] — сейчас до одного дополнительного адреса.
alter table public.masters add column if not exists extra_places jsonb not null default '[]'::jsonb;
