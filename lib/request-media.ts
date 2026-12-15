/* Фото и видео к заявке: одна ссылка — один файл. Видео отличаем по расширению. */
export const MAX_REQUEST_PHOTOS = 3;
export const MAX_REQUEST_VIDEO_MB = 20; // столько Telegram принимает видео по ссылке
export const VIDEO_TYPES: Record<string, string> = { "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm", "video/3gpp": "3gp", "video/x-m4v": "m4v" };
export const isVideoUrl = (u: string) => /\.(mp4|mov|webm|3gp|m4v)(\?|$)/i.test(u);
export const mediaGroup = (urls: string[]) => urls.filter((u) => u.startsWith("https://")).slice(0, 10).map((u) => ({ type: isVideoUrl(u) ? ("video" as const) : ("photo" as const), media: u }));
