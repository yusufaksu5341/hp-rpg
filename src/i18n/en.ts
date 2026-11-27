/** English UI strings: the source of truth. Every key must exist here. */
export const en = {
  'game.title': 'Wand and Fate',
  'game.subtitle': 'M0 — foundation',
  'menu.language': 'Language: {lang}',
  'lang.en': 'English',
  'lang.tr': 'Türkçe',
  'check.label': '{skill} check: d20 + {mod} vs DC {dc}  ({chance}% chance)',
  'check.roll': 'Roll d20',
  'check.result': 'Rolled {natural} → total {total}',
  'outcome.critical_success': 'Critical success!',
  'outcome.success': 'Success',
  'outcome.failure': 'Failure',
  'outcome.critical_failure': 'Critical failure!',
  'skill.charms': 'Charms',
  'ui.continue': 'Click to continue',
  'dice.maths': 'Rolled {natural} {sign} {mod} = {total}   vs   DC {dc}',
  'dice.checkTitle': '{skill} check',
  'choice.badge': '{skill} · DC {dc} · {chance}% chance',
} as const;

export type StringKey = keyof typeof en;
