import eventsEn from '../../content/story/en/events.ink';
import eventsTr from '../../content/story/tr/events.ink';
import type { Locale } from '../i18n';

/** Compiled event stories per locale. Untranslated locales fall back to English. */
const STORIES: Partial<Record<Locale, string>> & { en: string } = { en: eventsEn, tr: eventsTr };

export function storyFor(locale: Locale): string {
  return STORIES[locale] ?? STORIES.en;
}

export const STORY_LOCALES = Object.keys(STORIES) as Locale[];
