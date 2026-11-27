// Snapshot of the PotterDB spell list (https://potterdb.com, MIT; data from the Harry Potter Wiki).
// Run: node scripts/fetch-potterdb-spells.mjs  -> content/data/potterdb-spells.json
import { writeFileSync } from 'node:fs';

const out = [];
for (let page = 1; ; page++) {
  const res = await fetch(`https://api.potterdb.com/v1/spells?page[size]=100&page[number]=${page}`);
  if (!res.ok) throw new Error(`PotterDB ${res.status}`);
  const body = await res.json();
  for (const { attributes: a } of body.data) {
    out.push({
      slug: a.slug,
      name: a.name,
      incantation: a.incantation,
      category: a.category,
      effect: a.effect,
      light: a.light,
      wiki: a.wiki,
    });
  }
  if (!body.meta.pagination.next) break;
}
writeFileSync('content/data/potterdb-spells.json', `${JSON.stringify(out, null, 1)}\n`);
console.log(`saved ${out.length} spells`);
