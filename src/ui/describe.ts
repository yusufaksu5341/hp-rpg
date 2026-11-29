import { boon, localized } from '../content/boons';
import { spell, spellCost, spellDesc, spellName } from '../content/spells';
import { averageOf, maximumOf } from '../combat/battle';
import { i18n, t } from '../i18n';

/** Rules summary of a spell for cards and tooltips: what makes it special, then the numbers. */
export function describeSpell(id: string): { title: string; lines: string[] } {
  const s = spell(id);
  const locale = i18n.locale;
  const lines: string[] = [spellDesc(id, locale)];
  if (s.gamble) lines.push(s.kind === 'save' ? t('spell.gambleSave', { ability: t(`ability.${s.save!}`) }) : t('spell.gambleAttack'));
  if (s.kind === 'heal') lines.push(t('spell.heal', { amount: averageOf(s.amount!) }));
  if (s.kind === 'ward') lines.push(t('spell.ward', { amount: s.amount! }));
  if (s.damage) {
    const dice = s.gamble ? maximumOf(s.damage) : averageOf(s.damage);
    // The Patronus only hurts Dementors, Riddikulus only creatures of fear.
    lines.push(s.damageWhen ? t('spell.damageOnly', { dice, who: t(s.damageWhen === 'fearsome' ? 'spell.when.fearsome' : 'spell.when.weak') }) : t('spell.damage', { dice }));
  }
  const meta = t('spell.meta', { range: s.range, cd: s.cooldown });
  lines.push(spellCost(s) === 'bonus' ? `${t('battle.bonusCost')} · ${meta}` : meta);
  return { title: `${spellName(id, locale)} · ${s.incantation}`, lines };
}

export function describeBoon(id: string): { title: string; lines: string[] } {
  const b = boon(id);
  return { title: localized(b.name, i18n.locale), lines: [localized(b.desc, i18n.locale)] };
}
