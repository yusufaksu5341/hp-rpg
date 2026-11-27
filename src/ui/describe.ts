import { boon, localized } from '../content/boons';
import { spell, spellName } from '../content/spells';
import { i18n, t } from '../i18n';

/** Two-line rules summary of a spell for cards and tooltips. */
export function describeSpell(id: string): { title: string; lines: string[] } {
  const s = spell(id);
  const locale = i18n.locale;
  const lines: string[] = [];
  if (s.kind === 'attack') lines.push(t('spell.attack'));
  if (s.kind === 'save') lines.push(t('spell.save', { ability: t(`ability.${s.save!}`) }));
  if (s.kind === 'heal') lines.push(t('spell.heal', { amount: s.amount! }));
  if (s.kind === 'ward') lines.push(t('spell.ward', { amount: s.amount! }));
  if (s.damage) lines.push(t('spell.damage', { dice: s.damage }));
  if (s.status) lines.push(`${t(`status.${s.status.id === 'shielded' ? 'shield' : s.status.id}`)}${s.status.id === 'pushed' ? '' : ` (${s.status.turns})`}`);
  lines.push(t('spell.meta', { range: s.range, cd: s.cooldown }));
  return { title: `${spellName(id, locale)} · ${s.incantation}`, lines };
}

export function describeBoon(id: string): { title: string; lines: string[] } {
  const b = boon(id);
  return { title: localized(b.name, i18n.locale), lines: [localized(b.desc, i18n.locale)] };
}
