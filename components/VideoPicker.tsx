"use client";

import { useRef } from "react";
import { Video, X } from "lucide-react";
import { MAX_REQUEST_VIDEO_MB, VIDEO_TYPES } from "@/lib/request-media";

/** Одно видео к заявке: снять или выбрать из галереи. Проверяем размер сразу, до отправки. */
export function VideoPicker({ file, onChange, addLabel, onError, errorText }: { file: File | null; onChange: (f: File | null) => void; addLabel: string; onError: (s: string) => void; errorText: string }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div>
      {file ? (
        <div className="flex items-center gap-3 rounded-xl border border-line bg-white px-3 py-2.5 text-[14px]">
          <Video className="h-5 w-5 shrink-0 text-brand" aria-hidden />
          <span className="min-w-0 flex-1 truncate">{file.name}</span>
          <span className="shrink-0 text-[13px] text-muted">{(file.size / 1024 / 1024).toFixed(1)} МБ</span>
          <button type="button" onClick={() => onChange(null)} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-cream" aria-label="✕">
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => ref.current?.click()} className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line bg-cream text-[11px] text-muted hover:border-brand hover:text-brand">
          <Video className="h-6 w-6" aria-hidden />
          {addLabel}
        </button>
      )}
      <input
        ref={ref}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0] ?? null;
          e.target.value = "";
          if (!f) return;
          const okType = !!VIDEO_TYPES[f.type] || /\.(mp4|mov|webm|3gp|m4v)$/i.test(f.name);
          if (!okType || f.size > MAX_REQUEST_VIDEO_MB * 1024 * 1024) return onError(errorText);
          onError("");
          onChange(f);
        }}
      />
    </div>
  );
}
