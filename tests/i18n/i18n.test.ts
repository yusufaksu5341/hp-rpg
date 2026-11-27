import { describe, expect, it } from 'vitest';
import { I18n } from '../../src/i18n/i18n';

const en = { greet: 'Hello, {name}!', only_en: 'English only', count: '{n} galleons' };
const tr = { greet: 'Merhaba, {name}!' };

describe('I18n', () => {
  it('defaults to English', () => {
    const i = new I18n({ en, tr });
    expect(i.locale).toBe('en');
    expect(i.t('greet', { name: 'Elara' })).toBe('Hello, Elara!');
  });

  it('switches locale', () => {
    const i = new I18n({ en, tr });
    i.setLocale('tr');
    expect(i.t('greet', { name: 'Elara' })).toBe('Merhaba, Elara!');
  });

  it('falls back to English for keys missing in the active locale', () => {
    const i = new I18n({ en, tr }, 'tr');
    expect(i.t('only_en')).toBe('English only');
  });

  it('returns the key itself when no locale has it', () => {
    expect(new I18n({ en, tr }).t('nope' as never)).toBe('nope');
  });

  it('formats numbers and leaves unknown placeholders intact', () => {
    const i = new I18n({ en, tr });
    expect(i.t('count', { n: 5 })).toBe('5 galleons');
    expect(i.t('greet')).toBe('Hello, {name}!');
  });

  it('ignores an unsupported locale', () => {
    const i = new I18n({ en, tr });
    i.setLocale('de' as never);
    expect(i.locale).toBe('en');
  });

  it('notifies listeners on change', () => {
    const i = new I18n({ en, tr });
    const seen: string[] = [];
    i.onChange((l) => seen.push(l));
    i.setLocale('tr');
    expect(seen).toEqual(['tr']);
  });
});
