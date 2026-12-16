-- Правки опубликованных статей специалистов: новая версия ждёт проверки, на сайте пока прежняя (16.12.2026).
alter table public.posts add column if not exists revision jsonb;

-- Просьба автора (Наталья Умнова): убрать лишнюю строку в начале статьи про поясницу.
update public.posts
set body = regexp_replace(body, 'Мобилизация грудного отдела позвоночника сидя: наклон и поворот корпуса с рукой за головой[ \t]*\n?', ''),
    updated_at = now()
where slug = 'bol-v-poyasnitse-ne-vsegda-problema-poyasnitsy'
  and body like '%Мобилизация грудного отдела позвоночника сидя: наклон и поворот корпуса с рукой за головой%';
