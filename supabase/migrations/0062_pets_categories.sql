-- Раздел «Животные» (01.12.2026): новые категории petsitter (петситтер и выгул), groomer (груминг),
-- dogtrainer (дрессировка и зоопсихолог). Переносим туда анкеты из «Другое».
update public.masters
   set category = 'petsitter',
       extra_categories = array(select distinct unnest(extra_categories || array['dogtrainer'])),
       updated_at = now()
 where slug = 'veronika-other-urze';

-- Остальные анкеты из «Другое», где явно пишут про передержку / петситтинг / выгул собак
update public.masters
   set category = 'petsitter', updated_at = now()
 where category = 'other'
   and (services || ' ' || about) ~* '(передерж|петситт|пет-ситт|котонян|выгул собак|pet ?sit|dog ?walk)';

update public.masters
   set category = 'groomer', updated_at = now()
 where category = 'other'
   and (services || ' ' || about) ~* '(груминг|грумер)';
