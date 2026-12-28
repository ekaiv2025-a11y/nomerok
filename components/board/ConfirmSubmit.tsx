"use client";

import { useState } from "react";

/** Кнопка с переспросом на месте: первое нажатие спрашивает, второе выполняет. */
export function ConfirmSubmit({ label, ask, className }: { label: string; ask: string; className: string }) {
  const [sure, setSure] = useState(false);
  return (
    <button
      type={sure ? "submit" : "button"}
      onClick={(e) => {
        if (!sure) {
          e.preventDefault();
          setSure(true);
        }
      }}
      onBlur={() => setSure(false)}
      className={`${className} ${sure ? "border-danger text-danger" : ""}`}
    >
      {sure ? ask : label}
    </button>
  );
}
