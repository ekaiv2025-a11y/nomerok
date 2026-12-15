import { CATEGORIES } from "./categories";
import type { Rubric } from "./articles";

/** Рубрика по направлению специалиста: статья массажиста — «Здоровье», сантехника — «Дом и ремонт» и т. д. */
const BY_GROUP: Record<string, Rubric> = { home: "home", kids: "family", pets: "family", health: "health", beauty: "health", business: "life", other: "life" };
export function rubricForCategory(cat?: string | null): Rubric {
  const g = CATEGORIES.find((c) => c.id === cat)?.group;
  return (g && BY_GROUP[g]) || "life";
}
