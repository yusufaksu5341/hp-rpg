export const LOCALES = ['en', 'tr'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

export type Params = Record<string, string | number>;

/**
 * Minimal string table lookup. English is the source of truth; other locales
 * may be partial and fall back to English key by key.
 */
export class I18n<K extends string = string> {
  private current: Locale;
  private listeners = new Set<(l: Locale) => void>();

  constructor(
    private readonly tables: { en: Record<K, string> } & Partial<Record<Locale, Partial<Record<K, string>>>>,
    locale: Locale = DEFAULT_LOCALE,
  ) {
    this.current = isLocale(locale) ? locale : DEFAULT_LOCALE;
  }

  get locale(): Locale {
    return this.current;
  }

  setLocale(locale: Locale): void {
    if (!isLocale(locale) || locale === this.current) return;
    this.current = locale;
    for (const fn of this.listeners) fn(locale);
  }

  onChange(fn: (l: Locale) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  t(key: K, params?: Params): string {
    const template = this.tables[this.current]?.[key] ?? this.tables.en[key] ?? key;
    if (!params) return template;
    return template.replace(/\{(\w+)\}/g, (match, name: string) =>
      name in params ? String(params[name]) : match,
    );
  }
}

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}
