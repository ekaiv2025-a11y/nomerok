import { redirect } from "next/navigation";
import { langOf, type LangParams } from "@/lib/i18n/page";

/** Избранное теперь одно на весь сайт. */
export default async function BoardFavoritesPage({ params }: LangParams) {
  redirect(`/${await langOf(params)}/favorites`);
}
