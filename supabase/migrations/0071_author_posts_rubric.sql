-- Статьи специалистов по ошибке попадали в «Специалистам» (это было значение по умолчанию в кабинете).
-- Переносим их в рубрику по направлению автора: здоровье, дом, семья или жизнь в Грузии (16.12.2026).
update public.posts p set rubric = case
  when m.category in ('plumber','electrician','repair','inspection','handyman','aircon','appliances','furniture','cleaning','moving') then 'home'
  when m.category in ('nanny','tutor','speech','languages','music','vet','petsitter','groomer','dogtrainer') then 'family'
  when m.category in ('doctor','dentist','psychologist','massage','beauty','tattoo','fitness') then 'health'
  else 'life' end
from public.masters m
where p.author_master_id = m.id and p.rubric = 'pros';
