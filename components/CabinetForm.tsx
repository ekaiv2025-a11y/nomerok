"use client";

import { PriceListEditor } from "./PriceListEditor";
import { PriceFromField } from "./PriceFromField";
import { curOf, type Currency } from "@/lib/money";

/* eslint-disable @next/next/no-img-element */
import { PhotoPositioner } from "./PhotoPositioner";
import { posStyle } from "@/lib/photo-pos";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Loader2 } from "lucide-react";
import { SUBCATS } from "@/lib/subcats";
import { CREATIVE_CATS } from "@/lib/links";
import { CATEGORIES, LANGUAGES, PRICE_UNITS, categoryLabel, languageLabel, unitLabel } from "@/lib/categories";
import { MAX_EXTRA_CATEGORIES } from "@/lib/availability";
import { WhereFields, type WhereValue } from "./WhereFields";
import { CITY_LABEL, CityOptions } from "./CitySelect";
import { LinkFields, readLinkFields } from "./SocialLinks";
import type { MasterLinks } from "@/lib/links";
import { resizeImage } from "@/lib/image-resize";
import { getDict, type Locale } from "@/lib/i18n";
import { Field, fc } from "./form-kit";

type Initial = {
  price_list?: import("@/lib/price-list").PriceItem[];
  name: string;
  services: string;
  about: string;
  credentials: string;
  experience_years: number | null;
  price_from: number | null;
  price_unit: string;
  price_currency?: string;
  languages: string[];
  telegram: string | null;
  whatsapp: boolean;
  notify_requests: boolean;
  photo_url: string | null;
  category: string;
  city: string;
  links: MasterLinks;
  extra_categories: string[];
  /** уточнения «направление:вид», например photo:interior */
  subcats: string[];
  where: WhereValue;
};

const SUB_T = {
  ru: { title: (c: string) => `Что именно вы делаете — ${c.toLowerCase()}`, hint: "Отметьте всё подходящее: это видно под вашим именем, и клиенты находят вас по этим фильтрам в каталоге." },
  en: { title: (c: string) => `What exactly you do — ${c}`, hint: "Tick everything that fits: it shows under your name and clients find you by these filters." },
  ka: { title: (c: string) => `კონკრეტულად რას აკეთებთ — ${c}`, hint: "მონიშნეთ ყველაფერი შესაბამისი: ჩანს სახელის ქვეშ და კლიენტები ამ ფილტრებით გპოულობენ." },
} as const;

const MAIN_CAT = {
  ru: { label: "Основное направление", hint: "Показывается под именем и определяет раздел каталога. Если вы в нескольких — остальные отметьте ниже." },
  en: { label: "Main category", hint: "Shown under your name and decides your catalog section. Add others below." },
  ka: { label: "ძირითადი მიმართულება", hint: "ჩანს სახელის ქვეშ და განსაზღვრავს კატალოგის განყოფილებას. დანარჩენი მონიშნეთ ქვემოთ." },
} as const;

