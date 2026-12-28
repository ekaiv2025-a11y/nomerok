import type { Locale } from "./i18n/config";

/*
 * Доска объявлений: рубрики, параметры, подписи. Файл общий для сервера и браузера.
 * Структура — как на больших досках объявлений: рубрика → подрубрика → параметры → объявление.
 * Недвижимость и услуги на доске не дублируем: для них на сайте уже есть свои разделы.
 */

export { BOARD_OPEN } from "./board-open";
/** Меньше — раздел закрыт от поиска и рекламы: полупустые страницы вредят всему сайту. */
export const BOARD_INDEX_MIN = 10;

export const BOARD_DAYS = 30;
export const BUMP_DAYS = 7;
export const BOARD_PHOTOS = 10;
export const MAX_ACTIVE = 50;
export const BOARD_PAGE = 24;

type L3 = Record<Locale, string>;
const l = (ru: string, en: string, ka: string): L3 => ({ ru, en, ka });

export type AttrDef = {
  k: string;
  label: L3;
  type: "select" | "int" | "text";
  options?: [string, L3][];
  /** показывать в фильтрах рубрики */
  filter?: boolean;
  unit?: L3;
};
export type SubDef = {
  id: string;
  label: L3;
  attrs?: AttrDef[];
  /** нет «новое / б/у» */
  noCondition?: boolean;
  /** подсказка рубрики по заголовку */
  kw?: RegExp;
};
export type CatDef = { id: string; label: L3; icon: string; subs: SubDef[] };

const same = (...xs: string[]): [string, L3][] => xs.map((x) => [x, l(x, x, x)]);
const other: [string, L3] = ["other", l("Другое", "Other", "სხვა")];

const YEAR: AttrDef = { k: "year", label: l("Год выпуска", "Year", "გამოშვების წელი"), type: "int", filter: true };
const MILEAGE: AttrDef = { k: "mileage", label: l("Пробег", "Mileage", "გარბენი"), type: "int", filter: true, unit: l("км", "km", "კმ") };
const SIZE: AttrDef = { k: "size", label: l("Размер", "Size", "ზომა"), type: "select", filter: true, options: [...same("XS", "S", "M", "L", "XL", "XXL"), other] };
const BRAND_TEXT: AttrDef = { k: "brand", label: l("Марка или бренд", "Brand", "ბრენდი"), type: "text" };
const AGE: AttrDef = { k: "age", label: l("Возраст", "Age", "ასაკი"), type: "text" };
const BREED: AttrDef = { k: "breed", label: l("Порода", "Breed", "ჯიში"), type: "text" };
const SEX: AttrDef = { k: "sex", label: l("Пол", "Sex", "სქესი"), type: "select", filter: true, options: [["m", l("Мальчик", "Male", "მამრი")], ["f", l("Девочка", "Female", "მდედრი")]] };
const SCHEDULE: AttrDef = {
  k: "schedule",
  label: l("График", "Schedule", "გრაფიკი"),
  type: "select",
  filter: true,
  options: [
    ["full", l("Полный день", "Full time", "სრული განაკვეთი")],
    ["part", l("Неполный день", "Part time", "ნახევარი განაკვეთი")],
    ["shift", l("Сменный", "Shifts", "ცვლებში")],
    ["remote", l("Удалённо", "Remote", "დისტანციური")],
    ["once", l("Разовая работа", "One-off", "ერთჯერადი")],
  ],
};
const EXPERIENCE: AttrDef = {
  k: "experience",
  label: l("Опыт", "Experience", "გამოცდილება"),
  type: "select",
  filter: true,
  options: [
    ["none", l("Без опыта", "No experience", "გამოცდილების გარეშე")],
    ["1", l("От года", "1+ years", "1 წლიდან")],
    ["3", l("От 3 лет", "3+ years", "3 წლიდან")],
  ],
};

