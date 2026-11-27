import Phaser from 'phaser';
import { boon, localized } from '../content/boons';
import { RACES, RACE_ORDER } from '../content/races';
import { spellName, spellPool } from '../content/spells';
import { Rng } from '../core/rng';
import { abilityModifier, type House, type Look, type RaceId } from '../core/state';
import { advance, startNewRun } from '../game/session';
import { i18n, t } from '../i18n';
import { randomSeed } from '../platform/seed';
import { addCharacter } from '../ui/lpc/composer';
import { FROCK_COLORS, HAIR_COLORS, HAIR_STYLES, HAT_COLORS, HOUSE_COLORS, ROBE_COLORS } from '../ui/lpc/look';
import { paintingBackdrop } from '../ui/Backdrop';
import { Button } from '../ui/kit/Button';
import { drawPanel } from '../ui/kit/Panel';
import { fonts, hex, palette } from '../ui/theme';

type Part = 'body' | 'head' | 'skin' | 'hair' | 'hairColor' | 'outfit' | 'scarf' | 'glasses' | 'hat' | 'beard';
const PARTS: Part[] = ['body', 'head', 'skin', 'hair', 'hairColor', 'outfit', 'scarf', 'glasses', 'hat', 'beard'];
const SCARVES = [null, ...Object.values(HOUSE_COLORS)] as const;
const GLASSES = [null, 'round', 'halfmoon'] as const;
const HATS = [null, ...HAT_COLORS] as const;
const BEARDS = [null, 'mustache', 'beard', 'winter'] as const;
const HOUSES: House[] = ['gryffindor', 'slytherin', 'ravenclaw', 'hufflepuff'];
/** Races who could have been sorted at Hogwarts. */
const SORTED_RACES: RaceId[] = ['human_wizard', 'half_giant', 'veela'];

/** Pick a race, build a face part by part (DiceBear "adventurer"), name the character, start a run. */
export class CreatorScene extends Phaser.Scene {
  private race: RaceId = 'human_wizard';
  private look!: Look;
  private house: House | null = null;
  private houseButtons: Button[] = [];
  private houseLabel!: Phaser.GameObjects.Text;
  private raceCards = new Map<RaceId, Phaser.GameObjects.Graphics>();
  private details!: Phaser.GameObjects.Text;
  private detailTitle!: Phaser.GameObjects.Text;
  private portrait?: Phaser.GameObjects.Sprite;
  private partValues = new Map<Part, Phaser.GameObjects.Text>();
  private nameInput!: HTMLInputElement;
  private begin!: Button;

  constructor() {
    super('Creator');
  }

  create(): void {
    paintingBackdrop(this, 'rest', 0.62);
    this.raceCards.clear();
    this.partValues.clear();
    this.house = null;
    this.look = this.randomLook();

    this.add.text(40, 26, t('creator.title'), { fontFamily: fonts.display, fontSize: '36px', color: palette.bone });

    // Race cards.
    RACE_ORDER.forEach((id, i) => {
      const x = 40 + (i % 2) * 250;
      const y = 90 + Math.floor(i / 2) * 78;
      const g = this.add.graphics();
      g.setData('pos', { x, y });
      this.raceCards.set(id, g);
      this.add.text(x + 16, y + 12, t(`race.${id}.name`), { fontFamily: fonts.display, fontSize: '16px', color: palette.bone, wordWrap: { width: 210 } });
      this.add.zone(x, y, 236, 66).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', () => this.pickRace(id));
    });

    // Race details.
    const dg = this.add.graphics();
    drawPanel(dg, 40, 330, 486, 360, { alpha: 0.9 });
    this.detailTitle = this.add.text(64, 350, '', { fontFamily: fonts.display, fontSize: '22px', color: palette.gold, wordWrap: { width: 440 } });
    this.details = this.add.text(64, 390, '', { fontFamily: fonts.body, fontSize: '18px', color: palette.bone, lineSpacing: 5, wordWrap: { width: 440 } });
    this.houseLabel = this.add.text(64, 608, t('creator.house'), { fontFamily: fonts.display, fontSize: '16px', color: palette.muted });
    this.houseButtons = HOUSES.map((h, i) =>
      new Button(this, 64 + 58 + i * 116, 652, t(`house.${h}`), () => this.pickHouse(h), { width: 108, height: 34, fontSize: 13, variant: 'ghost' }),
    );

    // Portrait.
    const pg = this.add.graphics();
    drawPanel(pg, 560, 90, 300, 330, { alpha: 0.9 });
    this.add.circle(710, 245, 130, hex(palette.slate), 0.6);
    new Button(this, 710, 455, t('creator.randomize'), () => {
      this.look = this.randomLook();
      this.refreshAvatar();
    }, { width: 260, fontSize: 18 });

    // Part pickers.
    const lg = this.add.graphics();
    drawPanel(lg, 890, 90, 350, 440, { alpha: 0.9 });
    this.add.text(912, 104, t('creator.look'), { fontFamily: fonts.display, fontSize: '20px', color: palette.gold });
    PARTS.forEach((part, i) => {
      const y = 146 + i * 37;
      this.add.text(912, y, t(`part.${part}`), { fontFamily: fonts.body, fontSize: '18px', color: palette.parchment }).setOrigin(0, 0.5);
      new Button(this, 1068, y, '‹', () => this.step(part, -1), { width: 36, height: 32, fontSize: 20 });
      this.partValues.set(part, this.add.text(1130, y, '', { fontFamily: fonts.body, fontSize: '16px', color: palette.bone }).setOrigin(0.5));
      new Button(this, 1192, y, '›', () => this.step(part, 1), { width: 36, height: 32, fontSize: 20 });
    });

    // Name and start.
    this.add.text(560, 520, t('race.nameLabel'), { fontFamily: fonts.display, fontSize: '18px', color: palette.muted });
    this.nameInput = this.createNameInput(560, 548, 300);
    this.begin = new Button(this, 1065, 600, t('creator.begin'), () => this.start(), { width: 350 });
    this.begin.setEnabled(false);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.nameInput.remove());

