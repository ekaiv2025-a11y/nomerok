import "server-only";
import { profileOf, type BoardProfile } from "./board-profile";
import { adminGetMaster } from "./db";
import { currentClient } from "./client-auth";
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

/** То же вместе с профилем на доске: имя из профиля главнее имени из Telegram. */
export async function boardMe(): Promise<(BoardUser & { profile: BoardProfile | null }) | null> {
  const u = await boardUser();
  if (!u) return null;
  const profile = await profileOf(u.chatId);
  return { ...u, name: profile?.name || u.name, profile };
}

/** Можно размещать объявления: номер телефона подтверждён. */
export const phoneReady = (p: BoardProfile | null | undefined): p is BoardProfile & { phone: string } => !!p?.phone && !!p.phone_verified_at;
