-- Раздел «Автосервис и ремонт авто» (07.12.2026). Переносим из «Другое» анкету Алексея Ваулина (Garage F1)
-- и другие анкеты из «Другое», где явно пишут про ремонт машин.
update public.masters
   set category = 'autoservice', updated_at = now()
 where slug = 'aleksei-vaulin-other-n4js';

update public.masters
   set category = 'autoservice', updated_at = now()
 where category = 'other'
   and (services || ' ' || about) ~* '(автосервис|автомехан|ремонт (авто|машин|двигател|акпп|ходов)|ремонт акпп|ремонт двигател|шиномонтаж|автоэлектрик)';
