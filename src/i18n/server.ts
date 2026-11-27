import { cookies } from "next/headers";
import { DEFAULT_LOCALE, LOCALES, type Locale, getDictionary } from "./dictionaries";

export const LOCALE_COOKIE = "lang";

/** Reads the chosen language from the "lang" cookie (set by the language switch). */
export async function getLocale(): Promise<Locale> {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return (LOCALES as readonly string[]).includes(value ?? "") ? (value as Locale) : DEFAULT_LOCALE;
}

export async function getT() {
  const locale = await getLocale();
  return { locale, t: getDictionary(locale) };
}
