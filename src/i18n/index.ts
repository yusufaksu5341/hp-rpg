import { en, type StringKey } from './en';
import { tr } from './tr';
import { DEFAULT_LOCALE, I18n, LOCALES, isLocale, type Locale, type Params } from './i18n';

const STORAGE_KEY = 'hp-rpg:locale';

function storedLocale(): Locale {
  try {
    const v = globalThis.localStorage?.getItem(STORAGE_KEY);
    return isLocale(v) ? v : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

export const i18n = new I18n<StringKey>({ en, tr }, storedLocale());

i18n.onChange((locale) => {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, locale);
  } catch {
    /* storage blocked: the choice lasts for this session only */
  }
  document.documentElement.lang = locale;
});

export const t = (key: StringKey, params?: Params): string => i18n.t(key, params);

export function cycleLocale(): Locale {
  const next = LOCALES[(LOCALES.indexOf(i18n.locale) + 1) % LOCALES.length] ?? DEFAULT_LOCALE;
  i18n.setLocale(next);
  return next;
}

export type { Locale, StringKey };