export const BOARD_CATS: CatDef[] = [
  {
    id: "transport",
    label: l("Транспорт", "Vehicles", "ტრანსპორტი"),
    icon: "car",
    subs: [
      {
        id: "cars",
        label: l("Автомобили", "Cars", "ავტომობილები"),
        noCondition: true,
        kw: /автомобил|машин[аыу]\b|\bавто\b|toyota|тойота|mercedes|мерседес|\bbmw\b|бмв|honda|хонда|nissan|ниссан|hyundai|хендай|\bkia\b|\bкиа\b|lexus|лексус|subaru|субару|mazda|мазда|mitsubishi|митсубиси|volkswagen|фольксваген|\bford\b|\bфорд\b|opel|опель|tesla|тесла|\bcar\b|ავტომობილ|მანქანა/i,
        attrs: [
          { k: "brand", label: l("Марка", "Make", "მარკა"), type: "select", filter: true, options: [...same("Audi", "BMW", "Chevrolet", "Ford", "Honda", "Hyundai", "Jeep", "Kia", "Lada", "Land Rover", "Lexus", "Mazda", "Mercedes-Benz", "Mitsubishi", "Nissan", "Opel", "Porsche", "Renault", "Skoda", "Subaru", "Suzuki", "Tesla", "Toyota", "Volkswagen", "Volvo"), other] },
          { k: "model", label: l("Модель", "Model", "მოდელი"), type: "text" },
          YEAR,
          MILEAGE,
          { k: "gearbox", label: l("Коробка", "Gearbox", "გადაცემათა კოლოფი"), type: "select", filter: true, options: [["auto", l("Автомат", "Automatic", "ავტომატიკა")], ["manual", l("Механика", "Manual", "მექანიკა")], ["cvt", l("Вариатор", "CVT", "ვარიატორი")], ["robot", l("Робот", "Automated manual", "რობოტი")]] },
          { k: "fuel", label: l("Двигатель", "Fuel", "საწვავი"), type: "select", filter: true, options: [["petrol", l("Бензин", "Petrol", "ბენზინი")], ["diesel", l("Дизель", "Diesel", "დიზელი")], ["hybrid", l("Гибрид", "Hybrid", "ჰიბრიდი")], ["electric", l("Электро", "Electric", "ელექტრო")], ["gas", l("Газ", "LPG / CNG", "გაზი")]] },
          { k: "engine", label: l("Объём двигателя, л", "Engine size, L", "ძრავის მოცულობა, ლ"), type: "text" },
          { k: "wheel", label: l("Руль", "Steering wheel", "საჭე"), type: "select", filter: true, options: [["left", l("Левый", "Left", "მარცხენა")], ["right", l("Правый", "Right", "მარჯვენა")]] },
          { k: "customs", label: l("Растаможка", "Customs", "განბაჟება"), type: "select", filter: true, options: [["yes", l("Растаможен", "Cleared", "განბაჟებული")], ["no", l("Не растаможен", "Not cleared", "განუბაჟებელი")]] },
        ],
      },
      { id: "moto", label: l("Мото и скутеры", "Motorbikes & scooters", "მოტო და სკუტერები"), noCondition: true, kw: /мотоцикл|скутер|мопед|квадроцикл|motorbike|scooter|მოტოციკლ|სკუტერ/i, attrs: [BRAND_TEXT, YEAR, MILEAGE] },
      { id: "trucks", label: l("Грузовики и спецтехника", "Trucks & machinery", "სატვირთო და სპეცტექნიკა"), noCondition: true, kw: /грузовик|экскаватор|трактор|погрузчик|спецтехник|truck|სატვირთო|ტრაქტორ/i, attrs: [BRAND_TEXT, YEAR] },
      { id: "water", label: l("Лодки и водный транспорт", "Boats", "წყლის ტრანსპორტი"), kw: /лодк|катер|яхт|сапборд|\bsup\b|гидроцикл|boat|kayak|ნავი|კატერ/i, attrs: [YEAR] },
      { id: "parts", label: l("Запчасти и аксессуары", "Parts & accessories", "ნაწილები და აქსესუარები"), kw: /запчаст|бампер|фара|двигател|автомагнитол|багажник|spare part|ნაწილ/i },
      {
        id: "tires",
        label: l("Шины и диски", "Tyres & wheels", "საბურავები და დისკები"),
        kw: /шин[аы]|резин[аыу]|диск[иа]? r?\d|колёс|tyre|tire|საბურავ/i,
        attrs: [
          { k: "diameter", label: l("Диаметр", "Diameter", "დიამეტრი"), type: "select", filter: true, options: same("R13", "R14", "R15", "R16", "R17", "R18", "R19", "R20", "R21", "R22") },
          { k: "season", label: l("Сезон", "Season", "სეზონი"), type: "select", filter: true, options: [["summer", l("Летние", "Summer", "საზაფხულო")], ["winter", l("Зимние", "Winter", "ზამთრის")], ["all", l("Всесезонные", "All-season", "ყველა სეზონის")]] },
        ],
      },
    ],
  },
  {
    id: "electronics",
    label: l("Электроника", "Electronics", "ელექტრონიკა"),
    icon: "smartphone",
    subs: [
      {
        id: "phones",
        label: l("Телефоны", "Phones", "ტელეფონები"),
        kw: /телефон|смартфон|iphone|айфон|samsung galaxy|xiaomi|redmi|\bpoco\b|huawei|honor|pixel|phone|ტელეფონ|აიფონ/i,
        attrs: [
          { k: "brand", label: l("Производитель", "Brand", "მწარმოებელი"), type: "select", filter: true, options: [...same("Apple", "Samsung", "Xiaomi", "Honor", "Huawei", "Google", "OnePlus", "Realme"), other] },
          { k: "memory", label: l("Память", "Storage", "მეხსიერება"), type: "select", filter: true, options: [["64", l("64 ГБ", "64 GB", "64 GB")], ["128", l("128 ГБ", "128 GB", "128 GB")], ["256", l("256 ГБ", "256 GB", "256 GB")], ["512", l("512 ГБ", "512 GB", "512 GB")], ["1024", l("1 ТБ", "1 TB", "1 TB")]] },
        ],
      },
      { id: "laptops", label: l("Ноутбуки", "Laptops", "ლეპტოპები"), kw: /ноутбук|macbook|макбук|laptop|thinkpad|ლეპტოპ|ნოუთბუქ/i, attrs: [{ k: "brand", label: l("Производитель", "Brand", "მწარმოებელი"), type: "select", filter: true, options: [...same("Apple", "Asus", "Acer", "Dell", "HP", "Huawei", "Lenovo", "MSI"), other] }, { k: "ram", label: l("Оперативная память", "RAM", "ოპერატიული"), type: "select", filter: true, options: [["4", l("4 ГБ", "4 GB", "4 GB")], ["8", l("8 ГБ", "8 GB", "8 GB")], ["16", l("16 ГБ", "16 GB", "16 GB")], ["32", l("32 ГБ и больше", "32 GB+", "32 GB+")]] }] },
      { id: "computers", label: l("Компьютеры и комплектующие", "Computers & parts", "კომპიუტერები და ნაწილები"), kw: /компьютер|монитор|видеокарт|процессор|клавиатур|принтер|роутер|monitor|printer|კომპიუტერ|მონიტორ|პრინტერ/i },
      { id: "tablets", label: l("Планшеты и книги", "Tablets & e-readers", "პლანშეტები"), kw: /планшет|ipad|айпад|kindle|электронная книга|tablet|პლანშეტ/i },
      { id: "tv", label: l("ТВ и аудио", "TV & audio", "ტელევიზორი და აუდიო"), kw: /телевизор|наушник|колонк|airpods|саундбар|проектор|\btv\b|headphone|speaker|ტელევიზორ|ყურსასმენ/i },
      { id: "games", label: l("Игры и приставки", "Games & consoles", "თამაშები და კონსოლები"), kw: /приставк|playstation|\bps ?[45]\b|xbox|nintendo|джойстик|геймпад|console|კონსოლ/i },
      { id: "photo", label: l("Фото и видео", "Cameras", "ფოტო და ვიდეო"), kw: /фотоаппарат|объектив|камера|gopro|штатив|дрон|canon|nikon|fujifilm|camera|lens|ფოტოაპარატ|კამერა/i },
      { id: "gadgets", label: l("Часы и гаджеты", "Watches & gadgets", "სმარტ საათები და გაჯეტები"), kw: /apple watch|смарт-?часы|фитнес-?браслет|powerbank|пауэрбанк|smart ?watch|საათ/i },
    ],
  },
  {
    id: "home",
    label: l("Дом и сад", "Home & garden", "სახლი და ბაღი"),
    icon: "sofa",
    subs: [
      { id: "furniture", label: l("Мебель", "Furniture", "ავეჯი"), kw: /диван|кроват|шкаф|стол(ы|ов)?\b|столик|стул|кресл|комод|матрас|полк[аи]|тумб|мебел|sofa|\bbed\b|table|chair|wardrobe|mattress|ავეჯ|დივან|საწოლ|კარადა|მაგიდა|სკამ/i, attrs: [{ k: "kind", label: l("Что именно", "Type", "ტიპი"), type: "select", filter: true, options: [["sofa", l("Диван, кресло", "Sofa, armchair", "დივანი, სავარძელი")], ["bed", l("Кровать, матрас", "Bed, mattress", "საწოლი, მატრასი")], ["table", l("Стол, стулья", "Table, chairs", "მაგიდა, სკამები")], ["wardrobe", l("Шкаф, комод", "Wardrobe, drawers", "კარადა, კომოდი")], ["kitchen", l("Кухня", "Kitchen units", "სამზარეულო")], other] }] },
      { id: "appliances", label: l("Бытовая техника", "Appliances", "საყოფაცხოვრებო ტექნიკა"), kw: /холодильник|стиральн|посудомоеч|плит[аыу]\b|духовк|микроволнов|пылесос|кондиционер|обогревател|бойлер|утюг|чайник|кофемашин|осушител|вентилятор|fridge|washing machine|vacuum|heater|oven|მაცივარ|სარეცხ|მტვერსასრუტ|გამათბობ/i, attrs: [{ k: "kind", label: l("Что именно", "Type", "ტიპი"), type: "select", filter: true, options: [["fridge", l("Холодильник", "Fridge", "მაცივარი")], ["washer", l("Стиральная машина", "Washing machine", "სარეცხი მანქანა")], ["stove", l("Плита, духовка", "Stove, oven", "ქურა, ღუმელი")], ["climate", l("Кондиционер, обогрев", "AC, heating", "კონდიციონერი, გათბობა")], ["vacuum", l("Пылесос", "Vacuum cleaner", "მტვერსასრუტი")], ["small", l("Мелкая техника", "Small appliances", "წვრილი ტექნიკა")], other] }, BRAND_TEXT] },
      { id: "kitchen", label: l("Посуда и кухня", "Kitchenware", "ჭურჭელი"), kw: /посуд|кастрюл|сковород|тарелк|бокал|чашк|cookware|ჭურჭელ/i },
      { id: "decor", label: l("Интерьер и текстиль", "Decor & textiles", "ინტერიერი და ტექსტილი"), kw: /ковёр|ковер|штор|лампа|светильник|зеркал|постельн|плед|картин|carpet|curtain|lamp|mirror|ხალიჩა|ფარდა|სარკე/i },
      { id: "repair", label: l("Ремонт и инструменты", "Tools & building", "რემონტი და ხელსაწყოები"), kw: /дрель|перфоратор|шуруповёрт|шуруповерт|инструмент|плитка|ламинат|краск|двер[ьи]|смесител|унитаз|drill|tools?\b|ინსტრუმენტ|კარი/i },
      { id: "plants", label: l("Растения и сад", "Plants & garden", "მცენარეები და ბაღი"), noCondition: true, kw: /растени|цветок|рассад|саженц|горшк|мангал|plant|მცენარე|ყვავილ/i },
      { id: "food", label: l("Продукты", "Food", "პროდუქტები"), noCondition: true, kw: /\bмёд\b|\bмед\b|сыр\b|орех|чурчхел|варень|домашн\S* (хлеб|торт|еда)|honey|თაფლ|ყველ/i },
    ],
  },
  {
    id: "personal",
    label: l("Личные вещи", "Clothes & personal", "პირადი ნივთები"),
    icon: "shirt",
    subs: [
      { id: "women", label: l("Женская одежда", "Women's clothing", "ქალის ტანსაცმელი"), kw: /платье|юбк|блузк|женск\S* (куртк|пальто|одежд|джинс)|dress|skirt|კაბა|ქვედაბოლო/i, attrs: [SIZE, BRAND_TEXT] },
      { id: "men", label: l("Мужская одежда", "Men's clothing", "მამაკაცის ტანსაცმელი"), kw: /мужск\S* (куртк|пальто|одежд|джинс|костюм|рубашк)|костюм|suit|კოსტიუმ/i, attrs: [SIZE, BRAND_TEXT] },
      { id: "shoes", label: l("Обувь", "Shoes", "ფეხსაცმელი"), kw: /кроссовк|ботинк|сапог|туфл|босонож|sneakers|shoes|boots|ფეხსაცმელ|კედ/i, attrs: [{ k: "size", label: l("Размер", "Size", "ზომა"), type: "select", filter: true, options: same("34", "35", "36", "37", "38", "39", "40", "41", "42", "43", "44", "45", "46", "47") }, { k: "for", label: l("Для кого", "For", "ვისთვის"), type: "select", filter: true, options: [["women", l("Женская", "Women", "ქალის")], ["men", l("Мужская", "Men", "მამაკაცის")]] }] },
      { id: "bags", label: l("Сумки, часы, украшения", "Bags, watches, jewellery", "ჩანთები, საათები, სამკაულები"), kw: /сумк|рюкзак|чемодан|серьг|кольц|браслет|часы|\bbag\b|suitcase|jewel|ჩანთა|ჩემოდან|სამკაულ/i },
      { id: "kidswear", label: l("Детская одежда и обувь", "Kids' clothing", "ბავშვის ტანსაცმელი"), kw: /детск\S* (одежд|куртк|комбинезон|обув|ботинк)|комбинезон|боди\b|ბავშვის ტანსაცმ/i, attrs: [{ k: "height", label: l("Рост", "Height", "სიმაღლე"), type: "select", filter: true, options: [["68", l("до 68 см", "up to 68 cm", "68 სმ-მდე")], ["86", l("74–86 см", "74–86 cm", "74–86 სმ")], ["104", l("92–104 см", "92–104 cm", "92–104 სმ")], ["122", l("110–122 см", "110–122 cm", "110–122 სმ")], ["146", l("128–146 см", "128–146 cm", "128–146 სმ")], ["170", l("от 152 см", "152 cm and up", "152 სმ-დან")]] }] },
      { id: "kids", label: l("Товары для детей и игрушки", "Kids' goods & toys", "საბავშვო ნივთები"), kw: /коляск|автокресл|детск\S* (кроват|стул|велосипед|мебел)|игрушк|\blego\b|лего|манеж|stroller|car seat|toys?\b|ეტლი|სათამაშო/i },
      { id: "beauty", label: l("Красота и здоровье", "Beauty & health", "სილამაზე და ჯანმრთელობა"), kw: /парфюм|духи|косметик|крем\b|фен\b|perfume|cosmetic|სუნამო|კოსმეტიკ/i },
    ],
  },
  {
    id: "hobby",
    label: l("Хобби и отдых", "Hobbies & leisure", "ჰობი და დასვენება"),
    icon: "bike",
    subs: [
      { id: "bikes", label: l("Велосипеды и самокаты", "Bikes & kick scooters", "ველოსიპედები და სკუტერები"), kw: /велосипед|самокат|bicycle|\bbike\b|ველოსიპედ/i },
      { id: "sport", label: l("Спорт и тренажёры", "Sports", "სპორტი"), kw: /гантел|тренаж|беговая дорожк|сноуборд|лыж|коврик для йоги|ракетк|мяч|dumbbell|treadmill|ski|snowboard|სპორტ|თხილამურ/i },
      { id: "camping", label: l("Туризм и рыбалка", "Camping & fishing", "ლაშქრობა და თევზაობა"), kw: /палатк|спальник|удочк|туристическ|tent|fishing|კარავ|ანკეს/i },
      { id: "music", label: l("Музыкальные инструменты", "Musical instruments", "მუსიკალური ინსტრუმენტები"), kw: /гитар|пианино|синтезатор|укулеле|барабан|скрипк|guitar|piano|გიტარ|პიანინო/i },
      { id: "books", label: l("Книги и журналы", "Books", "წიგნები"), kw: /книг|учебник|books?\b|წიგნ/i },
      { id: "collect", label: l("Коллекционирование", "Collectibles", "კოლექცია"), kw: /монет|марки|винтаж|антиквар|значк|vintage|antique|მონეტ|ანტიკვარ/i },
      { id: "boardgames", label: l("Настольные игры и творчество", "Board games & crafts", "სამაგიდო თამაშები"), kw: /настольн\S* игр|пазл|пряж|краски|board game|puzzle|სამაგიდო/i },
      { id: "tickets", label: l("Билеты и путешествия", "Tickets & travel", "ბილეთები და მოგზაურობა"), noCondition: true, kw: /билет|ticket|ბილეთ/i },
    ],
  },
  {
    id: "animals",
    label: l("Животные", "Pets", "ცხოველები"),
    icon: "paw",
    subs: [
      { id: "dogs", label: l("Собаки", "Dogs", "ძაღლები"), noCondition: true, kw: /собак|щен[ок]|dog|puppy|ძაღლ|ლეკვ/i, attrs: [BREED, AGE, SEX] },
      { id: "cats", label: l("Кошки", "Cats", "კატები"), noCondition: true, kw: /кошк|кот(ик|а|ы|ята)?\b|котён|котен|\bcat\b|kitten|კატა|კნუტ/i, attrs: [BREED, AGE, SEX] },
      { id: "otherpets", label: l("Другие животные", "Other pets", "სხვა ცხოველები"), noCondition: true, kw: /попуга|хомяк|кролик|черепах|аквариумн\S* рыб|parrot|rabbit|თუთიყუშ|კურდღ/i, attrs: [AGE] },
      { id: "petgoods", label: l("Товары для животных", "Pet supplies", "ცხოველთა ნივთები"), kw: /корм для|переноск|когтеточ|аквариум|поводок|лежанк|pet (food|bed)|აკვარიუმ/i },
    ],
  },
  {
    id: "jobs",
    label: l("Работа", "Jobs", "სამუშაო"),
    icon: "briefcase",
    subs: [
      { id: "vacancies", label: l("Вакансии", "Vacancies", "ვაკანსიები"), noCondition: true, kw: /ищем\b|требу[ею]тся|ваканси|нужен (сотрудник|повар|продав|админ|официант|курьер)|hiring|vacancy|ვაკანსი|გვჭირდება/i, attrs: [SCHEDULE, EXPERIENCE] },
      { id: "resumes", label: l("Резюме: ищу работу", "Looking for a job", "ვეძებ სამუშაოს"), noCondition: true, kw: /ищу работу|резюме|resume|looking for (a )?job|ვეძებ სამუშაო/i, attrs: [SCHEDULE, EXPERIENCE] },
    ],
  },
  {
    id: "business",
    label: l("Для бизнеса", "For business", "ბიზნესისთვის"),
    icon: "store",
    subs: [
      { id: "equipment", label: l("Оборудование", "Equipment", "აღჭურვილობა"), kw: /оборудовани|витрин|кофемашина профес|касс[аы]\b|стеллаж|маникюрный стол|equipment|აღჭურვილობ/i },
      { id: "ready", label: l("Готовый бизнес", "Business for sale", "მზა ბიზნესი"), noCondition: true, kw: /готов\S* бизнес|продам (кафе|салон|магазин|бизнес)|business for sale|მზა ბიზნეს/i },
    ],
  },
];

