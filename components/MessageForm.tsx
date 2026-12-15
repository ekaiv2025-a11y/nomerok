"use client";

import Link from "next/link";
import { CheckCircle2, Loader2 } from "lucide-react";
import { getDict, href, type Locale } from "@/lib/i18n";
import { ContactFields, Field, Honeypot, LinkedNote, PHOTO_TEXT, TelegramStep, fc, uploadRequestPhotos, uploadRequestVideo, useSubmit } from "./form-kit";
import { VideoPicker } from "./VideoPicker";
import { PhotoPicker } from "./PhotoPicker";
import { useState } from "react";
import { useSavedRef } from "./ReferralBox";
import { REF_TEXT } from "@/lib/referral-text";

type Props = { lang: Locale; master: { slug: string; name: string; category: string }; me?: { name: string; phone: string } | null; defaultWhen?: string };

/** Сообщение конкретному специалисту: получает только он. */
export function MessageForm({ lang, master, me, defaultWhen }: Props) {
  const d = getDict(lang);
  const t = d.message;
  const r = d.request;
  const first = master.name.split(" ")[0];
  const { state, errors, message, submit, result } = useSubmit("/api/requests", lang, "message");
  const [files, setFiles] = useState<File[]>([]);
  const [video, setVideo] = useState<File | null>(null);
  const [photoErr, setPhotoErr] = useState("");
  const [uploading, setUploading] = useState(false);
  const savedRef = useSavedRef(master.slug);

  if (state === "done") {
    return (
      <div className="rounded-2xl border border-brand/30 bg-brand-soft p-6 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-brand" />
        <h2 className="mt-3 text-xl font-bold">{result.pending ? r.pendingTitle : t.doneTitle}</h2>
        {!result.pending && <p className="mt-2 text-[15px] text-[#3d5a4c]">{t.doneText(first)}</p>}
        {!!result.pending ? (
          <TelegramStep title={r.pendingTitle} text={r.pendingText} button={r.pendingBtn} link={result.tgLink} />
        ) : (
          <TelegramStep title={t.tgTitle} text={t.tgText} button={r.tgBtn} link={result.tgLink} />
        )}
        {!!result.pending && typeof result.claim === "string" && (
          <Link href={href(lang, `/login?as=client&claim=${result.claim}`)} className="btn-ghost mt-3 h-11 w-full gap-2 text-[14px]">
            📧 {r.pendingAlt}
          </Link>
        )}
        {result.linked ? <LinkedNote lang={lang} href={href(lang, "/my")} /> : null}
        <Link href={href(lang, `/master/${master.slug}`)} className="btn-ghost mt-5">
          ← {master.name}
        </Link>
      </div>
    );
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setPhotoErr("");
    setUploading(true);
    const [photos, videoUrl] = await Promise.all([uploadRequestPhotos(files), uploadRequestVideo(video)]);
    setUploading(false);
    if (photos === null || videoUrl === null) {
      setPhotoErr(photos === null ? PHOTO_TEXT[lang].upErr : PHOTO_TEXT[lang].videoUpErr);
      return;
    }
    submit({
      photos: videoUrl ? [...photos, videoUrl] : photos,
      category: master.category,
      master_slug: master.slug,
      description: savedRef ? `${String(f.get("description") ?? "").trim()}\n\n${REF_TEXT[lang].msgLine(savedRef.code, savedRef.name)}` : f.get("description"),
      when_text: f.get("when_text"),
      name: f.get("name"),
      phone: f.get("phone"),
      website: f.get("website"),
    });
  }

  return (
    <form onSubmit={onSubmit} data-funnel="message" className="relative space-y-5" noValidate>
      <Honeypot label={d.form.honeypot} />
      <Field label={t.what} hint={r.whatHint} error={errors.description}>
        <textarea name="description" rows={5} className={fc(errors.description)} placeholder={t.whatPlaceholder} required />
        {savedRef && <p className="mt-1.5 rounded-lg bg-[#fff8e6] px-3 py-2 text-[13px]">🎁 {REF_TEXT[lang].msgNote(savedRef.code)}</p>}
      </Field>
      <Field label={r.when} optional={d.form.optional} error={errors.when_text}>
        <input name="when_text" defaultValue={defaultWhen} className={fc(errors.when_text)} placeholder={r.whenPlaceholder} />
      </Field>
      <div>
        <p className="text-[14px] font-semibold">
          📷 {PHOTO_TEXT[lang].label} <span className="font-normal text-muted">{d.form.optional}</span>
        </p>
        <p className="mt-0.5 text-[13px] text-muted">{PHOTO_TEXT[lang].hint}</p>
        <div className="mt-2 flex flex-wrap items-start gap-2.5">
          <PhotoPicker files={files} onChange={setFiles} addLabel={PHOTO_TEXT[lang].add} onError={setPhotoErr} errorText={PHOTO_TEXT[lang].err} />
          <VideoPicker file={video} onChange={setVideo} addLabel={PHOTO_TEXT[lang].addVideo} onError={setPhotoErr} errorText={PHOTO_TEXT[lang].videoErr} />
        </div>
        {photoErr && <p className="mt-1 text-[13px] text-danger">{photoErr}</p>}
      </div>
      <ContactFields
        lang={lang}
        me={me}
        errors={errors}
        labels={{ name: r.name, phone: r.phone, phoneHint: r.phoneHint, optional: d.form.optional, placeholder: d.form.phonePlaceholder }}
      />
      {errors.category && <p className="text-[13px] text-danger">{errors.category}</p>}
      {message && <p className="rounded-xl bg-[#fdecea] p-3 text-[14px] text-danger">{message}</p>}
      <button type="submit" disabled={state === "sending" || uploading} className="btn-primary h-12 w-full">
        {(state === "sending" || uploading) && <Loader2 className="h-4 w-4 animate-spin" />} {t.submit}
      </button>
      <p className="text-center text-[12.5px] text-muted">{t.privacy}</p>
    </form>
  );
}
