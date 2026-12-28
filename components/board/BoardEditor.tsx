"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Camera, ChevronLeft, ChevronRight, Loader2, Star, X } from "lucide-react";
import { BOARD_CATS, BOARD_PHOTOS, CONDITION, SELLER, catOf, subOf, suggestSubs, type BoardCurrency, type BoardItem } from "@/lib/board";
import { BT } from "@/lib/board-text";
import { CITIES } from "@/lib/cities";
import type { Locale } from "@/lib/i18n/config";
import { resizeImage } from "@/lib/image-resize";
import { DISTRICTS } from "@/lib/realty";
import { DropZone } from "../DropZone";
import { Img } from "../Img";
import { BoardIcon } from "./BoardIcon";

type F = {
  title: string;
  cat: string;
  sub: string;
  condition: "new" | "used";
  attrs: Record<string, string>;
  description: string;
  price_kind: "fixed" | "free" | "ask";
  price: string;
  currency: BoardCurrency;
  haggle: boolean;
  swap: boolean;
  ship: boolean;
  city: string;
  district: string;
  seller_type: "private" | "company";
  contact_name: string;
  contact_phone: string;
  contact_mode: "both" | "msg" | "call";
};

/** Форма объявления: название → рубрика → параметры → фото → цена → место → контакты. */
export function BoardEditor({ lang, initial, start, contact }: { lang: Locale; initial?: BoardItem | null; start: { cat: string; sub: string; city: string }; contact: { name: string; phone: string } }) {
  const t = BT[lang];
  const router = useRouter();
  const [f, setF] = useState<F>(() => ({
    title: initial?.title ?? "",
    cat: initial?.cat ?? start.cat,
    sub: initial?.sub ?? start.sub,
    condition: initial?.condition ?? "used",
    attrs: { ...(initial?.attrs ?? {}), ...(initial?.year ? { year: String(initial.year) } : {}), ...(initial?.mileage != null ? { mileage: String(initial.mileage) } : {}) },
    description: initial?.description ?? "",
    price_kind: initial?.price_kind ?? "fixed",
    price: initial?.price != null ? String(initial.price) : "",
    currency: initial?.currency ?? "GEL",
    haggle: initial?.haggle ?? false,
    swap: initial?.swap ?? false,
    ship: initial?.ship ?? false,
    city: initial?.city ?? start.city,
    district: initial?.district ?? "",
    seller_type: initial?.seller_type ?? "private",
    contact_name: initial?.contact_name ?? contact.name,
    contact_phone: initial?.contact_phone ?? contact.phone,
    contact_mode: initial?.contact_mode ?? "both",
  }));
  const [photos, setPhotos] = useState<string[]>(initial?.photos ?? []);
  const [up, setUp] = useState<[number, number] | null>(null);
  const [picking, setPicking] = useState<string | null>(null); // открытая рубрика в выборе
  const [busy, setBusy] = useState<"" | "pub" | "draft">("");
  const [err, setErr] = useState<{ field: string; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof F>(k: K, v: F[K]) => {
    setF((x) => ({ ...x, [k]: v }));
    if (err?.field === k) setErr(null);
  };
  const sub = subOf(f.cat, f.sub);
  const cat = catOf(f.cat);
  const job = f.cat === "jobs";
  const hints = sub ? [] : suggestSubs(f.title);
  const pick = (c: string, s: string) => {
    setF((x) => ({ ...x, cat: c, sub: s, attrs: x.sub === s ? x.attrs : {}, ...(c === "jobs" && x.price_kind === "free" ? { price_kind: "ask" as const } : {}) }));
    setPicking(null);
    if (err?.field === "cat") setErr(null);
  };

  async function addFiles(list: FileList | null) {
    if (!list?.length || up) return;
    setErr(null);
    const files = Array.from(list).slice(0, BOARD_PHOTOS - photos.length);
    for (const [n, file] of files.entries()) {
      setUp([n + 1, files.length]);
      const r = await (async () => {
        const fd = new FormData();
        fd.append("photo", await resizeImage(file));
        return (await fetch("/api/board/photo", { method: "POST", body: fd })).json();
      })().catch(() => null);
      if (r?.ok) setPhotos((p) => [...p, r.url].slice(0, BOARD_PHOTOS));
      else setErr({ field: "photos", text: r?.error ?? t.err.net });
    }
    setUp(null);
    if (fileRef.current) fileRef.current.value = "";
  }
  const move = (n: number, d: -1 | 1) =>
    setPhotos((p) => {
      const x = [...p];
      [x[n], x[n + d]] = [x[n + d], x[n]];
      return x;
    });

  function fail(field: string, text: string) {
    setErr({ field, text });
    document.getElementById(`be-${field}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  /** Те же проверки, что на сервере, — чтобы подсказать сразу и показать место. */
  function check(): [string, string] | null {
    if (f.title.trim().length < 3) return ["title", t.err.title];
    if (!sub) return ["cat", t.err.cat];
    if (!job && !photos.length) return ["photos", t.err.photo];
    if (f.description.trim().length < 10) return ["description", t.err.desc];
    if (f.price_kind === "fixed" && !(Number(f.price.replace(/[\s\u00a0]/g, "").replace(",", ".")) > 0)) return ["price", t.err.price];
    if (f.contact_mode !== "msg" && f.contact_phone.replace(/\D/g, "").length < 9) return ["phone", t.err.phone];
    return null;
  }
  async function save(publish: boolean) {
    if (busy || up) return;
    const bad = publish ? check() : f.title.trim().length < 3 ? (["title", t.err.title] as [string, string]) : !sub ? (["cat", t.err.cat] as [string, string]) : null;
    if (bad) return fail(...bad);
    setBusy(publish ? "pub" : "draft");
    setErr(null);
    const d = await fetch("/api/board/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, photos, id: initial?.id, publish, lang }) })
      .then((r) => r.json())
      .catch(() => null);
    if (!d?.ok) {
      setBusy("");
      return fail(d?.field ?? "submit", d?.error ?? t.err.net);
    }
    router.push(`/${lang}/board/my?${d.status === "draft" ? "tab=draft&" : ""}saved=${d.status === "pending" ? "pending" : "1"}`);
    router.refresh();
  }

  const E = ({ k }: { k: string }) =>
    err?.field === k ? (
      <p className="mt-1.5 text-[14px] text-danger" role="alert">
        {err.text}
      </p>
    ) : null;
  const h = "text-[17px] font-bold";
  const chip = (on: boolean) => `rounded-full border px-4 py-2 text-[14.5px] font-medium transition ${on ? "border-brand bg-brand text-white" : "border-line bg-white hover:border-brand"}`;
  const checkbox = (k: "haggle" | "swap" | "ship", label: string) => (
    <label className="flex cursor-pointer items-center gap-2.5 py-1 text-[15px]">
      <input type="checkbox" checked={f[k]} onChange={(e) => set(k, e.target.checked)} className="h-5 w-5 accent-[#1f6b4f]" />
      {label}
    </label>
  );
  return (
    <div className="space-y-8">
      <section id="be-title">
        <label className={h} htmlFor="be-t">
          {t.fTitle}
        </label>
        <input id="be-t" value={f.title} onChange={(e) => set("title", e.target.value)} maxLength={80} placeholder={t.fTitlePh} className={`field mt-2 h-12 ${err?.field === "title" ? "field-error" : ""}`} />
        <p className="mt-1.5 text-[13.5px] text-muted">{t.fTitleHint}</p>
        <E k="title" />
      </section>

      <section id="be-cat">
        <h2 className={h}>{t.fCat}</h2>
        {sub && cat && picking == null ? (
          <div className="mt-2 flex items-center gap-3 rounded-2xl bg-brand-soft px-4 py-3">
            <BoardIcon name={cat.icon} className="h-6 w-6 shrink-0 text-brand" />
            <span className="min-w-0 flex-1 text-[15px]">
              <span className="block text-[13px] text-muted">{cat.label[lang]}</span>
              <span className="font-semibold">{sub.label[lang]}</span>
            </span>
            <button type="button" onClick={() => setPicking(cat.id)} className="text-[14px] font-semibold text-brand hover:underline">
              {t.fChange}
            </button>
          </div>
        ) : (
          <>
            {hints.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="text-[14px] text-muted">{t.fSuggest}</span>
                {hints.map((x) => (
                  <button key={x.sub} type="button" onClick={() => pick(x.cat, x.sub)} className="rounded-full bg-accent px-4 py-2 text-[14.5px] font-semibold text-ink hover:bg-[#cf9620]">
                    {subOf(x.cat, x.sub)!.label[lang]}
                  </button>
                ))}
              </div>
            )}
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {BOARD_CATS.map((c) => (
                <div key={c.id} className={`rounded-2xl border ${picking === c.id ? "border-brand sm:col-span-2" : "border-line"}`}>
                  <button type="button" aria-expanded={picking === c.id} onClick={() => setPicking(picking === c.id ? "" : c.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] font-semibold">
                    <BoardIcon name={c.icon} className="h-6 w-6 shrink-0 text-brand" />
                    <span className="flex-1">{c.label[lang]}</span>
                    <ChevronRight className={`h-5 w-5 text-muted transition ${picking === c.id ? "rotate-90" : ""}`} />
                  </button>
                  {picking === c.id && (
                    <div className="flex flex-wrap gap-2 px-4 pb-4">
                      {c.subs.map((s) => (
                        <button key={s.id} type="button" onClick={() => pick(c.id, s.id)} className={chip(f.sub === s.id && f.cat === c.id)}>
                          {s.label[lang]}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <p className="mt-2 text-[13.5px] text-muted">{t.fOutside}</p>
          </>
        )}
        <E k="cat" />
      </section>

      {sub && ((sub.attrs?.length ?? 0) > 0 || !sub.noCondition) && (
        <section>
          <h2 className={h}>{t.params}</h2>
          {!sub.noCondition && (
            <div className="mt-2 flex gap-2" role="group" aria-label={t.condition}>
              {(["used", "new"] as const).map((k) => (
                <button key={k} type="button" aria-pressed={f.condition === k} onClick={() => set("condition", k)} className={chip(f.condition === k)}>
                  {CONDITION[k][lang]}
                </button>
              ))}
            </div>
          )}
          {(sub.attrs?.length ?? 0) > 0 && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {sub.attrs!.map((a) => (
                <label key={a.k} className="block text-[14px] font-medium">
                  {a.label[lang]}
                  {a.unit ? `, ${a.unit[lang]}` : ""}
                  {a.type === "select" ? (
                    <select value={f.attrs[a.k] ?? ""} onChange={(e) => set("attrs", { ...f.attrs, [a.k]: e.target.value })} className="field mt-1.5 h-11">
                      <option value="">{t.select}</option>
                      {a.options!.map(([k, x]) => (
                        <option key={k} value={k}>
                          {x[lang]}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input value={f.attrs[a.k] ?? ""} onChange={(e) => set("attrs", { ...f.attrs, [a.k]: a.type === "int" ? e.target.value.replace(/\D/g, "") : e.target.value })} inputMode={a.type === "int" ? "numeric" : undefined} maxLength={a.type === "int" ? 7 : 60} className="field mt-1.5 h-11" />
                  )}
                </label>
              ))}
            </div>
          )}
        </section>
      )}

      <section id="be-photos">
        <h2 className={h}>
          {t.fPhotos} <span className="font-normal text-muted">{photos.length}/{BOARD_PHOTOS}</span>
        </h2>
        <p className="mt-1 text-[13.5px] text-muted">{t.fPhotosHint}</p>
        <DropZone onFiles={addFiles} label={t.fAdd}>
          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {photos.map((u, n) => (
              <div key={u} className="relative aspect-square overflow-hidden rounded-xl bg-cream">
                <Img src={u} alt="" sizes="160px" className="object-cover" />
                {n === 0 && <span className="absolute left-1.5 top-1.5 rounded-full bg-brand px-2 py-0.5 text-[11px] font-semibold text-white">{t.fCover}</span>}
                <button type="button" onClick={() => setPhotos((p) => p.filter((x) => x !== u))} aria-label={t.fRemove} title={t.fRemove} className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 shadow-sm">
                  <X className="h-4 w-4" />
                </button>
                <span className="absolute inset-x-1 bottom-1 flex justify-between">
                  <button type="button" onClick={() => move(n, -1)} disabled={n === 0} aria-label="←" className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 disabled:invisible">
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  {n > 0 && (
                    <button type="button" onClick={() => setPhotos((p) => [u, ...p.filter((x) => x !== u)])} aria-label={t.fMakeCover} title={t.fMakeCover} className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90">
                      <Star className="h-4 w-4" />
                    </button>
                  )}
                  <button type="button" onClick={() => move(n, 1)} disabled={n === photos.length - 1} aria-label="→" className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 disabled:invisible">
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </span>
              </div>
            ))}
            {photos.length < BOARD_PHOTOS && (
              <button type="button" onClick={() => fileRef.current?.click()} disabled={!!up} className={`flex aspect-square flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-2 text-center text-[13px] font-medium leading-tight ${err?.field === "photos" ? "border-danger text-danger" : "border-line text-muted hover:border-brand hover:text-brand"}`}>
                {up ? <Loader2 className="h-6 w-6 animate-spin" /> : <Camera className="h-6 w-6" strokeWidth={1.75} />}
                {up ? t.fUploading(...up) : t.fAdd}
              </button>
            )}
          </div>
        </DropZone>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => addFiles(e.target.files)} />
        <E k="photos" />
      </section>

      <section id="be-description">
        <label className={h} htmlFor="be-d">
          {t.fDesc}
        </label>
        <textarea id="be-d" value={f.description} onChange={(e) => set("description", e.target.value)} rows={6} maxLength={4000} placeholder={job ? t.fDescJobPh : t.fDescPh} className={`field mt-2 ${err?.field === "description" ? "field-error" : ""}`} />
        <E k="description" />
      </section>

      <section id="be-price">
        <h2 className={h}>{job ? t.fSalary : t.fPrice}</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          {(
            [
              ["fixed", t.fFixed],
              ["free", t.fFree],
              ["ask", t.fAsk],
            ] as const
          )
            .filter(([k]) => !(job && k === "free"))
            .map(([k, label]) => (
              <button key={k} type="button" aria-pressed={f.price_kind === k} onClick={() => (set("price_kind", k), err?.field === "price" && setErr(null))} className={chip(f.price_kind === k)}>
                {label}
              </button>
            ))}
        </div>
        {f.price_kind === "fixed" && (
          <div className="mt-3 flex max-w-xs gap-2">
            <input value={f.price} onChange={(e) => set("price", e.target.value.replace(/[^\d.,\s]/g, ""))} inputMode="decimal" maxLength={12} aria-label={t.fPrice} className={`field h-12 text-[18px] font-semibold ${err?.field === "price" ? "field-error" : ""}`} />
            <select value={f.currency} onChange={(e) => set("currency", e.target.value as BoardCurrency)} aria-label="₾ $ €" className="field h-12 w-24">
              <option value="GEL">₾</option>
              <option value="USD">$</option>
              <option value="EUR">€</option>
            </select>
          </div>
        )}
        <E k="price" />
        {!job && (
          <div className="mt-3">
            {f.price_kind === "fixed" && checkbox("haggle", t.fHaggle)}
            {checkbox("swap", t.fSwap)}
            {checkbox("ship", t.fShip)}
          </div>
        )}
      </section>

      <section>
        <h2 className={h}>{job ? t.fWhereJob : t.fWhere}</h2>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <label className="block text-[14px] font-medium">
            {t.city}
            <select value={f.city} onChange={(e) => setF((x) => ({ ...x, city: e.target.value, district: "" }))} className="field mt-1.5 h-11">
              {CITIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label[lang]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-[14px] font-medium">
            {t.fDistrict}
            <input value={f.district} onChange={(e) => set("district", e.target.value)} list="be-districts" maxLength={60} placeholder={t.fDistrictPh} className="field mt-1.5 h-11" />
            <datalist id="be-districts">
              {(DISTRICTS[f.city] ?? []).map((x) => (
                <option key={x} value={x} />
              ))}
            </datalist>
          </label>
        </div>
      </section>

      <section id="be-phone">
        <h2 className={h}>{t.fContacts}</h2>
        <p className="mt-2 text-[14px] font-medium">{t.fWho}</p>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {(["private", "company"] as const).map((k) => (
            <button key={k} type="button" aria-pressed={f.seller_type === k} onClick={() => set("seller_type", k)} className={chip(f.seller_type === k)}>
              {SELLER[k][lang]}
            </button>
          ))}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-[14px] font-medium">
            {t.fName}
            <input value={f.contact_name} onChange={(e) => set("contact_name", e.target.value)} maxLength={60} autoComplete="name" className="field mt-1.5 h-11" />
          </label>
          <label className="block text-[14px] font-medium">
            {t.fPhone}
            <input
              value={f.contact_phone}
              onChange={(e) => {
                set("contact_phone", e.target.value);
                if (err?.field === "phone") setErr(null);
              }}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+995 5__ __ __ __"
              className={`field mt-1.5 h-11 ${err?.field === "phone" ? "field-error" : ""}`}
            />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {(["both", "msg", "call"] as const).map((k) => (
            <button key={k} type="button" aria-pressed={f.contact_mode === k} onClick={() => (set("contact_mode", k), err?.field === "phone" && setErr(null))} className={chip(f.contact_mode === k)}>
              {t.fMode[k]}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[13.5px] text-muted">{t.fModeHint}</p>
        <E k="phone" />
      </section>

      <section id="be-submit" className="border-t border-line pt-5">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => save(true)} disabled={!!busy || !!up} className="btn-primary h-12 px-7">
            {busy === "pub" && <Loader2 className="h-4 w-4 animate-spin" />}
            {initial?.status === "published" ? t.save : t.publish}
          </button>
          {initial?.status !== "published" && (
            <button type="button" onClick={() => save(false)} disabled={!!busy || !!up} className="btn-ghost h-12">
              {busy === "draft" && <Loader2 className="h-4 w-4 animate-spin" />}
              {t.saveDraft}
            </button>
          )}
        </div>
        {initial?.status !== "published" && <p className="mt-2 max-w-md text-[13.5px] text-muted">{t.reviewHint}</p>}
        <E k="submit" />
        <E k="limit" />
        <E k="login" />
        <E k="id" />
      </section>
    </div>
  );
}
