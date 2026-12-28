import { Star } from "lucide-react";

/** Пять звёзд, закрашено n (дробь — с точностью до половины не дробим, округляем). */
export function Stars({ n, className = "h-4 w-4" }: { n: number; className?: string }) {
  return (
    <span className="inline-flex gap-0.5" aria-hidden>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={`${className} ${i <= Math.round(n) ? "fill-accent text-accent" : "text-line"}`} strokeWidth={1.5} />
      ))}
    </span>
  );
}
