#!/usr/bin/env node
// Turns the coastlines of Natural Earth (public domain) into the dots on the globe and writes Js/land-dots.js.
//   npm pack world-atlas@2.0.2, unpack it, then: node scripts/land-dots.mjs path/to/land-50m.json
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const STEP = 1.8, NORTH = 83.7, SOUTH = -56;
const topo = JSON.parse(readFileSync(process.argv[2], 'utf8')), { scale: [sx, sy], translate: [tx, ty] } = topo.transform;
const arcs = topo.arcs.map(arc => { let x = 0, y = 0; return arc.map(([dx, dy]) => [(x += dx) * sx + tx, (y += dy) * sy + ty]); });
const ring = ids => ids.flatMap((id, n) => (id < 0 ? arcs[~id].slice().reverse() : arcs[id]).slice(n ? 1 : 0));
const rings = topo.objects.land.geometries.flatMap(g => g.type === 'Polygon' ? g.arcs : g.arcs.flat()).map(ring);
const boxes = rings.map(r => { const x = r.map(p => p[0]), y = r.map(p => p[1]); return [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)]; });
const onLand = (lng, lat) => {
  let inside = false;
  rings.forEach((r, n) => {
    const [west, east, south, north] = boxes[n];
    if (lng < west || lng > east || lat < south || lat > north) return;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > lat !== r[j][1] > lat && lng < (r[j][0] - r[i][0]) * (lat - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) inside = !inside;
  });
  return inside;
};
const bits = [];
for (let lat = NORTH; lat > SOUTH; lat -= STEP) {
  const n = Math.round(360 / STEP * Math.cos(lat * Math.PI / 180));
  for (let i = 0; i < n; i++) bits.push(onLand((i + .5) * 360 / n - 180, lat));
}
const bytes = Buffer.alloc(Math.ceil(bits.length / 8));
bits.forEach((b, i) => { if (b) bytes[i >> 3] |= 1 << (i & 7); });
writeFileSync(fileURLToPath(new URL('../Js/land-dots.js', import.meta.url)), `// The land of the earth as dots, ${bits.filter(Boolean).length} of them. Made by scripts/land-dots.mjs from Natural Earth.
const STEP = ${STEP}, NORTH = ${NORTH}, SOUTH = ${SOUTH}, LAND = '${bytes.toString('base64')}';

// Calls back with the latitude and longitude of every dot.
export function eachLandDot(tell) {
  const bytes = Uint8Array.from(atob(LAND), c => c.charCodeAt(0));
  let at = 0;
  for (let lat = NORTH; lat > SOUTH; lat -= STEP) {
    const n = Math.round(360 / STEP * Math.cos(lat * Math.PI / 180));
    for (let i = 0; i < n; i++, at++) if (bytes[at >> 3] >> (at & 7) & 1) tell(lat, (i + .5) * 360 / n - 180);
  }
}
`);
console.log(`${bits.filter(Boolean).length} dots, ${bytes.length} bytes`);