export const catOf = (id: string | null | undefined) => BOARD_CATS.find((c) => c.id === id) ?? null;
export const subOf = (cat: string | null | undefined, sub: string | null | undefined) => catOf(cat)?.subs.find((s) => s.id === sub) ?? null;

/**
 * Граница слова для любых букв: обычный \\b в JavaScript кириллицу не понимает.
 * Без lookbehind — его нет в старых Safari.
 */
const compiled = new Map<RegExp, RegExp>();
function rx(re: RegExp): RegExp {
  let c = compiled.get(re);
  if (!c) {
    const src = re.source.replace(/(^|[|(])\\b/g, "$1(?:^|[^\\p{L}\\d])").replace(/\\b/g, "(?![\\p{L}\\d])");
    c = new RegExp(src, "iu");
    compiled.set(re, c);
  }
  return c;
}

/** Подходящие рубрики по заголовку (до трёх). */
export function suggestSubs(title: string): { cat: string; sub: string }[] {
  if (title.trim().length < 3) return [];
  const out: { cat: string; sub: string; at: number }[] = [];
  for (const c of BOARD_CATS)
    for (const s of c.subs) {
      const m = s.kw && rx(s.kw).exec(title);
      if (m) out.push({ cat: c.id, sub: s.id, at: m.index - m[0].length / 100 });
    }
  return out.sort((a, b) => a.at - b.at).slice(0, 3).map(({ cat, sub }) => ({ cat, sub }));
}

export type BoardStatus = "draft" | "pending" | "published" | "archived" | "sold" | "hidden";
export type BoardCurrency = "GEL" | "USD" | "EUR";
export type BoardItem = {
  id: string;
  owner_chat_id: number;
  seller_key: string;
  seller_type: "private" | "company";
  contact_name: string | null;
  contact_phone: string | null;
  contact_mode: "both" | "msg" | "call";
  cat: string;
  sub: string;
  city: string;
  district: string | null;
  title: string;
  description: string | null;
  price: number | null;
  currency: BoardCurrency;
  price_gel: number | null;
  price_kind: "fixed" | "free" | "ask";
  haggle: boolean;
  swap: boolean;
  ship: boolean;
  old_price: number | null;
  condition: "new" | "used" | null;
  attrs: Record<string, string>;
  year: number | null;
  mileage: number | null;
  photos: string[];
  status: BoardStatus;
  close_reason: string | null;
  reports: number;
  views: number;
  contacts: number;
  rank_at: string;
  published_at: string | null;
  expires_at: string | null;
  expire_warned_at: string | null;
  created_at: string;
  updated_at: string;
  /** пример для предпросмотра раздела (не из базы) */
  demo?: boolean;
};
/** Что можно отдавать в браузер всем: без телефона и Telegram продавца. */
export type PublicBoardItem = Omit<BoardItem, "owner_chat_id" | "contact_phone">;
export function publicItem(i: BoardItem): PublicBoardItem {
  const { owner_chat_id: _o, contact_phone: _p, ...rest } = i;
  void _o;
  void _p;
  return rest;
}

export const BOARD_CUR: Record<BoardCurrency, string> = { GEL: "₾", USD: "$", EUR: "€" };
/** Примерный курс — только для сортировки и фильтра «цена от/до», на сайте не показывается. */
export const boardGel = (n: number, cur: BoardCurrency) => (cur === "USD" ? n * 2.7 : cur === "EUR" ? n * 3.1 : n);
export const nf = (n: number) => new Intl.NumberFormat("ru-RU").format(n).replace(/ /g, " ");
export const boardMoney = (n: number, cur: BoardCurrency) => (cur === "GEL" ? `${nf(n)} ₾` : `${BOARD_CUR[cur]}${nf(n)}`);

export function boardPrice(i: Pick<BoardItem, "price" | "currency" | "price_kind" | "cat">, lang: Locale): string {
  if (i.price_kind === "free") return { ru: "Бесплатно", en: "Free", ka: "უფასოდ" }[lang];
  if (i.price == null || i.price_kind === "ask") return i.cat === "jobs" ? { ru: "Зарплата не указана", en: "Salary not specified", ka: "ხელფასი არ არის მითითებული" }[lang] : { ru: "Цена договорная", en: "Price on request", ka: "ფასი შეთანხმებით" }[lang];
  const m = boardMoney(i.price, i.currency);
  return i.cat === "jobs" ? { ru: `${m} в месяц`, en: `${m} per month`, ka: `${m} თვეში` }[lang] : m;
}

/** Значения параметров для страницы объявления: [подпись, значение]. */
export function attrRows(i: Pick<BoardItem, "cat" | "sub" | "attrs" | "year" | "mileage" | "condition">, lang: Locale): [string, string][] {
  const s = subOf(i.cat, i.sub);
  const rows: [string, string][] = [];
  if (i.condition && !s?.noCondition) rows.push([{ ru: "Состояние", en: "Condition", ka: "მდგომარეობა" }[lang], CONDITION[i.condition][lang]]);
  for (const a of s?.attrs ?? []) {
    const raw = a.k === "year" ? i.year : a.k === "mileage" ? i.mileage : i.attrs?.[a.k];
    if (raw == null || raw === "") continue;
    const v = a.type === "select" ? (a.options?.find(([k]) => k === raw)?.[1][lang] ?? String(raw)) : a.k === "mileage" ? nf(Number(raw)) : String(raw);
    rows.push([a.label[lang], a.unit ? `${v} ${a.unit[lang]}` : v]);
  }
  return rows;
}

export const CONDITION: Record<"new" | "used", L3> = { new: l("Новое", "New", "ახალი"), used: l("Б/у", "Used", "მეორადი") };
export const SELLER: Record<"private" | "company", L3> = { private: l("Частное лицо", "Private seller", "კერძო პირი"), company: l("Компания", "Company", "კომპანია") };

/* ---------- фильтры ---------- */

export type BoardFilter = {
  cat?: string;
  sub?: string;
  city?: string;
  q?: string;
  min?: number;
  max?: number;
  cond?: "new" | "used";
  seller?: "private" | "company";
  photo?: boolean;
  ship?: boolean;
  free?: boolean;
  yearMin?: number;
  yearMax?: number;
  mileageMax?: number;
  attrs?: Record<string, string>;
  sort?: "cheap" | "expensive";
  page?: number;
};
type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const posInt = (v: string) => {
  const n = Math.round(Number(v.replace(/[\s,]/g, "")));
  return Number.isFinite(n) && n > 0 && n < 1e9 ? n : undefined;
};

export function parseFilter(sp: SP, cities: readonly string[], cat?: string, sub?: string): BoardFilter {
  const f: BoardFilter = { cat, sub };
  const city = one(sp.city);
  if (cities.includes(city)) f.city = city;
  const q = one(sp.q).trim().slice(0, 80);
  if (q) f.q = q;
  f.min = posInt(one(sp.min));
  f.max = posInt(one(sp.max));
  const c = one(sp.cond);
  if (c === "new" || c === "used") f.cond = c;
  const s = one(sp.seller);
  if (s === "private" || s === "company") f.seller = s;
  if (one(sp.photo)) f.photo = true;
  if (one(sp.ship)) f.ship = true;
  if (one(sp.free)) f.free = true;
  f.yearMin = posInt(one(sp.y1));
  f.yearMax = posInt(one(sp.y2));
  f.mileageMax = posInt(one(sp.km));
  const attrs: Record<string, string> = {};
  for (const a of subOf(cat, sub)?.attrs ?? []) {
    const v = one(sp[`a_${a.k}`]);
    if (a.type === "select" && a.filter && a.options?.some(([k]) => k === v)) attrs[a.k] = v;
  }
  if (Object.keys(attrs).length) f.attrs = attrs;
  const sort = one(sp.sort);
  if (sort === "cheap" || sort === "expensive") f.sort = sort;
  f.page = posInt(one(sp.p)) ?? 1;
  return f;
}

/** Слова запроса без окончаний: «столы» найдёт «стол». */
export function queryStems(q: string): string[] {
  return (q.toLowerCase().replace(/ё/g, "е").match(/[\p{L}\d]+/gu) ?? [])
    .filter((w) => w.length > 1)
    .slice(0, 6)
    .map((w) => (/^\d/.test(w) || !/[а-я]/.test(w) ? w : w.length >= 7 ? w.slice(0, -2) : w.length >= 5 ? w.slice(0, -1) : w));
}

/** Подходит ли объявление под фильтр (уведомления по сохранённым поискам и работа без базы). */
export function matchesFilter(i: BoardItem, f: BoardFilter): boolean {
  if (f.cat && i.cat !== f.cat) return false;
  if (f.sub && i.sub !== f.sub) return false;
  if (f.city && i.city !== f.city) return false;
  if (f.free && i.price_kind !== "free") return false;
  if (f.min && !(i.price_gel != null && i.price_gel >= f.min)) return false;
  if (f.max && !(i.price_kind === "free" || (i.price_gel != null && i.price_gel <= f.max))) return false;
  if (f.cond && i.condition !== f.cond) return false;
  if (f.seller && i.seller_type !== f.seller) return false;
  if (f.photo && !i.photos.length) return false;
  if (f.ship && !i.ship) return false;
  if (f.yearMin && !((i.year ?? 0) >= f.yearMin)) return false;
  if (f.yearMax && !(i.year != null && i.year <= f.yearMax)) return false;
  if (f.mileageMax && !(i.mileage != null && i.mileage <= f.mileageMax)) return false;
  for (const [k, v] of Object.entries(f.attrs ?? {})) if (i.attrs?.[k] !== v) return false;
  if (f.q) {
    const hay = `${i.title} ${i.description ?? ""}`.toLowerCase().replace(/ё/g, "е");
    if (!queryStems(f.q).every((w) => hay.includes(w))) return false;
  }
  return true;
}

/** Адрес ленты с фильтром. */
export function boardHref(lang: Locale, f: BoardFilter, patch: Partial<BoardFilter> = {}): string {
  const x = { ...f, ...patch };
  const p = new URLSearchParams();
  if (x.q) p.set("q", x.q);
  if (x.city) p.set("city", x.city);
  if (x.min) p.set("min", String(x.min));
  if (x.max) p.set("max", String(x.max));
  if (x.cond) p.set("cond", x.cond);
  if (x.seller) p.set("seller", x.seller);
  if (x.photo) p.set("photo", "1");
  if (x.ship) p.set("ship", "1");
  if (x.free) p.set("free", "1");
  if (x.sub === f.sub && x.cat === f.cat) {
    if (x.yearMin) p.set("y1", String(x.yearMin));
    if (x.yearMax) p.set("y2", String(x.yearMax));
    if (x.mileageMax) p.set("km", String(x.mileageMax));
    for (const [k, v] of Object.entries(x.attrs ?? {})) p.set(`a_${k}`, v);
  }
  if (x.sort) p.set("sort", x.sort);
  if (x.page && x.page > 1) p.set("p", String(x.page));
  const qs = p.toString();
  return `/${lang}/board${x.cat ? `/${x.cat}${x.sub ? `/${x.sub}` : ""}` : ""}${qs ? `?${qs}` : ""}`;
}

/* ---------- запрещённое ---------- */

// Подсказка админу при проверке: само объявление никто не отклоняет автоматически
const FORBIDDEN =
  /оружи|пистолет|патрон|травмат|наркот|марихуан|каннабис|кокаин|мефедрон|рецептурн|антибиотик|абортив|алкогол|сигарет|кальянный табак|\bвейп|паспорт|водительск\S* прав|справк[аи]\b|диплом купить|интим|эскорт|казино|ставк[аи] на|крипт|биткоин|usdt|пассивн\S* доход|gun\b|weapon|drugs?\b|cannabis|escort|casino|crypto/i;
export function forbiddenHit(text: string): string | null {
  return rx(FORBIDDEN).exec(text)?.[0].trim() ?? null;
}