export function CabinetForm({ lang, phone, initial }: { lang: Locale; phone: string; initial: Initial }) {
  const d = getDict(lang);
  const t = d.cabinet;
  const j = d.join;
  const opt = d.form.optional;
  const router = useRouter();
  const [photo, setPhoto] = useState(initial.photo_url);
  const [cur, setCur] = useState<Currency>(curOf(initial));
  const [photoState, setPhotoState] = useState<"idle" | "loading">("idle");
  const [photoError, setPhotoError] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [extra, setExtra] = useState<string[]>(initial.extra_categories ?? []);
  const [mainCat, setMainCat] = useState(initial.category);
  const [subs, setSubs] = useState<string[]>(initial.subcats ?? []);
  const toggleSub = (key: string) => setSubs((cur) => (cur.includes(key) ? cur.filter((x) => x !== key) : [...cur, key]));
  const subCats = [mainCat, ...extra.filter((c) => c !== mainCat)].filter((c) => SUBCATS[c]?.length);
  const [where, setWhere] = useState<WhereValue>(initial.where);
  const [city, setCity] = useState(initial.city || "batumi");
  function toggleExtra(id: string) {
    setExtra((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= MAX_EXTRA_CATEGORIES ? cur : [...cur, id]));
  }

  async function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.files?.[0];
    if (!raw) return;
    const file = await resizeImage(raw, 800);
    setPhotoError("");
    setPhotoState("loading");
    const fd = new FormData();
    fd.append("photo", file);
    fd.append("lang", lang);
    try {
      const res = await fetch("/api/cabinet/photo", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!data.ok) throw new Error(data.error || t.photoError);
      setPhoto(data.url);
      router.refresh();
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : t.photoError);
    } finally {
      setPhotoState("idle");
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const num = (k: string) => {
      const v = String(f.get(k) ?? "").trim();
      return v === "" ? null : v;
    };
    setState("saving");
    setErrors({});
    setMessage("");
    try {
      const res = await fetch("/api/cabinet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lang,
          name: f.get("name"),
          phone: f.get("phone"),
          services: f.get("services"),
          about: f.get("about"),
          credentials: f.get("credentials"),
          experience_years: num("experience_years"),
          price_from: num("price_from"),
          price_unit: f.get("price_unit"),
          price_currency: f.get("price_currency"),
          price_list: (() => {
            try {
              return JSON.parse(String(f.get("price_list") ?? "[]"));
            } catch {
              return [];
            }
          })(),
          languages: f.getAll("languages"),
          telegram: f.get("telegram"),
          whatsapp: f.get("whatsapp") === "on",
          category: mainCat,
          extra_categories: extra.filter((c) => c !== mainCat),
          subcats: subs.filter((k) => subCats.includes(k.split(":")[0])),
          city: f.get("city"),
          links: readLinkFields(f),
          ...where,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (data.ok) {
        setState("saved");
        router.refresh();
        setTimeout(() => setState("idle"), 2500);
        return;
      }
      if (data.fields) {
        setErrors(data.fields);
        setMessage(d.form.checkFields);
      } else setMessage(data.error || d.form.sendError);
      setState("error");
    } catch {
      setMessage(d.form.netError);
      setState("error");
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5 rounded-2xl border border-line p-5 sm:p-6" noValidate>
      <div className="flex items-center gap-4">
        <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-cream">
          {photo ? (
            <img src={photo.split("#")[0]} alt="" className="h-full w-full object-cover" style={posStyle(photo)} />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-muted">
              <Camera className="h-8 w-8" />
            </div>
          )}
          {photoState === "loading" && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/70">
              <Loader2 className="h-6 w-6 animate-spin text-brand" />
            </div>
          )}
        </div>
        <div>
          <p className="text-[14px] font-semibold">{t.photo}</p>
          <p className="mt-0.5 text-[13px] text-muted">{t.photoHint}</p>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPhoto} />
          <button type="button" onClick={() => fileRef.current?.click()} className="btn-ghost mt-2 h-9 px-4 text-[13px]" disabled={photoState === "loading"}>
            {photo ? t.photoChange : t.photoUpload}
          </button>
          {photoError && <p className="mt-1 text-[13px] text-danger">{photoError}</p>}
          {photo && photoState === "idle" && (
            <PhotoPositioner
              key={photo.split("#")[0]}
              url={photo}
              lang={lang}
              onSave={async (y) => {
                const res = await fetch("/api/cabinet/photo", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ y }) }).catch(() => null);
                const data = res ? await res.json().catch(() => ({})) : {};
                if (data.ok) {
                  setPhoto(data.url);
                  router.refresh();
                }
                return !!data.ok;
              }}
            />
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label={j.name} error={errors.name}>
          <input name="name" defaultValue={initial.name} className={fc(errors.name)} />
        </Field>
        <Field label={t.phone} hint={t.phoneNote} error={errors.phone}>
          <input name="phone" type="tel" inputMode="tel" defaultValue={phone} className={fc(errors.phone)} />
        </Field>
      </div>
      <Field label={j.services} hint={j.servicesHint} error={errors.services}>
        <textarea name="services" rows={5} defaultValue={initial.services} className={fc(errors.services)} />
      </Field>
      <Field label={j.about} optional={opt} hint={j.aboutHint} error={errors.about}>
        <textarea name="about" rows={4} defaultValue={initial.about} className={fc(errors.about)} />
      </Field>
      <Field label={j.credentials} optional={opt} hint={j.credentialsHint} error={errors.credentials}>
        <textarea name="credentials" rows={3} defaultValue={initial.credentials} className={fc(errors.credentials)} />
      </Field>
      <div className="grid grid-cols-2 gap-5 sm:grid-cols-3">
        <Field label={j.experience} optional={opt} error={errors.experience_years}>
          <input name="experience_years" type="number" min={0} max={70} defaultValue={initial.experience_years ?? ""} className={fc(errors.experience_years)} />
        </Field>
        <Field label={j.priceFrom} optional={opt} error={errors.price_from}>
          <PriceFromField defaultValue={initial.price_from} cur={cur} onCur={setCur} className={fc(errors.price_from)} lang={lang} />
        </Field>
        <Field label={j.per}>
          <select name="price_unit" defaultValue={initial.price_unit} className="field">
            {PRICE_UNITS.map((u) => (
              <option key={u} value={u}>
                {j.perUnit(unitLabel(u, lang))}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <PriceListEditor initial={initial.price_list} lang={lang} cur={cur} />
      <fieldset>
        <legend className="text-[14px] font-semibold">{j.languages}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {LANGUAGES.map((l) => (
            <label key={l} className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line px-3.5 py-2 text-[14px] has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
              <input type="checkbox" name="languages" value={l} defaultChecked={initial.languages.includes(l)} className="accent-[#1f6b4f]" />
              {languageLabel(l, lang)}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label={CITY_LABEL[lang]}>
        <select name="city" value={city} onChange={(e) => setCity(e.target.value)} className={fc()}>
          <CityOptions lang={lang} />
        </select>
      </Field>
      <Field label={j.telegram} optional={opt} error={errors.telegram}>
        <input name="telegram" defaultValue={initial.telegram ? "@" + initial.telegram : ""} className={fc(errors.telegram)} autoCapitalize="off" />
      </Field>
      <WhereFields lang={lang} value={where} onChange={setWhere} error={errors.place} city={city} />
      <LinkFields lang={lang} initial={initial.links} creative={[mainCat, ...extra].some((c) => CREATIVE_CATS.includes(c))} />
      <label className="block">
        <span className="text-[14px] font-semibold">{MAIN_CAT[lang].label}</span>
        <span className="mt-0.5 block text-[13px] leading-snug text-muted">{MAIN_CAT[lang].hint}</span>
        <select value={mainCat} onChange={(e) => (setMainCat(e.target.value), setExtra((cur) => cur.filter((c) => c !== e.target.value)))} className="field mt-1.5">
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label[lang]}
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend className="text-[14px] font-semibold">
          {t.extraTitle} <span className="font-normal text-muted">{opt}</span>
        </legend>
        <p className="mt-0.5 text-[13px] leading-snug text-muted">{t.extraHint}</p>
        <p className="mt-2 text-[13px]">
          {categoryLabel(mainCat, lang)} · <b>{extra.length}/{MAX_EXTRA_CATEGORIES}</b>
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {CATEGORIES.filter((c) => c.id !== mainCat && c.id !== "other").map((c) => {
            const on = extra.includes(c.id);
            const disabled = !on && extra.length >= MAX_EXTRA_CATEGORIES;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => toggleExtra(c.id)}
                disabled={disabled}
                aria-pressed={on}
                className={`rounded-full border px-3 py-1.5 text-[13px] ${on ? "border-brand bg-brand-soft font-semibold text-brand-dark" : "border-line"} ${disabled ? "opacity-40" : "hover:border-brand"}`}
              >
                {on ? "✓ " : ""}
                {c.label[lang]}
              </button>
            );
          })}
        </div>
        {errors.extra_categories && <p className="mt-1 text-[13px] text-danger">{errors.extra_categories}</p>}
      </fieldset>
      {subCats.map((c) => (
        <fieldset key={c}>
          <legend className="text-[14px] font-semibold">
            {SUB_T[lang].title(categoryLabel(c, lang))} <span className="font-normal text-muted">{opt}</span>
          </legend>
          <p className="mt-0.5 text-[13px] leading-snug text-muted">{SUB_T[lang].hint}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {SUBCATS[c].map((sc) => {
              const key = `${c}:${sc.id}`;
              const on = subs.includes(key);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleSub(key)}
                  aria-pressed={on}
                  className={`rounded-full border px-3 py-1.5 text-[13px] ${on ? "border-brand bg-brand-soft font-semibold text-brand-dark" : "border-line hover:border-brand"}`}
                >
                  {on ? "✓ " : ""}
                  {sc.label[lang]}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      {message && <p className="rounded-xl bg-[#fdecea] p-3 text-[14px] text-danger">{message}</p>}
      <button type="submit" disabled={state === "saving"} className="btn-primary h-12 w-full">
        {state === "saving" && <Loader2 className="h-4 w-4 animate-spin" />}
        {state === "saved" ? t.saved : t.save}
      </button>
    </form>
  );
}
