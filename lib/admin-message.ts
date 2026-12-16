import "server-only";
import { escapeHtml, sendTo } from "./telegram";
import { saveOutbox } from "./feedback";

/** Сообщение человеку от NomerOk через бота + запись в переписку (видна в админке «💬 Сообщения»). */
export async function sendAdminMessage(chatId: number, text: string, masterId: string | null, title = "Сообщение от NomerOk"): Promise<boolean> {
  const body = escapeHtml(text.trim()).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>');
  const ok = await sendTo(chatId, `💬 <b>${title}</b>\n\n${body}\n\n<i>Ответьте сюда — мы увидим.</i>`).catch(() => null);
  if (ok) await saveOutbox({ chat_id: chatId, master_id: masterId, text: text.trim() }).catch(() => null);
  return !!ok;
}
