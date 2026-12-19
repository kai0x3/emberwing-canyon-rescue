// The Ember Valley: a hand-shaped heightfield — sea, beach, patchwork fields,
// a winding river, red canyon, snow peaks, a town and the home runway.
import { clamp, lerp, smooth, fbm, hash2 } from './config.js';

export const RUNWAY = { x: 420, z: -260, heading: 0, length: 620, width: 46, elev: 42 }; // strip runs south-north; land heading 000 or 180
export const TOWN = { x: 640, z: -90 };
export const LIGHTHOUSE = { x: -760, z: 520 };
export const BOAT = { x: -980, z: 1180 };
export const CAMP = { x: 1150, z: 980 };

const shoreX = z => -620 + Math.sin(z * 0.0016) * 260 + Math.sin(z * 0.00042 + 2) * 180;
const riverX = z => 180 + Math.sin(z * 0.0011 + 1.2) * 420;

export function terrainHeight(x, z) {
  // Rolling farmland base.
  let h = 34 + fbm(x * 0.0009 + 7, z * 0.0009 - 3, 4) * 150;
  // Red canyon walls in the north.
  const canyon = smooth(500, 1500, z) * smooth(1900, 900, Math.abs(x - 250));
  const canyonFloor = 55 + Math.abs(Math.sin(x * 0.004 + z * 0.001)) * 26;
  const wall = 260 + fbm(x * 0.002, z * 0.002, 3) * 190;
  h = lerp(h, Math.max(canyonFloor, wall * smooth(180, 620, Math.abs(x - (250 + Math.sin(z * 0.0018) * 260)))), canyon);
  // Snow peaks north-east.
  const peaks = smooth(700, 2100, x) * smooth(300, 1600, z);
  h = lerp(h, 330 + fbm(x * 0.0016 + 20, z * 0.0016, 4) * 420, peaks * 0.9);
  // River carve.
  const rd = Math.abs(x - riverX(z));
  h = lerp(16, h, smooth(26, 150, rd));
  // Coast: fall away to the sea in the west.
  const coast = smooth(-140, 320, x - shoreX(z));
  h = lerp(-26, h, coast);
  // Flatten the airfield plateau and the town shelf.
  const flat = smooth(560, 240, Math.hypot(x - RUNWAY.x, z - RUNWAY.z));
  h = lerp(h, RUNWAY.elev, flat);
  const townFlat = smooth(430, 190, Math.hypot(x - TOWN.x, z - TOWN.z));
  h = lerp(h, 58, townFlat * 0.85);
  const campFlat = smooth(320, 130, Math.hypot(x - CAMP.x, z - CAMP.z));
  h = lerp(h, 96, campFlat * 0.8);
  return h;
}

const FIELD_TINTS = ['#7fae4c', '#a8bf4e', '#d9b95c', '#5f9e57', '#c98f45', '#8fbf6a', '#b5a24f'];
export function terrainColor(x, z, h, slope, dist) {
  let c;
  if (h < 2) c = '#1d6f8e';                                   // sea
  else if (h < 12) c = '#2e93a8';                             // shallows
  else if (h < 22) c = '#ecd29a';                             // beach
  else if (Math.abs(x - riverX(z)) < 34 && h < 60) c = '#3d9db8'; // river
  else if (h > 560) c = '#f4f7fb';                            // snow
  else if (h > 430) c = '#8d8fa3';                            // bare rock
  else if (z > 620 && h > 120) c = slope > 0.55 ? '#a8502f' : '#c46a3a'; // canyon reds
  else if (h > 240) c = '#6d8a52';                            // high pasture
  else {
    // Patchwork fields east of the river, meadow elsewhere.
    const cell = hash2(Math.floor(x / 190), Math.floor(z / 190));
    c = x > -80 && h < 190 ? FIELD_TINTS[Math.floor(cell * FIELD_TINTS.length)] : (cell > 0.5 ? '#79a854' : '#679c4e');
    if (hash2(Math.floor(x / 47), Math.floor(z / 47)) > 0.93) c = '#4e7d3c'; // tree clumps
  }
  if (slope > 0.85 && h >= 22 && h <= 560) c = '#7a6a58';
  // Dawn haze with distance.
  const fog = clamp(dist / 5200, 0, 0.72);
  return mixHex(c, '#cfe4f2', fog);
}
const cache = new Map();
function rgb(hex) {
  let v = cache.get(hex);
  if (!v) { v = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]; cache.set(hex, v); }
  return v;
}
export function mixHex(a, b, t) {
  const A = rgb(a), B = rgb(b);
  return `rgb(${Math.round(lerp(A[0], B[0], t))},${Math.round(lerp(A[1], B[1], t))},${Math.round(lerp(A[2], B[2], t))})`;
}
// Fixed scenery placed once: houses, trees, turbines, rocks, buoys.
export function buildScenery() {
  const items = [];
  for (let i = 0; i < 46; i++) {
    const a = hash2(i, 3) * Math.PI * 2, r = 60 + hash2(i, 4) * 300;
    const x = TOWN.x + Math.cos(a) * r, z = TOWN.z + Math.sin(a) * r * 0.8;
    items.push({ kind: 'house', x, z, y: terrainHeight(x, z), s: 16 + hash2(i, 5) * 15, hue: i % 5, rot: hash2(i, 6) * 3 });
  }
  for (let i = 0; i < 260; i++) {
    const x = -500 + hash2(i, 11) * 2600, z = -1400 + hash2(i, 12) * 3400;
    const h = terrainHeight(x, z);
    if (h < 24 || h > 330) continue;
    if (Math.hypot(x - RUNWAY.x, z - RUNWAY.z) < 380) continue;
    items.push({ kind: 'tree', x, z, y: h, s: 13 + hash2(i, 13) * 16 });
  }
  for (let i = 0; i < 7; i++) {
    const x = 900 + i * 170, z = -760 + Math.sin(i * 1.7) * 120;
    items.push({ kind: 'turbine', x, z, y: terrainHeight(x, z), s: 92, phase: i * 1.3 });
  }
  for (let i = 0; i < 26; i++) {
    const x = -1150 + hash2(i, 21) * 500, z = -900 + hash2(i, 22) * 2600;
    items.push({ kind: 'buoy', x, z, y: 0, s: 9 });
  }
  items.push({ kind: 'lighthouse', x: LIGHTHOUSE.x, z: LIGHTHOUSE.z, y: Math.max(10, terrainHeight(LIGHTHOUSE.x, LIGHTHOUSE.z)), s: 120 });
  items.push({ kind: 'boat', x: BOAT.x, z: BOAT.z, y: 0, s: 74 });
  for (let i = 0; i < 9; i++) {
    const x = CAMP.x + (hash2(i, 31) - 0.5) * 190, z = CAMP.z + (hash2(i, 32) - 0.5) * 190;
    items.push({ kind: 'tent', x, z, y: terrainHeight(x, z), s: 20, hue: i % 3 });
  }
  return items;
}
