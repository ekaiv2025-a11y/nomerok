/*
 * Тексты страниц «Политика конфиденциальности» (/privacy) и «О проекте» (/about).
 * Раздел про рекламу Google написан по требованиям AdSense: сторонние поставщики и cookie,
 * персонализированная реклама и где её отключить.
 */
import type { Locale } from "./i18n/config";

type Sec = { h: string; p?: string[]; li?: string[] };
type Doc = { title: string; desc: string; updated: string; intro: string; sections: Sec[] };

const UPDATED = { ru: "Обновлено 30 ноября 2026 г.", en: "Last updated: 30 November 2026", ka: "განახლდა: 2026 წლის 30 ნოემბერი" };

export const PRIVACY_PAGE: Record<Locale, Doc> = {
  ru: {
    title: "Политика конфиденциальности и cookie",
    desc: "Какие данные собирает NomerOk.ge, зачем, где они хранятся, как сайт использует cookie и рекламу Google и как удалить свои данные.",
    updated: UPDATED.ru,
    intro: "NomerOk.ge — каталог специалистов и городской портал по Грузии. Здесь написано, какие данные мы получаем, зачем они нужны и как ими управлять. Вопросы и просьбы об удалении данных — через страницу «Написать нам».",
    sections: [
      {
        h: "Какие данные мы получаем",
        li: [
          "Специалисты: то, что вы сами указали в анкете, — имя, услуги, цены, фото, телефон, ссылки. Контакты из анкеты видят посетители сайта: для этого анкета и создаётся.",
          "Анкеты, составленные редакцией: часть анкет (например, врачи клиник и нотариусы) мы составляем по открытым официальным данным — сайтам клиник, реестрам. Такие анкеты помечены, а контакты в них — рабочие контакты организации. Специалист может попросить исправить или удалить анкету.",
          "Клиенты: текст заявки, имя и телефон. Телефон получают только специалисты, которые взялись за заявку.",
          "Вход через Telegram: номер чата, ник и номер телефона, если вы поделились им с ботом.",
          "Вход через Google или Facebook: имя, адрес почты и номер аккаунта в этом сервисе. Пароли, контакты и переписки мы не получаем и не запрашиваем.",
          "Вход по почте: адрес и одноразовый код. Код хранится только в зашифрованном виде и сгорает через 15 минут.",
          "Регистрация на доске объявлений: почта или номер телефона, имя и пароль. Пароль мы не видим: хранится только его зашифрованный отпечаток. Номер показываем в ваших объявлениях, если вы разрешили звонки. Если код приходит по СМС, её отправляет грузинский сервис smsoffice.ge: он получает номер и текст с кодом.",
          "Технические данные: адрес страницы, тип браузера и устройства, примерная страна — их обезличенно собирают счётчики посещений.",
        ],
      },
      {
        h: "Зачем",
        p: ["Чтобы вы могли войти на сайт, получать заявки и отклики, оставлять отзывы и получать важные уведомления, а мы — понимать, какие страницы полезны, и бороться со спамом. Данные не продаём и не передаём для рекламных рассылок."],
      },
      {
        h: "Где хранятся данные",
        p: ["База данных — Supabase, сайт работает на Vercel, письма отправляются через Resend, уведомления — через Telegram. Данные хранятся, пока существует ваш аккаунт или анкета; после удаления аккаунта мы удаляем анкету и заявки."],
      },
      {
        h: "Cookie и похожие технологии",
        li: [
          "Необходимые: запоминают вход (до года), выбранный язык и город. Без них сайт не сможет вас «узнать».",
          "Статистика: Яндекс Метрика, Google Analytics и Vercel Analytics обезличенно считают, какие страницы смотрят и откуда приходят. Чтобы делать формы удобнее, сайт отмечает шаги в формах (открыл, начал, отправил) — без того, что вы вводите.",
          "Реклама: на страницах сайта показывается реклама Google AdSense (подробнее — ниже).",
          "Отключить или удалить cookie можно в настройках браузера. Если отключить необходимые cookie, вход на сайт работать не будет.",
        ],
      },
      {
        h: "Реклама Google",
        li: [
          "Сторонние поставщики, в том числе Google, используют файлы cookie, чтобы показывать рекламу на основе прошлых посещений пользователем этого и других сайтов.",
          "Рекламные cookie позволяют Google и его партнёрам показывать вам объявления на основе ваших посещений NomerOk.ge и других сайтов в интернете.",
          "Отключить персонализированную рекламу можно в настройках рекламы Google: adssettings.google.com. Отказаться от cookie сторонних рекламных сетей можно на сайтах aboutads.info/choices и youronlinechoices.eu.",
          "Как Google использует данные сайтов-партнёров: policies.google.com/technologies/partner-sites.",
          "Посетителям из Европейского союза, Великобритании и Швейцарии сайт показывает запрос согласия на использование cookie для рекламы; выбор можно изменить в любой момент.",
          "Мы не выбираем, какие именно объявления вы увидите, и не передаём Google ваши анкеты, заявки и контакты.",
        ],
      },
      {
        h: "Ваши права и удаление данных",
        p: ["Вы можете попросить показать, исправить или удалить ваши данные: напишите через страницу «Написать нам» или боту NomerOk в Telegram. Удалим аккаунт, анкету и заявки. Вход через Google можно отключить и в настройках вашего аккаунта Google."],
      },
      {
        h: "Дети",
        p: ["Сайт не предназначен для детей. Мы сознательно не собираем данные детей; если вы узнали, что ребёнок оставил свои данные, напишите нам — удалим."],
      },
      {
        h: "Изменения",
        p: ["Если правила изменятся, мы обновим эту страницу и дату вверху."],
      },
    ],
  },
  en: {
    title: "Privacy and cookie policy",
    desc: "What data NomerOk.ge collects and why, where it is stored, how the site uses cookies and Google ads, and how to delete your data.",
    updated: UPDATED.en,
    intro: "NomerOk.ge is a directory of specialists and a city portal for Georgia. This page explains what data we receive, why we need it and how you can control it. For questions or deletion requests, use the Contact page.",
    sections: [
      {
        h: "What data we receive",
        li: [
          "Specialists: what you enter in your profile — name, services, prices, photo, phone, links. Profile contacts are visible to visitors; that is the purpose of a profile.",
          "Profiles compiled by our editors: some profiles (e.g. clinic doctors and notaries) are compiled from open official sources such as clinic websites and registries. They are marked as such and list the organisation's work contacts. A specialist can ask us to correct or remove the profile.",
          "Clients: the request text, name and phone. The phone is only shared with specialists who take the request.",
          "Telegram sign-in: chat ID, username and phone number if you shared it with the bot.",
          "Sign-up on the classifieds board: email or phone number, name and password. We never see the password: only an encrypted fingerprint is stored. The number is shown in your ads if you allow calls. If the code comes by text message, it is sent by the Georgian service smsoffice.ge, which receives the number and the text with the code.",
          "Google or Facebook sign-in: name, email and account ID in that service. We never receive or request passwords, contacts or messages.",
          "Email sign-in: your address and a one-time code. The code is stored only as a hash and expires in 15 minutes.",
          "Technical data: page address, browser and device type, approximate country — collected anonymously by visit counters.",
        ],
      },
      { h: "Why", p: ["So you can sign in, receive requests and replies, leave reviews and get important notices, and so we can see which pages are useful and fight spam. We don't sell data or share it for marketing emails."] },
      { h: "Where data is stored", p: ["Database: Supabase; the site runs on Vercel; emails are sent via Resend and notifications via Telegram. Data is kept while your account or profile exists; when you delete your account we delete your profile and requests."] },
      {
        h: "Cookies and similar technologies",
        li: [
          "Essential: keep you signed in (up to a year) and remember your language and city.",
          "Statistics: Yandex Metrica, Google Analytics and Vercel Analytics anonymously count which pages are viewed and where visitors come from. To improve forms, the site records form steps (opened, started, sent) without what you type.",
          "Advertising: the site shows Google AdSense ads (see below).",
          "You can disable or delete cookies in your browser settings. Without essential cookies, sign-in will not work.",
        ],
      },
      {
        h: "Google advertising",
        li: [
          "Third-party vendors, including Google, use cookies to serve ads based on a user's prior visits to this website or other websites.",
          "Google's use of advertising cookies enables it and its partners to serve ads to you based on your visits to NomerOk.ge and/or other sites on the Internet.",
          "You can opt out of personalised advertising in Google Ads Settings: adssettings.google.com. You can opt out of third-party vendors' cookies at aboutads.info/choices and youronlinechoices.eu.",
          "How Google uses data from partner sites: policies.google.com/technologies/partner-sites.",
          "Visitors from the European Union, the UK and Switzerland are asked for consent to advertising cookies; you can change your choice at any time.",
          "We don't choose which specific ads you see and we don't share your profiles, requests or contacts with Google.",
        ],
      },
      { h: "Your rights and deletion", p: ["You can ask us to show, correct or delete your data via the Contact page or the NomerOk Telegram bot. We will delete your account, profile and requests. You can also remove Google sign-in in your Google account settings."] },
      { h: "Children", p: ["The site is not intended for children. We do not knowingly collect children's data; if you learn that a child has submitted data, contact us and we will delete it."] },
      { h: "Changes", p: ["If this policy changes, we will update this page and the date above."] },
    ],
  },
  ka: {
    title: "კონფიდენციალურობის და cookie-ს პოლიტიკა",
    desc: "რა მონაცემებს აგროვებს NomerOk.ge და რისთვის, სად ინახება, როგორ იყენებს საიტი cookie-ს და Google-ის რეკლამას და როგორ წავშალოთ მონაცემები.",
    updated: UPDATED.ka,
    intro: "NomerOk.ge არის სპეციალისტების კატალოგი და ქალაქის პორტალი საქართველოსთვის. აქ წერია, რა მონაცემებს ვიღებთ, რისთვის გვჭირდება და როგორ შეგიძლიათ მათი მართვა. კითხვებისა და წაშლის მოთხოვნისთვის გამოიყენეთ გვერდი «დაგვიკავშირდით».",
    sections: [
      {
        h: "რა მონაცემებს ვიღებთ",
        li: [
          "სპეციალისტები: ის, რაც თავად მიუთითეთ ანკეტაში — სახელი, მომსახურება, ფასები, ფოტო, ტელეფონი, ბმულები. ანკეტის კონტაქტებს საიტის ვიზიტორები ხედავენ.",
          "რედაქციის მიერ შედგენილი ანკეტები: ზოგიერთ ანკეტას (მაგ. კლინიკების ექიმები, ნოტარიუსები) ვადგენთ ღია ოფიციალური წყაროებიდან. ასეთი ანკეტები მონიშნულია, კონტაქტები კი ორგანიზაციის სამუშაო კონტაქტებია. სპეციალისტს შეუძლია მოითხოვოს ანკეტის შესწორება ან წაშლა.",
          "კლიენტები: განაცხადის ტექსტი, სახელი და ტელეფონი. ტელეფონს იღებენ მხოლოდ ის სპეციალისტები, ვინც განაცხადს აიღებს.",
          "შესვლა Telegram-ით: ჩატის ნომერი, ნიკი და ტელეფონი, თუ ბოტს გაუზიარეთ.",
          "განცხადებების დაფაზე რეგისტრაცია: ელფოსტა ან ტელეფონის ნომერი, სახელი და პაროლი. პაროლს ვერ ვხედავთ: ინახება მხოლოდ დაშიფრული ანაბეჭდი. ნომერი ჩანს თქვენს განცხადებებში, თუ ზარები დაუშვით. თუ კოდი SMS-ით მოდის, მას აგზავნის ქართული სერვისი smsoffice.ge.",
          "შესვლა Google-ით ან Facebook-ით: სახელი, ელფოსტა და ანგარიშის ნომერი. პაროლებს, კონტაქტებს და მიმოწერას არ ვიღებთ.",
          "შესვლა ელფოსტით: მისამართი და ერთჯერადი კოდი, რომელიც ინახება მხოლოდ ჰეშის სახით და 15 წუთში უქმდება.",
          "ტექნიკური მონაცემები: გვერდის მისამართი, ბრაუზერის და მოწყობილობის ტიპი, სავარაუდო ქვეყანა — ანონიმურად.",
        ],
      },
      { h: "რისთვის", p: ["რომ შეძლოთ შესვლა, განაცხადებისა და პასუხების მიღება, შეფასებების დატოვება და მნიშვნელოვანი შეტყობინებების მიღება, ჩვენ კი — გავიგოთ, რომელი გვერდებია სასარგებლო, და ვებრძოლოთ სპამს. მონაცემებს არ ვყიდით."] },
      { h: "სად ინახება მონაცემები", p: ["მონაცემთა ბაზა — Supabase, საიტი მუშაობს Vercel-ზე, წერილები იგზავნება Resend-ით, შეტყობინებები — Telegram-ით. ანგარიშის წაშლისას ვშლით ანკეტას და განაცხადებს."] },
      {
        h: "Cookie და მსგავსი ტექნოლოგიები",
        li: [
          "აუცილებელი: ინახავს შესვლას (წლამდე), ენას და ქალაქს.",
          "სტატისტიკა: Yandex Metrica, Google Analytics და Vercel Analytics ანონიმურად ითვლის ვიზიტებს.",
          "რეკლამა: საიტზე ჩანს Google AdSense-ის რეკლამა (იხ. ქვემოთ).",
          "Cookie-ს გათიშვა ან წაშლა შეგიძლიათ ბრაუზერის პარამეტრებში.",
        ],
      },
      {
        h: "Google-ის რეკლამა",
        li: [
          "მესამე მხარის მომწოდებლები, მათ შორის Google, იყენებენ cookie-ს, რომ აჩვენონ რეკლამა მომხმარებლის მიერ ამ და სხვა საიტების წინა ვიზიტების საფუძველზე.",
          "სარეკლამო cookie საშუალებას აძლევს Google-ს და მის პარტნიორებს, გაჩვენოთ რეკლამა NomerOk.ge-ზე და სხვა საიტებზე თქვენი ვიზიტების მიხედვით.",
          "პერსონალიზებული რეკლამის გათიშვა შეგიძლიათ Google-ის რეკლამის პარამეტრებში: adssettings.google.com. მესამე მხარის cookie-ზე უარის თქმა — aboutads.info/choices და youronlinechoices.eu.",
          "როგორ იყენებს Google პარტნიორი საიტების მონაცემებს: policies.google.com/technologies/partner-sites.",
          "ევროკავშირის, დიდი ბრიტანეთის და შვეიცარიის ვიზიტორებს საიტი სთხოვს თანხმობას სარეკლამო cookie-ზე.",
        ],
      },
      { h: "თქვენი უფლებები", p: ["შეგიძლიათ მოითხოვოთ თქვენი მონაცემების ნახვა, შესწორება ან წაშლა «დაგვიკავშირდით» გვერდიდან ან Telegram-ბოტით."] },
      { h: "ბავშვები", p: ["საიტი არ არის განკუთვნილი ბავშვებისთვის და შეგნებულად არ აგროვებს მათ მონაცემებს."] },
      { h: "ცვლილებები", p: ["პოლიტიკის შეცვლისას განვაახლებთ ამ გვერდს და თარიღს."] },
    ],
  },
};

