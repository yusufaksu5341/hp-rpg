import { describe, expect, it } from 'vitest';
import { DEFAULT_LOOK, type GameState } from '../../src/core/state';
import { recruit } from '../../src/run/party';
import { PROPHET, prophetFor } from '../../src/run/prophet';
import { startRun } from '../../src/run/run';

const at = (row: number, patch: Partial<GameState> = {}): GameState => ({
  ...startRun({ name: 'T', race: 'human_wizard', look: DEFAULT_LOOK, seed: 1, now: 0 }),
  position: { row, col: 0 },
  ...patch,
});

describe('Daily Prophet', () => {
  it('has English and Turkish for every story', () => {
    for (const p of PROPHET) {
      expect(p.headline.tr, p.id).toBeTruthy();
      expect(p.body.tr, p.id).toBeTruthy();
    }
  });

  it('only arrives on certain rows, once per row', () => {
    expect(prophetFor(at(2))).toBeNull();
    const news = prophetFor(at(1))!;
    expect(news.flag).toBe('prophet@1:1');
    expect(prophetFor(at(1, { flags: { 'prophet@1:1': news.id } }))).toBeNull();
  });

  it('prefers stories about what you did', () => {
    const withSirius = recruit(at(1), 'sirius');
    expect(prophetFor(withSirius)!.id).toBe('sirius_seen');
    expect(prophetFor(at(1, { flags: { order_member: true } }))!.id).toBe('order_denied');
  });

  it('never repeats a story in the same run', () => {
    const first = prophetFor(at(4))!;
    const later = prophetFor(at(7, { flags: { 'prophet@4': first.id } }))!;
    expect(later.id).not.toBe(first.id);
  });

  it('picks general news that fits the stage of the road', () => {
    const late = prophetFor(at(10))!;
    expect(PROPHET.find((p) => p.id === late.id)!.maxRow ?? 99).toBeGreaterThanOrEqual(10);
    expect(late.minRow).toBeLessThanOrEqual(10);
  });

  it('different runs read different papers', () => {
    const ids = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) ids.add(prophetFor(at(1, { seed }))!.id);
    expect(ids.size).toBeGreaterThanOrEqual(4);
  });
});
