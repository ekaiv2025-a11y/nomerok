"use server";

import { revalidatePath } from "next/cache";
import { currentClientChatId } from "@/lib/client-auth";

/** Отписаться от сезонного напоминания или от «сообщить о новых» прямо из кабинета. */
export async function unsubscribeFromMy(formData: FormData) {
  const chatId = await currentClientChatId();
  if (!chatId) return;
  const kind = String(formData.get("kind") ?? "");
  const key = String(formData.get("key") ?? "");
  if (kind === "rem") {
    const { unsubscribeReminder } = await import("@/lib/reminders");
    await unsubscribeReminder(chatId, key);
  } else if (kind === "alert") {
    const { unsubscribeAlert } = await import("@/lib/category-alerts");
    await unsubscribeAlert(chatId, key);
  }
  revalidatePath("/[lang]/my", "page");
}
