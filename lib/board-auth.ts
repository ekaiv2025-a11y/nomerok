import "server-only";
import { adminGetMaster } from "./db";
import { clientContact, currentClient } from "./client-auth";
import { currentSpecialistId } from "./spec-auth";

/** Кто на доске: любой вошедший — клиент («Мои заявки») или специалист (кабинет). Ключ один — его чат с ботом. */
export type BoardUser = { chatId: number; name: string };

export async function boardUser(): Promise<BoardUser | null> {
  const c = await currentClient();
  if (c) return { chatId: c.chatId, name: c.tgName };
  const id = await currentSpecialistId();
  const m = id ? await adminGetMaster(id).catch(() => null) : null;
  return m?.tg_chat_id ? { chatId: Number(m.tg_chat_id), name: m.name } : null;
}

/** Имя и телефон для новой формы — чтобы не вводить заново. */
export async function boardContact(): Promise<{ name: string; phone: string }> {
  const c = await clientContact().catch(() => null);
  if (c?.phone) return c;
  const id = await currentSpecialistId();
  const m = id ? await adminGetMaster(id).catch(() => null) : null;
  return { name: c?.name || m?.name || "", phone: m?.phone ?? "" };
}
