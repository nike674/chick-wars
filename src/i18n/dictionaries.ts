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
  common: { comingSoon: "Тази страница ще бъде добавена в следваща фаза.", backHome: "Към началото" },
  footer: { rights: "Всички права запазени." },
};

const dictionaries: Record<Locale, Dict> = { en, bg };

export function getDictionary(locale: Locale): Dict {
  return dictionaries[locale] ?? en;
}

export type { Dict };
