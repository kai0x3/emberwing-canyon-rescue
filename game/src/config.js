// Emberwing — Canyon Rescue Patrol: shared constants, palette and helpers.
export const W = 1280, H = 800;
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const wrapAngle = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
export const deg = r => ((r * 180 / Math.PI) % 360 + 360) % 360;
export const dist2d = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
// Deterministic hash noise so the valley is the same on every machine.
export function hash2(x, z) {
  let n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
export function valueNoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return lerp(lerp(hash2(xi, zi), hash2(xi + 1, zi), u), lerp(hash2(xi, zi + 1), hash2(xi + 1, zi + 1), u), v);
}
export function fbm(x, z, oct = 4) {
  let s = 0, amp = 0.55, f = 1;
  for (let i = 0; i < oct; i++) { s += amp * valueNoise(x * f, z * f); f *= 2.03; amp *= 0.5; }
  return s;
}
export const PAL = {
  ink: '#17202e', glass: 'rgba(13,24,38,.78)', glassEdge: 'rgba(160,220,255,.55)',
  amber: '#ffb347', ember: '#ff7a33', cream: '#fff3d6', mint: '#7df0c2', sky: '#9fd8ff',
  red: '#ff5a5a', gold: '#ffd94d'
};
export const KEYS_HELP = [
  ['Mouse / ↑ ↓', 'pitch the nose'], ['Mouse / ← → or A D', 'bank & turn'],
  ['W / S', 'throttle up / down'], ['Shift', 'boost (burns fuel)'],
  ['F', 'flaps'], ['G', 'landing gear'], ['Space / Click', 'drop rescue crate'],
  ['C', 'chase / cockpit camera'], ['P', 'pause'], ['M', 'mute'], ['R', 'restart sortie']
];
