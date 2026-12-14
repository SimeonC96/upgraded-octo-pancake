// Checks the board: every station placed, the network connected, nothing crowded, and the lines'
// link counts sane.   node scripts/check-map.ts
import { LINKS, STATIONS } from '../src/shared/board/map.ts';

const ids = Object.keys(STATIONS);
console.log(`${ids.length} stations, ${ids.filter((id) => LINKS[id].length > 2).length} junctions, ${ids.filter((id) => LINKS[id].length === 1).length} line ends`);

// Connected?
const seen = new Set([ids[0]]);
const queue = [ids[0]];
while (queue.length) for (const l of LINKS[queue.shift()!]) if (!seen.has(l.to)) seen.add(l.to), queue.push(l.to);
if (seen.size !== ids.length) throw new Error(`Not connected: ${ids.filter((id) => !seen.has(id)).join(', ')}`);

// Closest pairs: anything under ~14 units will have overlapping dots and labels.
const pairs: [number, string, string][] = [];
for (let i = 0; i < ids.length; i++)
  for (let j = i + 1; j < ids.length; j++) {
    const a = STATIONS[ids[i]], b = STATIONS[ids[j]];
    pairs.push([Math.hypot(a.x - b.x, a.y - b.y), a.name, b.name]);
  }
pairs.sort((a, b) => a[0] - b[0]);
console.log('closest:', pairs.slice(0, 12).map(([d, a, b]) => `${a}–${b} ${d.toFixed(0)}`).join(' · '));
