import "server-only";
import { supabase } from "./db";

/** Видео к заявкам храним 2 месяца (место в хранилище не бесконечное): старые папки «год-месяц» удаляем. */
export async function cleanOldRequestVideos(): Promise<number> {
  const sb = supabase();
  if (!sb) return 0;
  const d = new Date();
  d.setUTCMonth(d.getUTCMonth() - 2);
  const keepFrom = d.toISOString().slice(0, 7);
  const dirs = await sb.storage.from("photos").list("requests/v", { limit: 100 });
  let n = 0;
  for (const dir of dirs.data ?? []) {
    if (!/^\d{4}-\d{2}$/.test(dir.name) || dir.name >= keepFrom) continue;
    const files = await sb.storage.from("photos").list(`requests/v/${dir.name}`, { limit: 1000 });
    const paths = (files.data ?? []).map((f) => `requests/v/${dir.name}/${f.name}`);
    if (paths.length) {
      await sb.storage.from("photos").remove(paths);
      n += paths.length;
    }
  }
  return n;
}
