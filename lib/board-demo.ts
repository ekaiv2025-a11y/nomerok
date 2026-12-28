import { BOARD_CATS, boardGel, matchesFilter, type BoardFilter, type BoardItem } from "./board";

/*
 * Примеры для предпросмотра раздела (/ru/board?demo=1), пока доска не открыта.
 * В базу не попадают, на карточках стоит пометка «Пример». Фото — Wikimedia Commons, все CC0 / общественное достояние (подпись автора не требуется).
 */
type D = Pick<BoardItem, "cat" | "sub" | "title" | "description" | "city"> & Partial<BoardItem>;
const ex = (n: number, d: D): BoardItem => {
  const t = new Date(Date.UTC(2026, 11, 28, 9) - n * 7 * 3600_000).toISOString();
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    owner_chat_id: 0,
    seller_key: "000000000000",
    seller_type: "private",
    contact_name: "Пример продавца",
    contact_phone: null,
    contact_mode: "both",
    district: null,
    price: null,
    currency: "GEL",
    price_kind: "fixed",
    haggle: false,
    swap: false,
    ship: false,
    old_price: null,
    condition: "used",
    attrs: {},
    year: null,
    mileage: null,
    photos: [],
    status: "published",
    close_reason: null,
    reports: 0,
    views: 0,
    contacts: 0,
    rank_at: t,
    published_at: t,
    expires_at: null,
    expire_warned_at: null,
    created_at: t,
    updated_at: t,
    demo: true,
    ...d,
    price_gel: d.price == null ? null : boardGel(d.price, d.currency ?? "GEL"),
  };
};
const W = "https://thumb.wikimedia.org/wikipedia/commons/thumb/";
/** Фото с Commons: папка и имя файла → превью 960 px */
const p = (...xs: [string, string][]) => xs.map(([d, n]) => `${W}${d}/${n}/960px-${n}`);

export const BOARD_DEMO: BoardItem[] = [
  ex(1, { cat: "home", sub: "furniture", title: "Диван кожаный, чёрный", description: "Пользовались два года, сиденья не продавлены, есть пара мелких царапин сзади.\nДлина 210 см.\nСамовывоз с Нового бульвара, лифт есть, помогу вынести.", city: "batumi", district: "Новый бульвар", price: 380, old_price: 450, haggle: true, attrs: { kind: "sofa" }, photos: p(["4/47", "Couch-furniture-living-room-sofa_%2824300293356%29.jpg"]) }),
  ex(2, { cat: "hobby", sub: "bikes", title: "Городской велосипед, зелёный", description: "Катались один сезон. Недавно поменяли тормозные колодки, цепь смазана. Отдам с замком и насосом.", city: "batumi", district: "Старый город", price: 320, haggle: true, photos: p(["a/a3", "Green_bicycle_leaning_on_the_wall.jpg"]) }),
  ex(3, { cat: "electronics", sub: "phones", title: "iPhone 16, 128 ГБ, в коробке", description: "Подарили, а мне не нужен. Коробка не вскрыта. Можно проверить при встрече.", city: "tbilisi", district: "Сабуртало", price: 2300, condition: "new", attrs: { brand: "Apple", memory: "128" }, ship: true, photos: p(["e/e5", "Apple_iPad_11_gen._%26_Apple_iPhone_16_%28still_in_a_box%29_%282025-12-02%29.jpg"]) }),
  ex(4, { cat: "animals", sub: "cats", title: "Котёнок ищет дом", description: "Мальчик, примерно два месяца. К лотку приучен, ест всё. Отдаём только в квартиру.", city: "batumi", price_kind: "free", condition: null, attrs: { age: "2 месяца", sex: "m" }, photos: p(["c/cc", "A_seemingly_innocent_kitten_%28Pixabay%29.jpg"]) }),
  ex(5, { cat: "transport", sub: "cars", title: "Toyota Prius v, 2012", description: "Гибрид, расход небольшой. Растаможена, техосмотр пройден. Есть небольшая царапина на заднем бампере, покажу при осмотре.", city: "tbilisi", price: 6900, currency: "USD", swap: true, condition: null, attrs: { brand: "Toyota", model: "Prius v", gearbox: "auto", fuel: "hybrid", engine: "1.8", wheel: "left", customs: "yes" }, year: 2012, mileage: 168000, photos: p(["0/02", "2012_Toyota_Prius_v_--_03-21-2012.JPG"]) }),
  ex(6, { cat: "electronics", sub: "laptops", title: "Ноутбук 14 дюймов, 16 ГБ", description: "Для учёбы и работы. Батарея держит около четырёх часов. Зарядка в комплекте.", city: "batumi", district: "Химшиашвили", price: 890, attrs: { ram: "16" }, haggle: true, photos: p(["4/4e", "Desk-laptop-notebook-table_%2823697249344%29.jpg"], ["0/02", "Desk-laptop-working-technology_%2824299511976%29.jpg"]) }),
  ex(7, { cat: "hobby", sub: "music", title: "Акустическая гитара с чехлом", description: "Строй держит, струны новые. Подойдёт для обучения.", city: "kutaisi", price: 240, ship: true, photos: p(["6/67", "Fender_California_Series_Acoustic_Guitar_%28serial_no._CSC10001615%29_%282018-04-26_13.21.46_Piqsels.com_id_olkmb%29.jpg"]) }),
  ex(8, { cat: "jobs", sub: "vacancies", title: "Бариста в кофейню у моря", description: "Смены 2/2 с 9 до 21. Научим работать с кофемашиной. Важно говорить по-русски и хотя бы немного по-грузински или по-английски.", city: "batumi", price: 1800, condition: null, seller_type: "company", attrs: { schedule: "shift", experience: "none" } }),
  ex(9, { cat: "hobby", sub: "books", title: "Отдам книги на русском, 12 штук", description: "Классика и детективы. Забрать нужно все сразу.", city: "tbilisi", district: "Ваке", price_kind: "free", photos: p(["2/2b", "Stack_of_multicolored_books_on_a_table.jpg"]) }),
  ex(10, { cat: "home", sub: "decor", title: "Две лампы с абажурами, ретро", description: "Обе работают, цоколь обычный. Продаём только парой.", city: "batumi", price: 90, photos: p(["5/5b", "Retro_desk_lamp.jpg"]) }),
];

export function demoFeed(f: BoardFilter): [{ items: BoardItem[]; total: number }, Record<string, number>] {
  const items = BOARD_DEMO.filter((i) => matchesFilter(i, f));
  if (f.sort) items.sort((a, b) => (f.sort === "cheap" ? 1 : -1) * ((a.price_gel ?? 0) - (b.price_gel ?? 0)));
  const counts: Record<string, number> = {};
  for (const c of BOARD_CATS)
    for (const s of c.subs) {
      const n = BOARD_DEMO.filter((i) => i.sub === s.id && i.cat === c.id && (!f.city || i.city === f.city)).length;
      if (n) {
        counts[`${c.id}/${s.id}`] = n;
        counts[c.id] = (counts[c.id] ?? 0) + n;
      }
    }
  return [{ items, total: items.length }, counts];
}
