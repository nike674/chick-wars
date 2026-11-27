// All text shown on the site, in English and Bulgarian.
// To change wording, edit it here.

export const LOCALES = ["en", "bg"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

const en = {
  nav: {
    home: "Home",
    shop: "Shop",
    orders: "My orders",
    cart: "Cart",
    login: "Log in",
    account: "My account",
    admin: "Admin",
    menu: "Menu",
  },
  theme: { toLight: "Switch to light mode", toDark: "Switch to dark mode" },
  lang: { label: "Language" },
  home: {
    tagline: "The card game where chicks go to battle. A new limited collection every month.",
    shopNow: "Shop packs",
    thisMonth: "This month's collection",
    left: "left",
    viewPack: "View pack",
    upcoming: "Coming soon",
    upcomingIntro: "Pre-order upcoming collections before they're released.",
    preorder: "Pre-order",
    releases: "Releases",
    preordersLeft: "pre-orders left",
    soldOut: "Sold out",
    howTitle: "How it works",
    how: [
      ["Limited packs", "Every collection has a fixed number of packs. When they're gone, they're gone."],
      ["Pre-order", "Reserve upcoming packs before release day."],
      ["Pickup or Box Now", "Collect your order in person or get it to a Box Now locker."],
    ],
  },
  status: {
    available: "Available",
    upcoming: "Pre-order",
    sold_out: "Sold out",
    archived: "Past collection",
  },
  auth: {
    loginTitle: "Log in",
    signupTitle: "Create an account",
    loginTab: "Log in",
    signupTab: "Sign up",
    email: "Email",
    password: "Password",
    passwordHint: "At least 8 characters",
    fullName: "Your name",
    loginButton: "Log in",
    signupButton: "Create account",
    needAccount: "You need an account to order packs.",
    checkEmailTitle: "Check your email",
    checkEmail: "We sent you a confirmation link. Click it to activate your account, then log in.",
    errors: {
      invalid: "Wrong email or password.",
      notConfirmed: "Please confirm your email first. Check your inbox (and the spam folder).",
      exists: "An account with this email already exists. Try logging in.",
      weak: "Password is too short. Use at least 8 characters.",
      email: "Please enter a valid email address.",
      rate: "Too many attempts. Please wait a few minutes and try again.",
      generic: "Something went wrong. Please try again.",
      notConfigured: "Accounts are not connected yet (Supabase keys missing).",
      linkExpired: "This confirmation link is invalid or has expired. Please log in or sign up again.",
    },
  },
  account: {
    title: "My account",
    email: "Email",
    name: "Name",
    role: "Role",
    tags: "Tags",
    logout: "Log out",
    roles: { customer: "Customer", admin: "Admin", owner: "Owner" },
    adminPanel: "Open admin panel",
  },
  admin: {
    title: "Admin panel",
    comingSoon: "The admin panel is built in Phase 5. Only admins can see this page.",
  },
  common: { comingSoon: "This page is coming in a later phase.", backHome: "Back to home" },
  footer: { rights: "All rights reserved." },
};

type Dict = typeof en;

const bg: Dict = {
  nav: {
    home: "Начало",
    shop: "Магазин",
    orders: "Моите поръчки",
    cart: "Количка",
    login: "Вход",
    account: "Профил",
    admin: "Админ",
    menu: "Меню",
  },
  theme: { toLight: "Светла тема", toDark: "Тъмна тема" },
  lang: { label: "Език" },
  home: {
    tagline: "Картова игра, в която пиленцата влизат в битка. Нова лимитирана колекция всеки месец.",
    shopNow: "Към пакетите",
    thisMonth: "Колекцията този месец",
    left: "остават",
    viewPack: "Виж пакета",
    upcoming: "Очаквайте скоро",
    upcomingIntro: "Поръчайте предварително следващите колекции още преди излизането им.",
    preorder: "Предварителна поръчка",
    releases: "Излиза на",
    preordersLeft: "остават за предварителна поръчка",
    soldOut: "Изчерпан",
    howTitle: "Как работи",
    how: [
      ["Лимитирани пакети", "Всяка колекция има точен брой пакети. Свършат ли, няма повече."],
      ["Предварителна поръчка", "Запазете пакети преди датата на излизане."],
      ["Лично или Box Now", "Вземете поръчката лично или до автомат на Box Now."],
    ],
  },
  status: {
    available: "Наличен",
    upcoming: "Предварителна поръчка",
    sold_out: "Изчерпан",
    archived: "Минала колекция",
  },
  auth: {
    loginTitle: "Вход",
    signupTitle: "Създай профил",
    loginTab: "Вход",
    signupTab: "Регистрация",
    email: "Имейл",
    password: "Парола",
    passwordHint: "Поне 8 символа",
    fullName: "Вашето име",
    loginButton: "Влез",
    signupButton: "Създай профил",
    needAccount: "Нужен е профил, за да поръчвате пакети.",
    checkEmailTitle: "Проверете имейла си",
    checkEmail: "Изпратихме ви линк за потвърждение. Натиснете го, за да активирате профила си, и след това влезте.",
    errors: {
      invalid: "Грешен имейл или парола.",
      notConfirmed: "Първо потвърдете имейла си. Проверете пощата си (и папка Спам).",
      exists: "Вече има профил с този имейл. Опитайте да влезете.",
      weak: "Паролата е твърде кратка. Използвайте поне 8 символа.",
      email: "Моля, въведете валиден имейл адрес.",
      rate: "Твърде много опити. Изчакайте няколко минути и опитайте отново.",
      generic: "Нещо се обърка. Моля, опитайте отново.",
      notConfigured: "Профилите още не са свързани (липсват ключовете за Supabase).",
      linkExpired: "Линкът за потвърждение е невалиден или е изтекъл. Влезте или се регистрирайте отново.",
    },
  },
  account: {
    title: "Моят профил",
    email: "Имейл",
    name: "Име",
    role: "Роля",
    tags: "Етикети",
    logout: "Изход",
    roles: { customer: "Клиент", admin: "Администратор", owner: "Собственик" },
    adminPanel: "Към админ панела",
  },
  admin: {
    title: "Админ панел",
    comingSoon: "Админ панелът се прави във Фаза 5. Само администратори виждат тази страница.",
  },
  common: { comingSoon: "Тази страница ще бъде добавена в следваща фаза.", backHome: "Към началото" },
  footer: { rights: "Всички права запазени." },
};

const dictionaries: Record<Locale, Dict> = { en, bg };

export function getDictionary(locale: Locale): Dict {
  return dictionaries[locale] ?? en;
}

export type { Dict };
