// The Emberwing EW-07 herself: chase view with banking wings, spinning prop,
// nav lights and contrails, plus a lit cockpit for the inside camera.
import { W, H, clamp } from './config.js';

export function drawChasePlane(ctx, plane, t, trails) {
  const cx = W / 2 + Math.sin(plane.bank) * -36;
  const cy = H * 0.70 + plane.pitch * 110 + Math.sin(t * 2.1) * 3;
  const bank = plane.bank * 0.82;
  const S = 1.18; // hero scale: the aircraft must read at thumbnail size
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(bank); ctx.scale(S, S * 0.8);
  // Contrail ribbons from the wingtips (drawn in screen space by caller list).
  // Tailplane + fin first (behind fuselage).
  ctx.fillStyle = '#d84a35';
  ctx.beginPath(); ctx.moveTo(-58, 26); ctx.lineTo(-118, 44); ctx.lineTo(-112, 58); ctx.lineTo(-40, 44); ctx.fill();
  ctx.beginPath(); ctx.moveTo(58, 26); ctx.lineTo(118, 44); ctx.lineTo(112, 58); ctx.lineTo(40, 44); ctx.fill();
  ctx.fillStyle = '#ff7a33';
  ctx.beginPath(); ctx.moveTo(-7, 18); ctx.lineTo(0, -52); ctx.lineTo(13, 20); ctx.lineTo(2, 34); ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 17px Verdana'; ctx.textAlign = 'center';
  ctx.save(); ctx.translate(2, -14); ctx.rotate(0.1); ctx.fillText('EW', 0, 0); ctx.restore();
  // Main wings with dihedral, ember tips and flap shading.
  const flapDrop = plane.flaps * 7;
  for (const side of [-1, 1]) {
    const g = ctx.createLinearGradient(0, 0, side * 235, 0);
    g.addColorStop(0, '#f6e7c8'); g.addColorStop(0.72, '#f2d8a4'); g.addColorStop(1, '#ff7a33');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(side * 26, -6); ctx.lineTo(side * 238, 26); ctx.lineTo(side * 244, 44);
    ctx.lineTo(side * 120, 40 + flapDrop); ctx.lineTo(side * 30, 34); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(120,70,30,.55)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(216,74,53,.9)';
    ctx.beginPath(); ctx.moveTo(side * 196, 18); ctx.lineTo(side * 238, 26); ctx.lineTo(side * 244, 44); ctx.lineTo(side * 200, 40); ctx.fill();
    // Aileron hinge line + rivet dots.
    ctx.strokeStyle = 'rgba(120,70,30,.4)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(side * 70, 22); ctx.lineTo(side * 225, 40); ctx.stroke();
    ctx.fillStyle = 'rgba(120,70,30,.5)';
    for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(side * (58 + i * 27), 8 + i * 3.4, 1.7, 0, 7); ctx.fill(); }
    // Nav light: red left, green right, strobing.
    const on = Math.floor(t * 2.6) % 2 === 0;
    ctx.fillStyle = side < 0 ? (on ? '#ff4444' : '#8c2b2b') : (on ? '#39e07a' : '#1f6b3d');
    ctx.beginPath(); ctx.arc(side * 242, 36, 6, 0, 7); ctx.fill();
    if (on) {
      ctx.fillStyle = side < 0 ? 'rgba(255,68,68,.3)' : 'rgba(57,224,122,.3)';
      ctx.beginPath(); ctx.arc(side * 242, 36, 15, 0, 7); ctx.fill();
    }
  }
  // Fuselage: tapered body seen from behind-above, cream over ember.
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, '#c9a877'); body.addColorStop(0.32, '#fff3d6');
  body.addColorStop(0.55, '#ffe9bd'); body.addColorStop(1, '#b98f5e');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -128);
  ctx.bezierCurveTo(34, -112, 46, -60, 44, -6);
  ctx.bezierCurveTo(42, 42, 26, 78, 0, 92);
  ctx.bezierCurveTo(-26, 78, -42, 42, -44, -6);
  ctx.bezierCurveTo(-46, -60, -34, -112, 0, -128);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,70,30,.6)'; ctx.lineWidth = 2.2; ctx.stroke();
  // Ember cheatline.
  ctx.fillStyle = '#ff7a33';
  ctx.beginPath();
  ctx.moveTo(-44, 6); ctx.quadraticCurveTo(0, 26, 44, 6); ctx.lineTo(42, 30);
  ctx.quadraticCurveTo(0, 50, -42, 30); ctx.closePath(); ctx.fill();
  // Canopy glass with dawn reflection + pilot silhouette.
  const glass = ctx.createLinearGradient(-30, -108, 30, -34);
  glass.addColorStop(0, '#bfe9ff'); glass.addColorStop(0.45, '#3d7ea6'); glass.addColorStop(1, '#173a52');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(0, -112);
  ctx.bezierCurveTo(27, -100, 33, -66, 30, -38);
  ctx.quadraticCurveTo(0, -26, -30, -38);
  ctx.bezierCurveTo(-33, -66, -27, -100, 0, -112);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.beginPath(); ctx.ellipse(-13, -84, 7, 22, 0.35, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(20,28,40,.85)';
  ctx.beginPath(); ctx.arc(0, -62, 11, 0, 7); ctx.fill();           // helmet
  ctx.fillRect(-13, -54, 26, 17);                                     // shoulders
  ctx.fillStyle = '#ffb347'; ctx.fillRect(-13, -54, 26, 5);           // rescue vest
  ctx.strokeStyle = 'rgba(20,28,40,.8)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, -112); ctx.lineTo(0, -32); ctx.stroke();
  // Nose + spinning prop disc ahead of the canopy.
  ctx.fillStyle = '#d84a35';
  ctx.beginPath(); ctx.ellipse(0, -126, 17, 13, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(0, -132);
  ctx.fillStyle = 'rgba(40,44,54,.20)';
  ctx.beginPath(); ctx.ellipse(0, 0, 96, 15, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(40,44,54,.4)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, 0, 96, 15, 0, 0, 7); ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const a = plane.prop + i * 2.094;
    ctx.save(); ctx.rotate(Math.sin(a) * 0.16); ctx.scale(Math.cos(a), 1);
    ctx.fillStyle = 'rgba(46,38,30,.88)';
    ctx.beginPath(); ctx.ellipse(52, 0, 48, 6.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd94d'; ctx.beginPath(); ctx.ellipse(94, 0, 7, 6, 0, 0, 7); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#2b3442'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.fill();
  ctx.restore();
  // Landing gear.
  if (plane.gear) {
    ctx.strokeStyle = '#2b3442'; ctx.lineWidth = 6;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 34, 34); ctx.lineTo(side * 52, 82); ctx.stroke();
      ctx.fillStyle = '#1d232e';
      ctx.beginPath(); ctx.ellipse(side * 54, 92, 11, 16, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#cfd8e2'; ctx.beginPath(); ctx.arc(side * 54, 92, 5, 0, 7); ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(0, -96); ctx.lineTo(0, -62); ctx.stroke();
  }
  // Exhaust shimmer.
  ctx.fillStyle = 'rgba(255,180,90,.5)';
  ctx.beginPath(); ctx.ellipse(30, 44, 6, 12 + Math.sin(t * 31) * 3, 0.2, 0, 7); ctx.fill();
  ctx.restore();
  return { cx, cy, bank, tipL: [cx - 242 * S * Math.cos(bank), cy - 242 * S * Math.sin(bank) + 36 * S], tipR: [cx + 242 * S * Math.cos(bank), cy + 242 * S * Math.sin(bank) + 36 * S] };
}
export function drawContrails(ctx, trails) {
  for (const side of [0, 1]) {
    const pts = trails[side];
    if (pts.length < 3) continue;
    for (let i = 1; i < pts.length; i++) {
      const a = i / pts.length;
      ctx.strokeStyle = `rgba(255,250,240,${a * 0.4})`;
      ctx.lineWidth = 2 + (1 - a) * 13;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(pts[i - 1][0], pts[i - 1][1]); ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke();
    }
  }
}
export function drawCockpit(ctx, plane, t, gauges) {
  // Windshield frame + nose + prop, then the lit instrument panel.
  ctx.fillStyle = 'rgba(24,30,42,.96)';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(176, 0); ctx.lineTo(92, H); ctx.lineTo(0, H); ctx.fill();
  ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W - 176, 0); ctx.lineTo(W - 92, H); ctx.lineTo(W, H); ctx.fill();
  ctx.fillRect(0, 0, W, 40);
  ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(176, 40); ctx.lineTo(92, H); ctx.moveTo(W - 176, 40); ctx.lineTo(W - 92, H); ctx.stroke();
  // Nose and prop blur.
  const noseY = H * 0.66 + plane.pitch * 90;
  ctx.fillStyle = '#d84a35';
  ctx.beginPath(); ctx.moveTo(W / 2 - 120, H); ctx.quadraticCurveTo(W / 2 - 60, noseY, W / 2, noseY - 16);
  ctx.quadraticCurveTo(W / 2 + 60, noseY, W / 2 + 120, H); ctx.fill();
  ctx.fillStyle = 'rgba(255,243,214,.9)';
  ctx.beginPath(); ctx.moveTo(W / 2 - 34, H); ctx.quadraticCurveTo(W / 2, noseY + 26, W / 2 + 34, H); ctx.fill();
  ctx.save(); ctx.translate(W / 2, noseY - 22);
  ctx.fillStyle = 'rgba(40,44,54,.13)';
  ctx.beginPath(); ctx.ellipse(0, 0, 215, 30, 0, 0, 7); ctx.fill();
  for (let i = 0; i < 3; i++) {
    const a = plane.prop + i * 2.094;
    ctx.save(); ctx.scale(Math.cos(a), 1);
    ctx.fillStyle = 'rgba(46,38,30,.55)';
    ctx.beginPath(); ctx.ellipse(108, 0, 104, 10, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd94d'; ctx.beginPath(); ctx.ellipse(204, 0, 12, 10, 0, 0, 7); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  // Panel.
  const py = H - 218;
  const panel = ctx.createLinearGradient(0, py, 0, H);
  panel.addColorStop(0, '#2c3646'); panel.addColorStop(1, '#141b26');
  ctx.fillStyle = panel;
  ctx.beginPath(); ctx.moveTo(120, H); ctx.lineTo(210, py + 34); ctx.quadraticCurveTo(W / 2, py - 26, W - 210, py + 34);
  ctx.lineTo(W - 120, H); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,71,.65)'; ctx.lineWidth = 2.5; ctx.stroke();
  const labels = ['AIRSPEED', 'ALTITUDE', 'HEADING', 'VERT SPEED', 'FUEL', 'HULL'];
  gauges.forEach((g, i) => {
    const gx = W / 2 + (i - 2.5) * 168, gy = py + 92;
    drawGauge(ctx, gx, gy, 66, g.value, g.min, g.max, labels[i], g.unit, g.color);
  });
  // Yoke.
  ctx.save(); ctx.translate(W / 2, H - 44); ctx.rotate(plane.bank * 0.55);
  ctx.strokeStyle = '#0e141e'; ctx.lineWidth = 17; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-118, -34); ctx.quadraticCurveTo(0, 16, 118, -34); ctx.stroke();
  ctx.strokeStyle = '#3d4a5e'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-118, -34); ctx.quadraticCurveTo(0, 16, 118, -34); ctx.stroke();
  ctx.fillStyle = '#ff7a33'; ctx.beginPath(); ctx.arc(0, -4, 17, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff3d6'; ctx.font = 'bold 13px Verdana'; ctx.textAlign = 'center'; ctx.fillText('EW', 0, 1);
  ctx.restore();
  // Warning lamps.
  const lamps = [
    ['STALL', plane.stalled, '#ff4444'], ['GEAR', plane.gear, '#39e07a'],
    ['FLAPS', plane.flaps > 0, '#ffd94d'], ['FUEL', plane.fuel < 22, '#ff7a33']
  ];
  lamps.forEach(([name, on, col], i) => {
    const lx = W / 2 + (i - 1.5) * 132, ly = py + 22;
    ctx.fillStyle = on ? col : 'rgba(255,255,255,.13)';
    ctx.beginPath(); ctx.roundRect(lx - 52, ly - 14, 104, 28, 7); ctx.fill();
    ctx.fillStyle = on ? '#17202e' : 'rgba(255,255,255,.45)';
    ctx.font = 'bold 15px Verdana'; ctx.textAlign = 'center'; ctx.fillText(name, lx, ly + 5);
  });
  void t;
}
export function drawGauge(ctx, x, y, r, value, min, max, label, unit, color) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = '#0c1420'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(160,220,255,.6)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1.4;
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
    ctx.lineTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9); ctx.stroke();
  }
  const frac = clamp((value - min) / (max - min), 0, 1);
  const a = Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8); ctx.stroke();
  ctx.fillStyle = '#e8f2fa'; ctx.beginPath(); ctx.arc(0, 0, r * 0.11, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff3d6'; ctx.font = `bold ${Math.round(r * 0.34)}px Verdana`; ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(value)), 0, r * 0.52);
  ctx.fillStyle = 'rgba(200,225,245,.85)'; ctx.font = `bold ${Math.round(r * 0.17)}px Verdana`;
  ctx.fillText(label, 0, -r * 0.42);
  ctx.fillStyle = 'rgba(200,225,245,.6)'; ctx.font = `${Math.round(r * 0.15)}px Verdana`;
  ctx.fillText(unit, 0, r * 0.74);
  ctx.restore();
}
