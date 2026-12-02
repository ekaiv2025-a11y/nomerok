"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, Search, X } from "lucide-react";
import { getDict, type Locale } from "@/lib/i18n";
import { Map } from "./map/Map";
import type { PlacePoint, WorkMode } from "@/lib/types";
import { MAX_EXTRA_PLACES } from "@/lib/extra-places";
import { cityCenter, cityLabel } from "@/lib/cities";

export type WhereValue = {
  work_mode: WorkMode;
  service_area: string;
  work_hours: string;
  place_address: string;
  place_lat: number | null;
  place_lng: number | null;
  /** второй адрес (необязательно) */
  extra_places: PlacePoint[];
};

const MODES: WorkMode[] = ["at_client", "at_place", "both", "online"];

const P2 = {
  ru: { add: "Добавить второй адрес", title: "Второй адрес", hint: "Если принимаете ещё в одном месте — например, во втором кабинете или салоне.", remove: "Убрать второй адрес" },
  en: { add: "Add a second address", title: "Second address", hint: "If you also see clients at another place — e.g. a second office or salon.", remove: "Remove second address" },
  ka: { add: "მეორე მისამართის დამატება", title: "მეორე მისამართი", hint: "თუ კლიენტებს სხვა ადგილასაც იღებთ — მაგ. მეორე კაბინეტში ან სალონში.", remove: "მეორე მისამართის წაშლა" },
} as const;

type Pt = { address: string; lat: number | null; lng: number | null };

/** Адрес + поиск + точка на карте (используется для основного и второго адреса). */
function PlacePicker({ lang, city, value, onChange, error }: { lang: Locale; city: string; value: Pt; onChange: (v: Pt) => void; error?: string }) {
  const t = getDict(lang).cabinet;
  const [query, setQuery] = useState(value.address);
  const [searching, setSearching] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [focus, setFocus] = useState<[number, number] | null>(null);
  // Сменили город, а точки ещё нет — показываем карту этого города
  useEffect(() => {
    if (value.lat == null) setFocus(cityCenter(city));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city]);

  async function search() {
    if (!query.trim()) return;
    setSearching(true);
    setNotFound(false);
    // Ищем адрес в выбранном городе, если город не написан в самом адресе
    const names = [cityLabel(city, "ru"), cityLabel(city, "en"), cityLabel(city, "ka")];
    const full = names.some((n) => query.toLowerCase().includes(n.toLowerCase())) ? query : `${query}, ${cityLabel(city, "ru")}`;
    const j = await fetch(`/api/geocode?lang=${lang}&q=${encodeURIComponent(full)}`)
      .then((r) => r.json())
      .catch(() => ({}));
    setSearching(false);
    if (j.ok) {
      onChange({ lat: j.lat, lng: j.lng, address: query.trim() });
      setFocus([j.lat, j.lng]);
    } else setNotFound(true);
  }

  async function pick(lat: number, lng: number) {
    onChange({ ...value, lat, lng });
    // Подставим адрес точки, если человек его ещё не ввёл сам
    if (!value.address.trim()) {
      const j = await fetch(`/api/geocode?lang=${lang}&lat=${lat}&lng=${lng}`)
        .then((r) => r.json())
        .catch(() => ({}));
      if (j.ok && j.address) {
        onChange({ lat, lng, address: j.address });
        setQuery(j.address);
      }
    }
  }

  return (
    <>
      <div className="mt-2 flex gap-2">
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            onChange({ ...value, address: e.target.value });
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              search();
            }
          }}
          maxLength={200}
          placeholder="ул. Руставели, 12"
          className="field flex-1"
        />
        <button type="button" onClick={search} disabled={searching} className="btn-ghost h-12 shrink-0 px-4">
          {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} {t.placeSearch}
        </button>
      </div>
      {notFound && <p className="mt-1 text-[13px] text-[#8a6a1f]">{t.placeNotFound}</p>}
      <p className="mt-3 text-[13px] text-muted">{t.placePin}</p>
      <div className="mt-2">
        <Map
          height={300}
          scrollZoom
          editable={{
            value: value.lat != null && value.lng != null ? [value.lat, value.lng] : null,
            onChange: pick,
            focus,
          }}
        />
      </div>
      {error && <p className="mt-1 text-[13px] text-danger">{error}</p>}
    </>
  );
}

