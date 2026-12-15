-- «Работал в вашем ЖК» (15.12.2026): клиент может указать дом или жилой комплекс в заявке.
-- Когда клиент подтверждает, что договорился со специалистом, ЖК показывается в анкете специалиста и на странице ЖК.
alter table public.requests add column if not exists building text;
create index if not exists requests_building_idx on public.requests (outcome_master_id) where building is not null and outcome = 'agreed';
