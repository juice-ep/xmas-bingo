import assert from 'node:assert';
import * as G from '../src/game.js';
for (let i = 0; i < 2000; i++) {
  const c = G.makeCard('perRow'), items = c.filter((x) => x !== G.FREE);
  assert(c.length === 16 && items.length === 12 && new Set(items).size === 12);
  for (let r = 0; r < 4; r++) assert(c.slice(r * 4, r * 4 + 4).filter((x) => x === G.FREE).length === 1);
  const row = [0, 1, 2, 3].filter((x) => c[x] !== G.FREE);
  assert(G.winningLines(c, row.slice(0, 2), 'perRow').every((l) => !row.every((x) => l.includes(x))));
  assert(G.winningLines(c, row, 'perRow').length >= 1);
  const d = G.makeCard('three'); assert(d.filter((x) => x !== G.FREE).length === 15);
}
console.log('rules OK');
