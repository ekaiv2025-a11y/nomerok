-- Валюта цены в анкете: лари (по умолчанию) или доллары — ремонт и недвижимость в Батуми часто считают в $ (16.12.2026).
alter table public.masters add column if not exists price_currency text not null default 'GEL';