/** Кабинет: где работает специалист — выезд, у себя (точка на карте), онлайн. */
export function WhereFields({ lang, value, onChange, error, city = "batumi" }: { lang: Locale; value: WhereValue; onChange: (v: WhereValue) => void; error?: string; city?: string }) {
  const t = getDict(lang).cabinet;
  const p2 = P2[lang];
  const set = (patch: Partial<WhereValue>) => onChange({ ...value, ...patch });
  const needsPlace = value.work_mode === "at_place" || value.work_mode === "both";
  const visits = value.work_mode === "at_client" || value.work_mode === "both";
  const extra = value.extra_places ?? [];
  // второй адрес, пока точка ещё не выбрана, держим отдельно (в value попадают только адреса с точкой)
  const [draft2, setDraft2] = useState<Pt | null>(extra[0] ? { ...extra[0] } : null);
  const setSecond = (v: Pt | null) => {
    setDraft2(v);
    set({ extra_places: v && v.lat != null && v.lng != null ? [{ address: v.address.trim(), lat: v.lat, lng: v.lng }] : [] });
  };

  return (
    <fieldset className="space-y-4 rounded-2xl border border-line p-4">
      <legend className="px-1 text-[15px] font-semibold">{t.whereTitle}</legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {MODES.map((m) => (
          <label
            key={m}
            className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line px-3.5 py-2.5 text-[15px] has-[:checked]:border-brand has-[:checked]:bg-brand-soft"
          >
            <input type="radio" name="work_mode_ui" checked={value.work_mode === m} onChange={() => set({ work_mode: m })} className="h-4 w-4 accent-[#1f6b4f]" />
            {t.modes[m]}
          </label>
        ))}
      </div>

      {visits && (
        <label className="block">
          <span className="text-[14px] font-semibold">{t.serviceArea}</span>
          <input value={value.service_area} onChange={(e) => set({ service_area: e.target.value })} maxLength={200} placeholder={t.serviceAreaPlaceholder} className="field mt-1.5" />
        </label>
      )}

      {needsPlace && (
        <div>
          <span className="text-[14px] font-semibold">{t.placeAddress}</span>
          <span className="mt-0.5 block text-[13px] leading-snug text-muted">{t.placeAddressHint}</span>
          <PlacePicker
            lang={lang}
            city={city}
            value={{ address: value.place_address, lat: value.place_lat, lng: value.place_lng }}
            onChange={(v) => set({ place_address: v.address, place_lat: v.lat, place_lng: v.lng })}
            error={error}
          />
          {MAX_EXTRA_PLACES > 0 &&
            (draft2 ? (
              <div className="mt-5 rounded-xl border border-line p-3">
                <div className="flex items-start gap-2">
                  <div className="grow">
                    <span className="text-[14px] font-semibold">{p2.title}</span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-muted">{p2.hint}</span>
                  </div>
                  <button type="button" onClick={() => setSecond(null)} className="rounded-full p-1.5 text-muted hover:bg-cream" aria-label={p2.remove} title={p2.remove}>
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <PlacePicker lang={lang} city={city} value={draft2} onChange={setSecond} />
              </div>
            ) : (
              <button type="button" onClick={() => setDraft2({ address: "", lat: null, lng: null })} className="btn-ghost mt-4 h-10 px-4 text-[14px]">
                <Plus className="h-4 w-4" /> {p2.add}
              </button>
            ))}
        </div>
      )}

      <label className="block">
        <span className="text-[14px] font-semibold">
          {t.workHours} <span className="font-normal text-muted">{getDict(lang).form.optional}</span>
        </span>
        <input value={value.work_hours} onChange={(e) => set({ work_hours: e.target.value })} maxLength={120} placeholder={t.workHoursPlaceholder} className="field mt-1.5" />
      </label>
    </fieldset>
  );
}
