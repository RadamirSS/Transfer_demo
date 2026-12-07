import type { Lang } from "./config";

export const onixContact = {
  site: "https://onix-ai.it",
  form: "https://onix-ai.it/contact",
};

const contactPhone = "+393893131066";
const contactPhoneLabel = "+39 389 3131066";
const telegramUsername = "Polina_Linaaa";

export const onixMessengers = [
  {
    name: "WhatsApp",
    label: contactPhoneLabel,
    href: `https://wa.me/${contactPhone.slice(1)}`,
  },
  {
    name: "Telegram",
    label: `@${telegramUsername}`,
    href: `https://t.me/${telegramUsername}`,
  },
  {
    name: "Viber",
    label: contactPhoneLabel,
    href: `viber://chat?number=${encodeURIComponent(contactPhone)}`,
  },
] as const;

export const offerCopy = {
  uk: {
    title: "Сайти й боти для перевізників",
    lead: "ONIX розробляє та запускає сайти й Telegram-інструменти для пасажирських перевезень і доставки посилок між Україною та Європою.",
    navServices: "Можливості",
    navDemo: "Демо",
    discuss: "Обговорити проєкт",
    tryDemo: "Спробувати демо",
    demoLaunchHint: "Оберіть демо й відкрийте його одним натисканням.",
    demoLaunchLabels: [
      "Демо сайту",
      "Демо Telegram-бота",
      "Демо Mini App",
      "Демо кабінету",
    ],
    imageAlt: "Пасажирський мікроавтобус на гірській дорозі",
    previewTag: "Приклад заявки",
    previewRoute: "Львів → Мілан",
    previewStatus: "Очікує підтвердження",
    servicesTitle: "Що ONIX може зробити для вас",
    servicesLead:
      "Почніть із сайту-візитки або бота. Калькулятор, бронювання та кабінет водія можна підключити під ваші маршрути й порядок роботи.",
    modules: [
      {
        title: "Сайт-візитка перевізника",
        body: "Ваш бренд, маршрути, розклад і контакти за одним посиланням. Додайте його до профілю Viber або надішліть клієнту в чаті.",
        action: "Подивитися сайт",
      },
      {
        title: "Бот у Telegram",
        body: "Бот приймає заявки на місця й посилки. Клієнт обирає маршрут і залишає дані прямо в чаті.",
        action: "Спробувати бота",
      },
      {
        title: "Mini App у Telegram",
        body: "Розклад, калькулятор і заявки в одному вікні всередині Telegram. Клієнт може перевірити статус замовлення.",
        action: "Відкрити Mini App",
      },
      {
        title: "Кабінет водія",
        body: "Перевіряйте заявки, керуйте рейсами й вільними місцями. Створюйте оголошення та QR-коди для публікації.",
        action: "Відкрити кабінет",
      },
    ],
    demoTitle: "Пройдіть шлях клієнта й водія",
    demoLead:
      "ANDRII TRANS — приклад перевізника. Створіть заявку, перейдіть до кабінету водія й подивіться, як змінюється її статус.",
    scenarios: [
      {
        title: "Бронювання місця",
        body: "Оберіть рейс і залиште заявку. Підтвердіть її в кабінеті й перевірте кількість вільних місць.",
        start: "Забронювати місце",
        finish: "Перевірити заявки",
      },
      {
        title: "Відправлення посилки",
        body: "Оформіть посилку в Telegram-симуляторі. Оновіть її статус і відкрийте сторінку відстеження.",
        start: "Оформити посилку",
        finish: "Керувати посилками",
      },
    ],
    demoNote:
      "Зміни зберігаються у вашому браузері. Використовуйте вигадані дані.",
    calculator: "Перевірити калькулятор",
    resetDone: "Демо скинуто",
    launchTitle: "Як запустимо ваш сервіс",
    steps: [
      {
        title: "Обговоримо ваші рейси",
        body: "Ви розповідаєте, куди їздите, що перевозите та як зараз приймаєте заявки.",
      },
      {
        title: "Зберемо під ваш бренд",
        body: "Погоджуємо потрібні інструменти, додаємо маршрути, контакти й правила приймання заявок.",
      },
      {
        title: "Запустимо й покажемо",
        body: "Публікуємо сайт, підключаємо обрані інструменти та показуємо, як ними користуватися.",
      },
    ],
    contactTitle: "Розкажіть про свої перевезення",
    contactBody:
      "Напишіть, якими маршрутами ви їздите та що хочете автоматизувати. Обговоримо, з чого краще почати.",
    form: "Форма зв’язку ONIX",
  },
  ru: {
    title: "Сайты и боты для перевозчиков",
    lead: "ONIX разрабатывает и запускает сайты и Telegram-инструменты для пассажирских перевозок и доставки посылок между Украиной и Европой.",
    navServices: "Возможности",
    navDemo: "Демо",
    discuss: "Обсудить проект",
    tryDemo: "Попробовать демо",
    demoLaunchHint:
      "Выберите, что хотите открыть. Каждая кнопка ведёт прямо в демо.",
    demoLaunchLabels: [
      "Демо сайта",
      "Демо Telegram-бота",
      "Демо Mini App",
      "Демо кабинета",
    ],
    imageAlt: "Пассажирский микроавтобус на горной дороге",
    previewTag: "Пример заявки",
    previewRoute: "Львов → Милан",
    previewStatus: "Ждёт подтверждения",
    servicesTitle: "Что ONIX может сделать для вас",
    servicesLead:
      "Начните с сайта-визитки или бота. Калькулятор, бронирование и кабинет водителя можно подключить под ваши маршруты и порядок работы.",
    modules: [
      {
        title: "Сайт-визитка перевозчика",
        body: "Ваш бренд, маршруты, расписание и контакты по одной ссылке. Добавьте её в профиль Viber или отправьте клиенту в чате.",
        action: "Посмотреть сайт",
      },
      {
        title: "Бот в Telegram",
        body: "Бот принимает заявки на места и посылки. Клиент выбирает маршрут и оставляет данные прямо в чате.",
        action: "Попробовать бота",
      },
      {
        title: "Mini App в Telegram",
        body: "Расписание, калькулятор и заявки в одном окне внутри Telegram. Клиент может проверить статус заказа.",
        action: "Открыть Mini App",
      },
      {
        title: "Кабинет водителя",
        body: "Проверяйте заявки, управляйте рейсами и свободными местами. Создавайте объявления и QR-коды для публикации.",
        action: "Открыть кабинет",
      },
    ],
    demoTitle: "Пройдите путь клиента и водителя",
    demoLead:
      "ANDRII TRANS — пример перевозчика. Создайте заявку, перейдите в кабинет водителя и посмотрите, как меняется её статус.",
    scenarios: [
      {
        title: "Бронирование места",
        body: "Выберите рейс и оставьте заявку. Подтвердите её в кабинете и проверьте число свободных мест.",
        start: "Забронировать место",
        finish: "Проверить заявки",
      },
      {
        title: "Отправка посылки",
        body: "Оформите посылку в симуляторе Telegram. Обновите её статус и откройте страницу отслеживания.",
        start: "Оформить посылку",
        finish: "Управлять посылками",
      },
    ],
    demoNote:
      "Изменения хранятся в вашем браузере. Используйте вымышленные данные.",
    calculator: "Проверить калькулятор",
    resetDone: "Демо сброшено",
    launchTitle: "Как запустим ваш сервис",
    steps: [
      {
        title: "Обсудим ваши рейсы",
        body: "Вы рассказываете, куда ездите, что перевозите и как сейчас принимаете заявки.",
      },
      {
        title: "Соберём под ваш бренд",
        body: "Согласуем нужные инструменты, добавим маршруты, контакты и правила приёма заявок.",
      },
      {
        title: "Запустим и покажем",
        body: "Опубликуем сайт, подключим выбранные инструменты и покажем, как ими пользоваться.",
      },
    ],
    contactTitle: "Расскажите о своих перевозках",
    contactBody:
      "Напишите, по каким маршрутам вы ездите и что хотите автоматизировать. Обсудим, с чего лучше начать.",
    form: "Форма связи ONIX",
  },
  it: {
    title: "Siti web e bot Telegram per trasportatori",
    lead: "ONIX sviluppa e attiva siti web e strumenti Telegram per il trasporto di passeggeri e la consegna di pacchi tra l’Ucraina e l’Europa.",
    navServices: "Funzionalità",
    navDemo: "Demo",
    discuss: "Parliamo del progetto",
    tryDemo: "Prova la demo",
    demoLaunchHint: "Scegli una demo e aprila con un tocco.",
    demoLaunchLabels: [
      "Demo del sito",
      "Demo del bot Telegram",
      "Demo della Mini App",
      "Demo area autista",
    ],
    imageAlt: "Minibus su una strada di montagna",
    previewTag: "Esempio di richiesta",
    previewRoute: "Leopoli → Milano",
    previewStatus: "In attesa di conferma",
    servicesTitle: "Cosa può realizzare ONIX per te",
    servicesLead:
      "Parti da un sito vetrina o da un bot. Calcolatore, prenotazioni e area autista si possono aggiungere in base alle tue tratte e al tuo modo di lavorare.",
    modules: [
      {
        title: "Sito vetrina per trasportatori",
        body: "Il tuo marchio, le tratte, gli orari e i contatti in un unico link. Aggiungilo al profilo Viber o invialo ai clienti in chat.",
        action: "Guarda il sito",
      },
      {
        title: "Bot su Telegram",
        body: "Il bot raccoglie richieste per posti e pacchi. Il cliente sceglie la tratta e lascia i dati direttamente in chat.",
        action: "Prova il bot",
      },
      {
        title: "Mini App su Telegram",
        body: "Corse, calcolatore e richieste in un’unica schermata di Telegram. Il cliente può controllare lo stato dell’ordine.",
        action: "Apri la Mini App",
      },
      {
        title: "Area autista",
        body: "Controlla le richieste e gestisci corse e posti liberi. Crea annunci e codici QR da pubblicare.",
        action: "Apri l’area autista",
      },
    ],
    demoTitle: "Prova il percorso del cliente e dell’autista",
    demoLead:
      "ANDRII TRANS è un esempio di trasportatore. Crea una richiesta, apri l’area autista e osserva come cambia lo stato.",
    scenarios: [
      {
        title: "Prenotazione di un posto",
        body: "Scegli una corsa e invia una richiesta. Confermala nell’area autista e controlla i posti disponibili.",
        start: "Prenota un posto",
        finish: "Controlla le richieste",
      },
      {
        title: "Spedizione di un pacco",
        body: "Crea una spedizione nel simulatore Telegram. Aggiorna lo stato e apri la pagina di tracciamento.",
        start: "Spedisci un pacco",
        finish: "Gestisci i pacchi",
      },
    ],
    demoNote: "Le modifiche restano nel tuo browser. Usa dati inventati.",
    calculator: "Prova il calcolatore",
    resetDone: "Demo ripristinata",
    launchTitle: "Come attiviamo il tuo servizio",
    steps: [
      {
        title: "Parliamo delle tue corse",
        body: "Ci racconti le tue tratte, cosa trasporti e come ricevi le richieste oggi.",
      },
      {
        title: "Configuriamo il servizio",
        body: "Concordiamo gli strumenti e li prepariamo con il tuo marchio, le tue tratte, i contatti e le regole di prenotazione.",
      },
      {
        title: "Pubblichiamo e ti mostriamo come usarlo",
        body: "Mettiamo online il sito, colleghiamo gli strumenti scelti e ti mostriamo come usarli.",
      },
    ],
    contactTitle: "Raccontaci come lavori",
    contactBody:
      "Scrivici quali tratte copri e cosa vuoi automatizzare. Valutiamo da dove partire.",
    form: "Modulo di contatto ONIX",
  },
} satisfies Record<Lang, unknown>;
