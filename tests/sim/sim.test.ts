import { describe, expect, it } from 'vitest';
import { simulateMany, spellStats } from './simulate';

describe('whole-run simulation', () => {
  const reports = simulateMany(Number(process.env.SIM_RUNS ?? 25));

  it('never crashes, gets stuck or loops forever', () => {
    const broken = reports.filter((r) => r.error || r.stuck);
    expect(broken.slice(0, 5)).toEqual([]);
  });

  it('prints a balance summary', () => {
    const byRace = new Map<string, typeof reports>();
    for (const r of reports) byRace.set(r.race, [...(byRace.get(r.race) ?? []), r]);
    const rows = [...byRace].map(([race, rs]) => ({
      race,
      winRate: `${Math.round((rs.filter((r) => r.status === 'won').length / rs.length) * 100)}%`,
      avgFloor: (rs.reduce((s, r) => s + r.floor, 0) / rs.length).toFixed(1),
      avgSpells: (rs.reduce((s, r) => s + r.spells, 0) / rs.length).toFixed(1),
      avgParty: (rs.reduce((s, r) => s + r.party, 0) / rs.length).toFixed(1),
      avgLevel: (rs.reduce((s, r) => s + (r.level ?? 1), 0) / rs.length).toFixed(1),
      reachedAct2: `${Math.round((rs.filter((r) => (r.act ?? 1) >= 2).length / rs.length) * 100)}%`,
      longestBattle: Math.max(...rs.map((r) => r.longestBattle)),
    }));
    console.table(rows);
    expect(rows.length).toBe(6);
  });

  it('prints what each spell the party cast was worth', () => {
    const rows = [...spellStats]
      .map(([id, r]) => ({ id, casts: r.casts, perCast: Number((r.value / r.casts).toFixed(1)) }))
      .sort((a, b) => b.perCast - a.perCast);
    console.table(rows);
    expect(rows.length).toBeGreaterThan(0);
  });
});
