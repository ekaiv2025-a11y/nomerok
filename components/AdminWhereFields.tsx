"use client";

import { useState } from "react";
import { WhereFields, type WhereValue } from "./WhereFields";

/** Админка: «Где работает» с картой и вторым адресом; значения уходят в форму скрытыми полями. */
export function AdminWhereFields({ initial, city }: { initial: WhereValue; city: string }) {
  const [v, setV] = useState<WhereValue>(initial);
  return (
    <div>
      <WhereFields lang="ru" value={v} onChange={setV} city={city} />
      <p className="mt-1 text-[12px] text-muted">Если точку на карте не поставить, сайт попробует найти адрес сам (нужны улица и дом: «ул. Руставели, 12»).</p>
      <input type="hidden" name="where_set" value="1" />
      <input type="hidden" name="work_mode" value={v.work_mode} />
      <input type="hidden" name="service_area" value={v.service_area} />
      <input type="hidden" name="work_hours" value={v.work_hours} />
      <input type="hidden" name="place_address" value={v.place_address} />
      <input type="hidden" name="place_lat" value={v.place_lat ?? ""} />
      <input type="hidden" name="place_lng" value={v.place_lng ?? ""} />
      <input type="hidden" name="extra_places" value={JSON.stringify(v.extra_places ?? [])} />
    </div>
  );
}
