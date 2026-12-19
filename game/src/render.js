// Voxel-space terrain renderer with a projected-object layer on top.
// Camera sits behind (chase) or inside (cockpit) the Emberwing.
import { W, H, clamp, lerp, hash2 } from './config.js';
import { terrainHeight, terrainColor, RUNWAY } from './terrain.js';

export function makeCamera(plane, mode, t) {
  const back = mode === 'cockpit' ? 0 : 118;
  const up = mode === 'cockpit' ? 7 : 34;
  const fx = Math.sin(plane.heading), fz = Math.cos(plane.heading);
  return {
    x: plane.x - fx * back, z: plane.z - fz * back, alt: plane.alt + up,
    heading: plane.heading, pitch: plane.pitch * 0.55 - 0.045, roll: plane.bank * 0.38,
    f: 760, horizon: H * 0.52, t
  };
}
// World -> screen. Returns null behind the camera.
export function project(cam, x, alt, z) {
  let dx = x - cam.x, dz = z - cam.z, dy = alt - cam.alt;
  const sh = Math.sin(cam.heading), ch = Math.cos(cam.heading);
  let rx = dx * ch - dz * sh, rz = dx * sh + dz * ch;      // right, forward
  if (rz < 8) return null;
  const sp = Math.sin(-cam.pitch), cp = Math.cos(-cam.pitch);
  const ry = dy * cp - rz * sp, fz = dy * sp + rz * cp;
  if (fz < 8) return null;
  let sx = W / 2 + (rx / fz) * cam.f, sy = cam.horizon - (ry / fz) * cam.f;
  const sr = Math.sin(cam.roll), cr = Math.cos(cam.roll);
  const ox = sx - W / 2, oy = sy - cam.horizon;
  sx = W / 2 + ox * cr - oy * sr; sy = cam.horizon + ox * sr + oy * cr;
  return { x: sx, y: sy, scale: cam.f / fz, dist: fz };
}
export function drawSky(ctx, cam, plane) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2d5f9e'); g.addColorStop(0.34, '#6fb3dd');
  g.addColorStop(0.52, '#cfe8f4'); g.addColorStop(0.58, '#f7d9a8'); g.addColorStop(1, '#e8b98a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Sun low in the east with a warm halo.
  const sun = project(cam, cam.x + Math.sin(1.15) * 9000, cam.alt + 1150, cam.z + Math.cos(1.15) * 9000);
  if (sun) {
    const halo = ctx.createRadialGradient(sun.x, sun.y, 8, sun.x, sun.y, 340);
    halo.addColorStop(0, 'rgba(255,244,200,.95)'); halo.addColorStop(0.25, 'rgba(255,205,120,.45)'); halo.addColorStop(1, 'rgba(255,205,120,0)');
    ctx.fillStyle = halo; ctx.fillRect(sun.x - 340, sun.y - 340, 680, 680);
    ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(sun.x, sun.y, 34, 0, 7); ctx.fill();
  }
  // Drifting cloud puffs, parallax by heading.
  ctx.save();
  for (let i = 0; i < 26; i++) {
    const a = hash2(i, 41) * Math.PI * 2 + cam.t * 0.0022;
    const p = project(cam, cam.x + Math.sin(a) * (4200 + hash2(i, 42) * 3200), 1250 + hash2(i, 43) * 520, cam.z + Math.cos(a) * (4200 + hash2(i, 42) * 3200));
    if (!p) continue;
    const s = 28 + hash2(i, 44) * 52;
    ctx.fillStyle = 'rgba(255,252,246,.82)';
    for (const [ox, oy, r] of [[0, 0, 1], [-0.8, 0.16, 0.66], [0.85, 0.14, 0.72], [0.1, -0.34, 0.6]]) {
      ctx.beginPath(); ctx.ellipse(p.x + ox * s, p.y + oy * s * 0.4, s * r, s * r * 0.36, 0, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,196,150,.35)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + s * 0.24, s * 1.05, s * 0.2, 0, 0, 7); ctx.fill();
  }
  ctx.restore();
}
export function drawTerrain(ctx, cam) {
  const stepX = 4, fov = 1.06;
  const yBuffer = new Float32Array(W / stepX).fill(H + 60);
  const fx = Math.sin(cam.heading), fz = Math.cos(cam.heading);
  const rx = Math.cos(cam.heading), rz = -Math.sin(cam.heading);
  let dz = 26, prevDz = 0;
  while (dz < 5600) {
    const spread = dz * fov;
    for (let i = 0; i < yBuffer.length; i++) {
      if (yBuffer[i] <= 0) continue;
      const off = (i / (yBuffer.length - 1) - 0.5) * 2 * spread;
      const x = cam.x + fx * dz + rx * off, z = cam.z + fz * dz + rz * off;
      const h = Math.max(terrainHeight(x, z), 0);
      // Slope from a forward sample for shading + colour choice.
      const h2 = terrainHeight(x + fx * 26, z + fz * 26);
      const slope = clamp(Math.abs(h2 - h) / 26, 0, 1.6);
      let sy = cam.horizon - ((h - cam.alt) / dz) * cam.f + cam.pitch * cam.f;
      // Horizon roll: rotate the strip tops around screen centre.
      const sx = i * stepX;
      sy += Math.tan(cam.roll) * (sx - W / 2) * 0.9;
      if (sy < yBuffer[i]) {
        ctx.fillStyle = terrainColor(x, z, h, slope, dz);
        ctx.fillRect(sx, sy, stepX + 1, yBuffer[i] - sy + 2);
        yBuffer[i] = sy;
      }
    }
    prevDz = dz;
    dz += dz < 500 ? 13 : dz < 1600 ? 34 : 92;
    void prevDz;
  }
}
function poly(ctx, pts, fill) {
  ctx.fillStyle = fill; ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath(); ctx.fill();
}
export function drawRunway(ctx, cam, t) {
  const { x, z, length, width, elev } = RUNWAY;
  const hw = width / 2, hl = length / 2;
  const corners = [[x - hw, z - hl], [x + hw, z - hl], [x + hw, z + hl], [x - hw, z + hl]]
    .map(([cx, cz]) => project(cam, cx, elev + 1.5, cz));
  if (corners.some(c => !c)) return;
  poly(ctx, corners, '#3c414d');
  const inner = [[x - hw + 4, z - hl + 6], [x + hw - 4, z - hl + 6], [x + hw - 4, z + hl - 6], [x - hw + 4, z + hl - 6]]
    .map(([cx, cz]) => project(cam, cx, elev + 2, cz));
  if (inner.every(Boolean)) poly(ctx, inner, '#4a505e');
  // Centreline dashes + threshold bars.
  ctx.fillStyle = '#f5f2e4';
  for (let i = -5; i <= 5; i++) {
    const a = project(cam, x - 2.2, elev + 2.4, z + i * 52), b = project(cam, x + 2.2, elev + 2.4, z + i * 52 + 26);
    if (a && b) ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(2, Math.abs(b.x - a.x)), Math.max(2, Math.abs(b.y - a.y)));
  }
  // Edge lights, amber, brighter as you approach.
  for (let i = -6; i <= 6; i++) for (const side of [-1, 1]) {
    const p = project(cam, x + side * (hw + 3), elev + 3, z + i * 48);
    if (!p) continue;
    const r = clamp(3.2 * p.scale, 1.4, 7);
    ctx.fillStyle = (Math.floor(t * 2) + i) % 2 ? '#ffd94d' : '#ffb347';
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
  }
  const label = project(cam, x, elev + 26, z - hl + 40);
  if (label && label.dist < 2600) {
    ctx.font = `bold ${clamp(30 * label.scale, 11, 34)}px Verdana`;
    ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,243,214,.92)';
    ctx.fillText('27', label.x, label.y);
  }
}
const HOUSE_COLORS = ['#e8dcc4', '#d9b48f', '#c9d4e2', '#e6c9c9', '#d5e2c0'];
const ROOF_COLORS = ['#a8502f', '#7a4a3a', '#5a6a7d', '#96503a', '#6d7d4f'];
export function drawScenery(ctx, cam, items, t) {
  const visible = [];
  for (const it of items) {
    const p = project(cam, it.x, it.y, it.z);
    if (p && p.dist < 4200 && p.x > -220 && p.x < W + 220) visible.push({ it, p });
  }
  visible.sort((a, b) => b.p.dist - a.p.dist);
  for (const { it, p } of visible) {
    const s = it.s * p.scale;
    if (s < 1.6) continue;
    if (it.kind === 'tree') {
      ctx.fillStyle = '#5a4230'; ctx.fillRect(p.x - s * 0.05, p.y - s * 0.32, s * 0.1, s * 0.32);
      ctx.fillStyle = '#3f7038';
      ctx.beginPath(); ctx.moveTo(p.x, p.y - s * 1.5); ctx.lineTo(p.x - s * 0.42, p.y - s * 0.25); ctx.lineTo(p.x + s * 0.42, p.y - s * 0.25); ctx.fill();
      ctx.fillStyle = '#548c46';
      ctx.beginPath(); ctx.moveTo(p.x, p.y - s * 1.5); ctx.lineTo(p.x - s * 0.42, p.y - s * 0.25); ctx.lineTo(p.x, p.y - s * 0.25); ctx.fill();
    } else if (it.kind === 'house') {
      ctx.fillStyle = HOUSE_COLORS[it.hue]; ctx.fillRect(p.x - s * 0.55, p.y - s * 0.62, s * 1.1, s * 0.62);
      ctx.fillStyle = ROOF_COLORS[it.hue];
      ctx.beginPath(); ctx.moveTo(p.x - s * 0.68, p.y - s * 0.62); ctx.lineTo(p.x, p.y - s * 1.05); ctx.lineTo(p.x + s * 0.68, p.y - s * 0.62); ctx.fill();
      ctx.fillStyle = 'rgba(255,217,120,.95)';
      ctx.fillRect(p.x - s * 0.34, p.y - s * 0.44, s * 0.2, s * 0.24);
      ctx.fillRect(p.x + s * 0.16, p.y - s * 0.44, s * 0.2, s * 0.24);
    } else if (it.kind === 'turbine') {
      ctx.strokeStyle = '#eef3f6'; ctx.lineWidth = Math.max(1.4, s * 0.045);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - s); ctx.stroke();
      ctx.lineWidth = Math.max(1.2, s * 0.035);
      for (let b = 0; b < 3; b++) {
        const a = t * 1.5 + it.phase + b * 2.094;
        ctx.beginPath(); ctx.moveTo(p.x, p.y - s);
        ctx.lineTo(p.x + Math.cos(a) * s * 0.46, p.y - s + Math.sin(a) * s * 0.46); ctx.stroke();
      }
    } else if (it.kind === 'lighthouse') {
      const wdt = s * 0.24;
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? '#f2ede0' : '#d84a35';
        const yy = p.y - s * (i / 5), ww = wdt * (1 - i * 0.09);
        ctx.fillRect(p.x - ww / 2, yy - s / 5, ww, s / 5 + 1);
      }
      ctx.fillStyle = '#2b3442'; ctx.fillRect(p.x - wdt * 0.42, p.y - s - s * 0.1, wdt * 0.84, s * 0.12);
      const beamA = t * 0.7;
      const glow = ctx.createRadialGradient(p.x, p.y - s * 1.04, 2, p.x, p.y - s * 1.04, s * 0.55);
      glow.addColorStop(0, 'rgba(255,240,170,.95)'); glow.addColorStop(1, 'rgba(255,240,170,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.x, p.y - s * 1.04, s * 0.55, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,170,.28)';
      ctx.beginPath(); ctx.moveTo(p.x, p.y - s * 1.04);
      ctx.lineTo(p.x + Math.cos(beamA) * s * 2.6, p.y - s * 1.04 + Math.sin(beamA) * s * 0.5 - s * 0.34);
      ctx.lineTo(p.x + Math.cos(beamA) * s * 2.6, p.y - s * 1.04 + Math.sin(beamA) * s * 0.5 + s * 0.34); ctx.fill();
    } else if (it.kind === 'boat') {
      const bob = Math.sin(t * 1.3) * s * 0.03;
      ctx.fillStyle = '#274b63';
      ctx.beginPath(); ctx.moveTo(p.x - s * 0.85, p.y + bob); ctx.lineTo(p.x + s * 0.95, p.y + bob);
      ctx.lineTo(p.x + s * 0.62, p.y + s * 0.3 + bob); ctx.lineTo(p.x - s * 0.55, p.y + s * 0.3 + bob); ctx.fill();
      ctx.fillStyle = '#e8dcc4'; ctx.fillRect(p.x - s * 0.3, p.y - s * 0.42 + bob, s * 0.62, s * 0.42);
      ctx.fillStyle = '#d84a35'; ctx.fillRect(p.x - s * 0.3, p.y - s * 0.52 + bob, s * 0.62, s * 0.12);
      ctx.strokeStyle = '#3a2e22'; ctx.lineWidth = Math.max(1.2, s * 0.03);
      ctx.beginPath(); ctx.moveTo(p.x + s * 0.48, p.y + bob); ctx.lineTo(p.x + s * 0.48, p.y - s * 1.05 + bob); ctx.stroke();
      ctx.fillStyle = (Math.floor(t * 2.4) % 2) ? '#ffd94d' : '#ff7a33';
      ctx.beginPath(); ctx.arc(p.x + s * 0.48, p.y - s * 1.08 + bob, Math.max(2, s * 0.07), 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = Math.max(1, s * 0.025);
      ctx.beginPath(); ctx.ellipse(p.x, p.y + s * 0.36, s * 1.15, s * 0.14, 0, 0, 7); ctx.stroke();
    } else if (it.kind === 'tent') {
      ctx.fillStyle = ['#e07a3a', '#4f9e8f', '#d9b95c'][it.hue];
      ctx.beginPath(); ctx.moveTo(p.x, p.y - s * 0.85); ctx.lineTo(p.x - s * 0.62, p.y); ctx.lineTo(p.x + s * 0.62, p.y); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.28)';
      ctx.beginPath(); ctx.moveTo(p.x, p.y - s * 0.5); ctx.lineTo(p.x - s * 0.22, p.y); ctx.lineTo(p.x + s * 0.22, p.y); ctx.fill();
    } else if (it.kind === 'buoy') {
      ctx.fillStyle = '#e2543a';
      ctx.beginPath(); ctx.moveTo(p.x, p.y - s); ctx.lineTo(p.x - s * 0.4, p.y); ctx.lineTo(p.x + s * 0.4, p.y); ctx.fill();
      ctx.fillStyle = (Math.floor(t * 2 + it.x) % 2) ? '#ffd94d' : '#fff3d6';
      ctx.beginPath(); ctx.arc(p.x, p.y - s * 1.05, Math.max(1.6, s * 0.16), 0, 7); ctx.fill();
    }
  }
}
export function drawRing(ctx, cam, obj, state, t) {
  const p = project(cam, obj.x, obj.alt, obj.z);
  if (!p) return null;
  const r = obj.r * p.scale;
  if (r > 330) return p; // passing through it: no screen-filling arc
  const colors = { next: '#ffd94d', done: '#7df0c2', todo: 'rgba(160,220,255,.75)' };
  const col = colors[state];
  ctx.save();
  if (state === 'next') {
    const pulse = 1 + Math.sin(t * 4) * 0.045;
    ctx.strokeStyle = 'rgba(255,217,77,.35)'; ctx.lineWidth = clamp(r * 0.34, 4, 42);
    ctx.beginPath(); ctx.arc(p.x, p.y, r * pulse, 0, 7); ctx.stroke();
  }
  ctx.strokeStyle = col; ctx.lineWidth = clamp(r * 0.13, 3, 20);
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = clamp(r * 0.045, 1.4, 7);
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.stroke();
  // Chevrons pointing through the ring.
  ctx.fillStyle = col;
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + t * (state === 'next' ? 0.9 : 0.15);
    const cx = p.x + Math.cos(a) * r, cy = p.y + Math.sin(a) * r;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(a + Math.PI / 2);
    const s = clamp(r * 0.16, 5, 26);
    ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.7, s * 0.6); ctx.lineTo(-s * 0.7, s * 0.6); ctx.fill();
    ctx.restore();
  }
  if (r > 26 && state === 'next') {
    ctx.font = `bold ${clamp(r * 0.34, 13, 40)}px Verdana`; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20,30,44,.75)';
    const label = obj.label.split('·')[0].trim().toUpperCase();
    ctx.fillText(label, p.x, p.y - r - 12);
  }
  ctx.restore();
  return p;
}
export function drawDropTarget(ctx, cam, obj, t) {
  const groundY = obj.alt;
  const p = project(cam, obj.x, groundY + 4, obj.z);
  if (!p) return null;
  const r = obj.r * p.scale;
  ctx.save();
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = clamp(r * 0.07, 2.5, 10);
  ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.34, 0, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,122,51,.9)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y, r * (0.55 + Math.sin(t * 3.4) * 0.06), r * 0.19, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(p.x, p.y, clamp(r * 0.07, 3, 10), 0, 7); ctx.fill();
  // Light pillar so the target reads from altitude.
  const top = project(cam, obj.x, groundY + 260, obj.z);
  if (top) {
    const g = ctx.createLinearGradient(0, top.y, 0, p.y);
    g.addColorStop(0, 'rgba(255,217,77,0)'); g.addColorStop(1, 'rgba(255,217,77,.34)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(p.x - r * 0.4, p.y); ctx.lineTo(top.x - r * 0.12, top.y);
    ctx.lineTo(top.x + r * 0.12, top.y); ctx.lineTo(p.x + r * 0.4, p.y); ctx.fill();
  }
  ctx.restore();
  return p;
}
export function drawCrate(ctx, cam, c) {
  const p = project(cam, c.x, c.alt, c.z);
  if (!p) return;
  const s = clamp(15 * p.scale, 4, 54);
  if (c.chute && !c.landed) {
    ctx.fillStyle = '#ff7a33';
    ctx.beginPath(); ctx.arc(p.x, p.y - s * 1.25, s * 1.05, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath(); ctx.arc(p.x, p.y - s * 1.25, s * 0.62, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(30,30,30,.7)'; ctx.lineWidth = 1.4;
    for (const ox of [-0.95, 0, 0.95]) { ctx.beginPath(); ctx.moveTo(p.x + ox * s, p.y - s * 1.25); ctx.lineTo(p.x, p.y - s * 0.4); ctx.stroke(); }
  }
  ctx.fillStyle = '#b07a3f'; ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
  ctx.strokeStyle = '#7a5226'; ctx.lineWidth = Math.max(1.4, s * 0.09);
  ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
  ctx.beginPath(); ctx.moveTo(p.x - s / 2, p.y - s / 2); ctx.lineTo(p.x + s / 2, p.y + s / 2);
  ctx.moveTo(p.x + s / 2, p.y - s / 2); ctx.lineTo(p.x - s / 2, p.y + s / 2); ctx.stroke();
  ctx.fillStyle = '#d84a35'; ctx.fillRect(p.x - s * 0.09, p.y - s * 0.34, s * 0.18, s * 0.68);
  ctx.fillRect(p.x - s * 0.34, p.y - s * 0.09, s * 0.68, s * 0.18);
}
export { lerp };