    this.pickRace(this.race);
  }

  private options(part: Part): readonly (string | null)[] {
    const race = RACES[this.race];
    const sex = this.look.body === 'female' ? 'female' : 'male';
    switch (part) {
      case 'body':
        return race.look.bodies;
      case 'head':
        return race.look.heads[sex];
      case 'skin':
        return race.look.skins;
      case 'hair':
        return [null, ...HAIR_STYLES];
      case 'hairColor':
        return HAIR_COLORS;
      case 'outfit':
        return sex === 'female' ? ROBE_COLORS : FROCK_COLORS;
      case 'scarf':
        return SCARVES;
      case 'glasses':
        return GLASSES;
      case 'hat':
        return HATS;
      case 'beard':
        return BEARDS;
    }
  }

  private value(part: Part): string | null {
    const l = this.look;
    switch (part) {
      case 'body':
        return l.body;
      case 'head':
        return l.head;
      case 'skin':
        return l.skin;
      case 'hair':
        return l.hair?.style ?? null;
      case 'hairColor':
        return l.hair?.color ?? HAIR_COLORS[1];
      case 'outfit':
        return l.outfit?.color ?? null;
      case 'scarf':
        return l.scarf ?? null;
      case 'glasses':
        return l.glasses?.kind ?? null;
      case 'hat':
        return l.hat?.color ?? null;
      case 'beard':
        return l.beard?.style ?? null;
    }
  }

  private set(part: Part, v: string | null): void {
    const l: Look = structuredClone(this.look);
    const hairColor = l.hair?.color ?? HAIR_COLORS[1];
    switch (part) {
      case 'body': {
        l.body = v as 'male' | 'female';
        const heads = RACES[this.race].look.heads[l.body];
        if (!heads.includes(l.head)) l.head = heads[0]!;
        const colors: readonly string[] = l.body === 'female' ? ROBE_COLORS : FROCK_COLORS;
        l.outfit = { kind: l.body === 'female' ? 'robe' : 'frock', color: colors.includes(l.outfit?.color ?? '') ? l.outfit!.color : colors[0]! };
        break;
      }
      case 'head':
        l.head = v as Look['head'];
        break;
      case 'skin':
        l.skin = v!;
        break;
      case 'hair':
        l.hair = v ? { style: v, color: hairColor } : undefined;
        break;
      case 'hairColor':
        if (l.hair) l.hair.color = v!;
        if (l.beard) l.beard.color = v!;
        break;
      case 'outfit':
        l.outfit = { kind: l.body === 'female' ? 'robe' : 'frock', color: v! };
        break;
      case 'scarf':
        l.scarf = v ?? undefined;
        break;
      case 'glasses':
        l.glasses = v ? { kind: v as 'round' | 'halfmoon', color: v === 'halfmoon' ? 'brass' : 'black' } : undefined;
        break;
      case 'hat':
        l.hat = v ? { kind: 'wizard', color: v } : undefined;
        break;
      case 'beard':
        l.beard = v ? { style: v as 'beard' | 'winter' | 'mustache', color: hairColor } : undefined;
        break;
    }
    this.look = l;
  }

  private step(part: Part, dir: number): void {
    const list = this.options(part);
    const i = Math.max(0, list.indexOf(this.value(part)));
    this.set(part, list[(i + dir + list.length) % list.length] ?? null);
    this.refreshAvatar();
  }

  private randomLook(): Look {
    const rng = new Rng(randomSeed());
    const race = RACES[this.race];
    const pick = <T,>(xs: readonly T[]) => xs[rng.int(0, xs.length - 1)]!;
    const body = pick(race.look.bodies);
    const hairColor = pick(HAIR_COLORS);
    return {
      body,
      skin: pick(race.look.skins),
      head: pick(race.look.heads[body]),
      hair: { style: pick(HAIR_STYLES), color: hairColor },
      outfit: { kind: body === 'female' ? 'robe' : 'frock', color: pick(body === 'female' ? ROBE_COLORS : FROCK_COLORS) },
      scarf: rng.int(1, 2) === 1 ? pick(Object.values(HOUSE_COLORS)) : undefined,
      glasses: rng.int(1, 5) === 1 ? { kind: 'round', color: 'black' } : undefined,
      beard: body === 'male' && rng.int(1, 4) === 1 ? { style: pick(['mustache', 'beard'] as const), color: hairColor } : undefined,
      legs: 'charcoal',
      feet: 'black',
    };
  }

  private pickHouse(h: House | null): void {
    this.house = h;
    if (h) this.look = { ...this.look, scarf: HOUSE_COLORS[h] };
    this.houseButtons.forEach((b, i) => b.label.setColor(HOUSES[i] === h ? palette.goldBright : palette.bone));
    this.refreshAvatar();
    this.refreshHouseNote();
  }

  private refreshHouseNote(): void {
    const sorted = SORTED_RACES.includes(this.race);
    this.houseLabel.setVisible(sorted);
    for (const b of this.houseButtons) b.setVisible(sorted);
    if (!sorted) return;
    const trait = this.house ? boon(`house_${this.house}`) : null;
    this.houseLabel.setText(trait ? `${t('creator.house')} · ${localized(trait.desc, i18n.locale)}` : t('creator.house'));
  }

  private pickRace(id: RaceId): void {
    this.race = id;
    // Keep the look valid for the new race (body type, head and skin options differ).
    const race0 = RACES[id];
    if (!race0.look.bodies.includes(this.look.body as 'male' | 'female')) this.set('body', race0.look.bodies[0]!);
    const sex = this.look.body === 'female' ? 'female' : 'male';
    if (!race0.look.heads[sex].includes(this.look.head)) this.look = { ...this.look, head: race0.look.heads[sex][0]! };
    if (!race0.look.skins.includes(this.look.skin)) this.look = { ...this.look, skin: race0.look.skins[0]! };
    for (const [rid, g] of this.raceCards) {
      const { x, y } = g.getData('pos') as { x: number; y: number };
      g.clear();
      drawPanel(g, x, y, 236, 66, { alpha: 0.9, border: rid === id ? palette.goldBright : palette.slateLight });
    }
    const race = RACES[id];
    const trait = boon(race.innateBoon);
    const hp = race.baseHp + abilityModifier(race.abilities.con) * 2 + (trait.mods.maxHp ?? 0);
    const own = spellPool(id).filter((s) => !s.pools.includes('common') && !race.startingSpells.includes(s.id));
    this.detailTitle.setText(t(`race.${id}.name`));
    this.details.setText(
      [
        t(`race.${id}.fate`),
        '',
        t('creator.trait', { name: localized(trait.name, i18n.locale), desc: localized(trait.desc, i18n.locale) }),
        t('creator.startSpell', { spell: race.startingSpells.map((s) => spellName(s, i18n.locale)).join(', ') }),
        t('creator.pool', { spells: own.map((s) => spellName(s.id, i18n.locale)).join(', ') }),
        t('creator.stats', { hp, gold: race.galleons }),
      ].join('\n'),
    );
    if (!SORTED_RACES.includes(id)) this.house = null;
    this.refreshAvatar();
    this.refreshHouseNote?.();
  }

  private refreshAvatar(): void {
    for (const part of PARTS) {
      const list = this.options(part);
      const value = this.value(part);
      this.partValues.get(part)?.setText(value === null ? '—' : `${list.indexOf(value) + 1}/${list.length}`);
    }
    this.portrait?.destroy();
    const scale = 3.6 * RACES[this.race].size;
    this.portrait = addCharacter(this, 710, 250, this.look, 'down', scale).setOrigin(0.5, 0.62);
  }

  private createNameInput(x: number, y: number, w: number): HTMLInputElement {
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 24;
    input.placeholder = t('race.namePlaceholder');
    input.setAttribute('aria-label', t('race.nameLabel'));
    Object.assign(input.style, {
      position: 'absolute',
      color: palette.bone,
      background: palette.ink,
      border: `1px solid ${palette.gold}`,
      borderRadius: '4px',
      padding: '6px 10px',
      boxSizing: 'border-box',
      fontFamily: fonts.body,
      zIndex: '5',
    });
    const place = () => {
      const canvas = this.game.canvas.getBoundingClientRect();
      const host = (this.game.canvas.parentElement ?? document.body).getBoundingClientRect();
      const s = canvas.width / this.scale.width;
      Object.assign(input.style, {
        left: `${canvas.left - host.left + x * s}px`,
        top: `${canvas.top - host.top + y * s}px`,
        width: `${w * s}px`,
        fontSize: `${20 * s}px`,
      });
    };
    this.game.canvas.parentElement?.appendChild(input);
    place();
    this.scale.on(Phaser.Scale.Events.RESIZE, place);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, place));
    input.addEventListener('input', () => this.begin.setEnabled(input.value.trim().length > 0));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.start();
    });
    return input;
  }

  private start(): void {
    const name = this.nameInput.value.trim();
    if (!name) return;
    advance(this, startNewRun(name, this.race, this.look, SORTED_RACES.includes(this.race) ? (this.house ?? undefined) : undefined));
  }
}
