import type { Metadata } from "next";
import { Crumbs } from "@/components/Crumbs";
import { BOARD_DAYS, BUMP_DAYS, MAX_ACTIVE } from "@/lib/board";
import { boardIndexable } from "@/lib/board-db";
import { BT } from "@/lib/board-text";
import { langOf, pageMeta, type LangParams } from "@/lib/i18n/page";

const R = {
  ru: [
    ["Кто может разместить", ["Любой человек или компания. Нужно зарегистрироваться по почте или телефону. Номер в объявлении показываем только подтверждённый: чужой вписать нельзя. Размещение бесплатное, комиссии нет.", `Одновременно можно держать до ${MAX_ACTIVE} объявлений.`]],
    ["Как это работает", ["Перед публикацией мы смотрим каждое объявление. Обычно на это уходит до одного дня.", `Объявление живёт ${BOARD_DAYS} дней. За 3 дня до конца придёт напоминание, продлить можно одной кнопкой.`, `Раз в ${BUMP_DAYS} дней объявление можно бесплатно поднять в ленте.`, "После трёх жалоб объявление скрывается до нашей проверки."]],
    ["Каким должно быть объявление", ["Одно объявление — одна вещь или один комплект.", "Фото именно вашей вещи, а не картинка из интернета. Дефекты не прячем.", "Настоящая цена. «1 ₾» и «цена в личку» не пропустим: для этого есть «Договорная».", "Без телефона, ссылок и рекламы в названии."]],
    ["Отзывы о продавцах", ["Отзыв может оставить тот, кому продавец ответил в переписке на сайте. По одному объявлению — один отзыв.", "Перед публикацией мы читаем каждый отзыв. Плохие оценки не прячем, снимаем только оскорбления, рекламу и чужие личные данные.", "Продавец может ответить на отзыв, ответ увидят все."]],
    ["Что нельзя размещать", ["Оружие, патроны, взрывчатые вещества.", "Наркотики, психоактивные вещества, лекарства.", "Алкоголь, табак, вейпы.", "Документы, банковские карты, аккаунты, базы данных.", "Подделки, краденое, товары без права продажи.", "Животных и растения, торговля которыми запрещена.", "Интимные услуги, азартные игры, «лёгкий заработок», финансовые схемы."]],
    ["Безопасность", ["NomerOk не продавец и не посредник: мы не принимаем оплату, не доставляем товары и не проверяем их качество.", "Не отправляйте предоплату и не вводите данные карты по ссылкам от покупателя или продавца.", "Встречайтесь в людном месте и осмотрите вещь до оплаты.", "Подозрительное объявление отметьте кнопкой «Пожаловаться»."]],
  ],
  en: [
    ["Who can post", ["Any person or company. You need to sign up with an email or a phone number. Only a confirmed number is shown in an ad, so nobody can post someone else's. Posting is free, there's no commission.", `You can have up to ${MAX_ACTIVE} ads at a time.`]],
    ["How it works", ["We look at every ad before it goes live. It usually takes up to a day.", `An ad stays live for ${BOARD_DAYS} days. You'll get a reminder 3 days before the end and can extend it with one tap.`, `Every ${BUMP_DAYS} days you can move your ad to the top for free.`, "After three reports an ad is hidden until we check it."]],
    ["What a good ad looks like", ["One ad, one item or one set.", "Photos of your actual item, not a picture from the internet. Show the flaws.", "A real price. We don't accept “1 ₾”: choose “On request” instead.", "No phone numbers, links or advertising in the title."]],
    ["Seller reviews", ["You can review a seller who has replied to you in a chat on the site. One ad, one review.", "We read every review before it goes live. We don't hide low ratings; we only remove insults, advertising and other people's personal data.", "The seller can reply, and everyone will see it."]],
    ["What you can't post", ["Weapons, ammunition, explosives.", "Drugs, psychoactive substances, medicines.", "Alcohol, tobacco, vapes.", "Documents, bank cards, accounts, databases.", "Fakes, stolen goods, items you have no right to sell.", "Animals and plants that are illegal to trade.", "Adult services, gambling, “easy money”, financial schemes."]],
    ["Safety", ["NomerOk is neither the seller nor an intermediary: we don't take payments, deliver goods or check their quality.", "Don't send prepayments or enter card details via links from a buyer or a seller.", "Meet in a public place and check the item before paying.", "If an ad looks suspicious, tap “Report”."]],
  ],
  ka: [
    ["ვის შეუძლია განთავსება", ["ნებისმიერ ადამიანს ან კომპანიას. საჭიროა რეგისტრაცია ელფოსტით ან ტელეფონით. განცხადებაში ჩანს მხოლოდ დადასტურებული ნომერი. განთავსება უფასოა, საკომისიო არ არის.", `ერთდროულად შეიძლება ${MAX_ACTIVE} განცხადებამდე.`]],
    ["როგორ მუშაობს", ["გამოქვეყნებამდე ყველა განცხადებას ვნახულობთ. ჩვეულებრივ ერთ დღემდე.", `განცხადება საიტზეა ${BOARD_DAYS} დღე. დასრულებამდე 3 დღით ადრე მოვა შეხსენება.`, `${BUMP_DAYS} დღეში ერთხელ განცხადების აწევა უფასოა.`, "სამი საჩივრის შემდეგ განცხადება იმალება შემოწმებამდე."]],
    ["როგორი უნდა იყოს განცხადება", ["ერთი განცხადება — ერთი ნივთი ან კომპლექტი.", "თქვენი ნივთის ფოტო და არა სურათი ინტერნეტიდან. აჩვენეთ დეფექტები.", "ნამდვილი ფასი. თუ ფასს არ წერთ, აირჩიეთ «შეთანხმებით».", "სათაურში ტელეფონის, ბმულისა და რეკლამის გარეშე."]],
    ["შეფასებები", ["შეფასება შეუძლია მას, ვისაც გამყიდველმა საიტზე მიწერილზე უპასუხა. ერთ განცხადებაზე ერთი შეფასება.", "გამოქვეყნებამდე ყველა შეფასებას ვკითხულობთ. დაბალ შეფასებას არ ვმალავთ, ვშლით მხოლოდ შეურაცხყოფას, რეკლამასა და სხვის პირად მონაცემებს.", "გამყიდველს შეუძლია პასუხის გაცემა."]],
    ["რისი განთავსება არ შეიძლება", ["იარაღი, ვაზნები, ასაფეთქებელი ნივთიერებები.", "ნარკოტიკები, ფსიქოაქტიური ნივთიერებები, წამლები.", "ალკოჰოლი, თამბაქო, ვეიპები.", "დოკუმენტები, საბანკო ბარათები, ანგარიშები, მონაცემთა ბაზები.", "ყალბი და მოპარული ნივთები.", "ცხოველები და მცენარეები, რომელთა ვაჭრობა აკრძალულია.", "ინტიმური მომსახურება, აზარტული თამაშები, ფინანსური სქემები."]],
    ["უსაფრთხოება", ["NomerOk არც გამყიდველია და არც შუამავალი: არ ვიღებთ თანხას, არ ვაწვდით ნივთებს და არ ვამოწმებთ ხარისხს.", "ნუ გადაიხდით წინასწარ და ნუ შეიყვანთ ბარათის მონაცემებს ბმულით.", "შეხვდით ხალხმრავალ ადგილას და გადახდამდე შეამოწმეთ ნივთი.", "საეჭვო განცხადებაზე დააჭირეთ «გასაჩივრებას»."]],
  ],
} as const;

export async function generateMetadata({ params }: LangParams): Promise<Metadata> {
  const lang = await langOf(params);
  return { ...pageMeta(lang, "/board/rules", BT[lang].rules), ...((await boardIndexable()) ? {} : { robots: { index: false, follow: true } }) };
}

export default async function BoardRules({ params }: LangParams) {
  const lang = await langOf(params);
  return (
    <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-7">
      <Crumbs lang={lang} items={[{ label: BT[lang].title, href: `/${lang}/board` }]} />
      <div className="prose-page mt-6 max-w-3xl">
        <h1 className="text-[26px] font-bold">{BT[lang].rules}</h1>
        {R[lang].map(([h, xs]) => (
          <section key={h}>
            <h2>{h}</h2>
            <ul>
              {xs.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
