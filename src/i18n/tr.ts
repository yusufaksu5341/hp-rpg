import type { StringKey } from './en';

/** Turkish UI strings. Missing keys fall back to English. */
export const tr: Partial<Record<StringKey, string>> = {
  'game.title': 'Asa ve Kader',
  'game.subtitle': 'M0 — temel iskelet',
  'menu.language': 'Dil: {lang}',
  'check.label': '{skill} kontrolü: d20 + {mod} vs DC {dc}  (şans %{chance})',
  'check.roll': 'd20 at',
  'check.result': 'Zar {natural} → toplam {total}',
  'outcome.critical_success': 'Kritik başarı!',
  'outcome.success': 'Başarı',
  'outcome.failure': 'Başarısız',
  'outcome.critical_failure': 'Kritik başarısızlık!',
  'skill.charms': 'Tılsımlar',
  'ui.continue': 'Devam etmek için tıkla',
  'dice.maths': 'Zar {natural} {sign} {mod} = {total}   vs   DC {dc}',
  'dice.checkTitle': '{skill} kontrolü',
  'choice.badge': '{skill} · DC {dc} · şans %{chance}',
};
