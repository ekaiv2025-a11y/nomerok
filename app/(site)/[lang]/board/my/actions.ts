"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { boardUser } from "@/lib/board-auth";
import { bumpBoardItem, deleteBoardAlert, deleteBoardItem, getBoardItem, publishPatch, updateBoardItem } from "@/lib/board-db";
import { askAdminAboutItem } from "@/lib/board-notify";

/** Действия продавца со своим объявлением. */
export async function boardAction(fd: FormData) {
  const who = await boardUser();
  if (!who) return;
  const l = String(fd.get("lang"));
  const my = `/${isLocale(l) ? l : "ru"}/board/my`;
  const act = String(fd.get("act") ?? "");
  const id = String(fd.get("id") ?? "");
  if (act === "unsearch") {
    await deleteBoardAlert(who.chatId, id);
    return revalidatePath("/[lang]/board/my", "page");
  }
  const i = await getBoardItem(id);
  if (!i || i.owner_chat_id !== who.chatId) return;
  let to: string | null = null;
  if (act === "bump") await bumpBoardItem(i);
  else if (act === "extend" && i.status === "published") await updateBoardItem(i.id, publishPatch(false));
  else if (act.startsWith("close:") && i.status === "published") {
    const why = act.slice(6);
    await updateBoardItem(i.id, { status: why === "changed" ? "archived" : "sold", close_reason: ["here", "elsewhere", "changed"].includes(why) ? why : null });
  } else if (act === "renew" && (i.status === "archived" || i.status === "sold")) {
    // уже проверенное возвращается сразу; если его правили в архиве — оно само уходит на проверку при сохранении
    if (i.published_at) await updateBoardItem(i.id, publishPatch(false));
    else {
      await updateBoardItem(i.id, { status: "pending" });
      await askAdminAboutItem({ ...i, status: "pending" }).catch(() => null);
    }
    to = my;
  } else if (act === "delete") await deleteBoardItem(i.id);
  revalidatePath("/[lang]/board/my", "page");
  if (to) redirect(to);
}