export const ABOUT_PAGE: Record<Locale, Doc> = {
  ru: {
    title: "О проекте NomerOk.ge",
    desc: "NomerOk.ge — каталог специалистов и городской портал по Грузии: кто мы, как устроен сайт, откуда берутся анкеты и статьи и как с нами связаться.",
    updated: UPDATED.ru,
    intro: "NomerOk.ge — каталог специалистов и городской портал по Грузии. Проект начался в Батуми, а сейчас на сайте есть специалисты из разных городов страны. Наша задача простая: чтобы нужного мастера, врача или полезный номер можно было найти за пару минут и связаться напрямую — без посредников и наценок.",
    sections: [
      {
        h: "Что есть на сайте",
        li: [
          "Каталог специалистов: сантехники, электрики, мастера по ремонту, уборка, врачи и стоматологи, репетиторы, юристы, нотариусы, фотографы, мастера красоты и другие — с ценами, фото работ и отзывами.",
          "Заявки: можно описать задачу, и специалисты откликнутся сами.",
          "Журнал: большие статьи с ценами и инструкциями — сколько стоит уборка или ремонт, как выбрать специалиста, жизнь в Грузии.",
          "Места, полезные телефоны, афиша, путеводитель по Грузии, новостройки, аренда и продажа жилья.",
        ],
      },
      {
        h: "Откуда берутся анкеты",
        p: [
          "Большинство анкет специалисты создают и заполняют сами. Часть анкет — например, врачей клиник и нотариусов — составляет редакция по открытым официальным данным (сайты клиник, реестры); такие анкеты помечены, а контакты в них — рабочие контакты организации. Специалист может написать нам, чтобы исправить такую анкету или удалить её.",
          "Порядок в каталоге зависит от активности и заполненности анкеты, отзывов и ротации. Места в выдаче мы не продаём.",
        ],
      },
      {
        h: "Как мы пишем статьи",
        li: [
          "Цены — только из открытых прайсов компаний, объявлений и официальных тарифов, с указанием месяца, когда их проверили. Ссылки на источники — под каждой статьёй.",
          "Не выдумываем отзывы, истории клиентов и «средние цены», не пишем о политике и не рекламируем компании в тексте.",
          "Нашли ошибку или устаревшую цену — напишите нам, исправим.",
        ],
      },
      {
        h: "Чего мы не делаем",
        li: [
          "Не берём деньги с клиентов и не участвуем в договорённостях между клиентом и специалистом.",
          "Не проверяем дипломы и документы специалистов — специалисты публикуют их сами и сами за них отвечают. Перед заказом смотрите отзывы, портфолио и договаривайтесь о цене заранее.",
        ],
      },
      {
        h: "Как зарабатывает сайт",
        p: ["Регистрация для специалистов бесплатная. Сайт показывает рекламу Google; как это связано с cookie, написано в политике конфиденциальности."],
      },
      {
        h: "Контакты",
        p: ["Вопросы, предложения, жалобы и просьбы удалить данные — через страницу «Написать нам» или в Telegram."],
      },
    ],
  },
  en: {
    title: "About NomerOk.ge",
    desc: "NomerOk.ge is a directory of specialists and a city portal for Georgia: who we are, how the site works, where profiles and articles come from, and how to contact us.",
    updated: UPDATED.en,
    intro: "NomerOk.ge is a directory of specialists and a city portal for Georgia. It started in Batumi and now lists specialists from cities across the country. Our goal is simple: help you find the right tradesperson, doctor or useful phone number in a couple of minutes and contact them directly — no middlemen, no markups.",
    sections: [
      {
        h: "What's on the site",
        li: [
          "Specialists directory: plumbers, electricians, renovation, cleaning, doctors and dentists, tutors, lawyers, notaries, photographers, beauty and more — with prices, work photos and reviews.",
          "Requests: describe your task and specialists reply themselves.",
          "Journal: long guides with prices and how-tos (in Russian).",
          "Places, useful phone numbers, events, a guide to Georgia, new builds, property for rent and sale.",
        ],
      },
      {
        h: "Where profiles come from",
        p: [
          "Most profiles are created and filled in by specialists themselves. Some — e.g. clinic doctors and notaries — are compiled by our editors from open official sources; they are marked as such and list the organisation's work contacts. A specialist can contact us to correct or remove such a profile.",
          "Ordering in the directory depends on activity, profile completeness, reviews and rotation. We don't sell positions.",
        ],
      },
      {
        h: "How we write articles",
        li: [
          "Prices come only from open price lists, listings and official tariffs, with the month they were checked. Sources are listed under each article.",
          "We don't invent reviews, customer stories or average prices, we don't write about politics and don't advertise companies in the text.",
          "Found a mistake or an outdated price? Let us know and we'll fix it.",
        ],
      },
      {
        h: "What we don't do",
        li: [
          "We don't charge clients and are not a party to agreements between clients and specialists.",
          "We don't verify specialists' diplomas or documents — specialists publish them and are responsible for them.",
        ],
      },
      { h: "How the site is funded", p: ["Registration for specialists is free. The site shows Google ads; how this relates to cookies is explained in the privacy policy."] },
      { h: "Contact", p: ["Questions, suggestions, complaints and deletion requests — via the Contact page or Telegram."] },
    ],
  },
  ka: {
    title: "პროექტის შესახებ — NomerOk.ge",
    desc: "NomerOk.ge — სპეციალისტების კატალოგი და ქალაქის პორტალი საქართველოსთვის: ვინ ვართ, როგორ მუშაობს საიტი და როგორ დაგვიკავშირდეთ.",
    updated: UPDATED.ka,
    intro: "NomerOk.ge არის სპეციალისტების კატალოგი და ქალაქის პორტალი საქართველოსთვის. პროექტი ბათუმში დაიწყო, ახლა კი საიტზე სხვადასხვა ქალაქის სპეციალისტები არიან. ჩვენი მიზანია, რომ საჭირო ხელოსანი, ექიმი ან სასარგებლო ნომერი რამდენიმე წუთში იპოვოთ და პირდაპირ დაუკავშირდეთ.",
    sections: [
      {
        h: "რა არის საიტზე",
        li: [
          "სპეციალისტების კატალოგი — ფასებით, ნამუშევრების ფოტოებით და შეფასებებით.",
          "განაცხადები: აღწერეთ ამოცანა და სპეციალისტები თავად გიპასუხებენ.",
          "ადგილები, სასარგებლო ტელეფონები, აფიშა, უძრავი ქონება.",
        ],
      },
      {
        h: "საიდან ჩნდება ანკეტები",
        p: [
          "ანკეტების უმეტესობას სპეციალისტები თავად ქმნიან. ზოგიერთს (კლინიკების ექიმები, ნოტარიუსები) რედაქცია ადგენს ღია ოფიციალური წყაროებიდან — ასეთი ანკეტები მონიშნულია. სპეციალისტს შეუძლია ანკეტის შესწორება ან წაშლა.",
          "კატალოგში რიგითობა დამოკიდებულია აქტიურობაზე, ანკეტის შევსებაზე და შეფასებებზე. ადგილებს არ ვყიდით.",
        ],
      },
      {
        h: "რას არ ვაკეთებთ",
        li: ["კლიენტებისგან ფულს არ ვიღებთ.", "სპეციალისტების დიპლომებს და დოკუმენტებს არ ვამოწმებთ — მათზე სპეციალისტები აგებენ პასუხს."],
      },
      { h: "როგორ ფინანსდება საიტი", p: ["სპეციალისტებისთვის რეგისტრაცია უფასოა. საიტზე ჩანს Google-ის რეკლამა."] },
      { h: "კონტაქტი", p: ["კითხვები და წინადადებები — გვერდიდან «დაგვიკავშირდით» ან Telegram-ით."] },
    ],
  },
};

/** Ссылки в тексте политики (адреса Google и рекламных сетей) — делаем кликабельными. */
export const LEGAL_LINKS: Record<string, string> = {
  "adssettings.google.com": "https://adssettings.google.com",
  "aboutads.info/choices": "https://www.aboutads.info/choices",
  "youronlinechoices.eu": "https://www.youronlinechoices.eu",
  "policies.google.com/technologies/partner-sites": "https://policies.google.com/technologies/partner-sites",
};
