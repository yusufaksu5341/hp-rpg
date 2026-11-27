import mainEn from '../../content/story/en/main.ink';
import type { Locale } from '../i18n';

/** Compiled story per locale. Untranslated locales fall back to English. */
const STORIES: Partial<Record<Locale, string>> & { en: string } = { en: mainEn };

export function storyFor(locale: Locale): string {
  return STORIES[locale] ?? STORIES.en;
}
