// Glass-cockpit HUD: compass tape, mission card, radar, big ALT/SPD/HDG
// readouts, throttle/fuel/hull bars and the objective pointer.
import { W, H, PAL, clamp, deg, wrapAngle, KEYS_HELP } from './config.js';
import { RUNWAY } from './terrain.js';

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = PAL.glass;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = PAL.glassEdge; ctx.lineWidth = 1.6; ctx.stroke();
}
export function drawCompass(ctx, plane) {
  const cx = W / 2, w = 470;
  panel(ctx, cx - w / 2, 14, w, 44, 10);
  const heading = deg(plane.heading);
  ctx.save(); ctx.beginPath(); ctx.roundRect(cx - w / 2, 14, w, 44, 10); ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -70; d <= 70; d += 5) {
    const hd = Math.round((heading + d) / 5) * 5;
    const x = cx + (hd - heading) * 3.1;
    const norm = ((hd % 360) + 360) % 360;
    ctx.strokeStyle = 'rgba(220,240,255,.8)'; ctx.lineWidth = norm % 30 === 0 ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(x, 46); ctx.lineTo(x, norm % 30 === 0 ? 32 : 39); ctx.stroke();
    if (norm % 30 === 0) {
      ctx.fillStyle = '#eaf6ff'; ctx.font = 'bold 15px Verdana';
      ctx.fillText({ 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[norm] ?? String(norm / 10).padStart(2, '0'), x, 29);
    }
  }
  ctx.restore();
  ctx.fillStyle = PAL.gold;
  ctx.beginPath(); ctx.moveTo(cx - 9, 14); ctx.lineTo(cx + 9, 14); ctx.lineTo(cx, 28); ctx.fill();
  ctx.font = 'bold 17px Verdana'; ctx.textAlign = 'center'; ctx.fillStyle = PAL.cream;
  ctx.fillText(`HDG ${String(Math.round(heading)).padStart(3, '0')}°`, cx, 78);
}
export function drawMissionCard(ctx, game) {
  const m = game.mission;
  panel(ctx, 18, 16, 352, 128);
  ctx.textAlign = 'left';
  ctx.fillStyle = PAL.amber; ctx.font = 'bold 16px Verdana';
  ctx.fillText(m.name, 36, 44);
  const obj = m.objectives[game.objectiveIndex];
  ctx.fillStyle = '#eaf6ff'; ctx.font = 'bold 19px Verdana';
  ctx.fillText(obj ? obj.label : 'Sortie complete', 36, 74);
  ctx.font = '14px Verdana'; ctx.fillStyle = 'rgba(220,240,255,.88)';
  const done = game.objectiveIndex, total = m.objectives.length;
  ctx.fillText(total ? `Objective ${Math.min(done + 1, total)} of ${total}   ·   ${'●'.repeat(done)}${'○'.repeat(Math.max(0, total - done))}` : 'Explore freely — land when ready', 36, 99);
  ctx.fillStyle = PAL.cream; ctx.font = 'bold 15px Verdana';
  const mins = Math.floor(game.time / 60), secs = Math.floor(game.time % 60);
  ctx.fillText(`TIME ${mins}:${String(secs).padStart(2, '0')}    SCORE ${game.score}`, 36, 125);
  if (game.cratesLeft !== null) {
    ctx.fillStyle = PAL.gold;
    ctx.fillText(`CRATES ${'▣'.repeat(game.cratesLeft)}${'▢'.repeat(Math.max(0, 5 - game.cratesLeft))}`, 232, 125);
  }
}
export function drawRadar(ctx, game) {
  const cx = W - 108, cy = 108, r = 86;
  ctx.fillStyle = 'rgba(10,26,24,.82)';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(125,240,194,.65)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(125,240,194,.28)'; ctx.lineWidth = 1.2;
  for (const rr of [r * 0.36, r * 0.68]) { ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 7); ctx.stroke(); }
  const sweep = (game.t * 0.9) % (Math.PI * 2);
  const grad = ctx.createConicGradient ? null : null; void grad;
  ctx.strokeStyle = 'rgba(125,240,194,.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(sweep) * r, cy + Math.sin(sweep) * r); ctx.stroke();
  const plot = (x, z, col, rad) => {
    const dx = (x - game.plane.x) / 34, dz = (z - game.plane.z) / 34;
    const d = Math.hypot(dx, dz), cap = d > r - 8 ? (r - 8) / d : 1;
    ctx.fillStyle = col; ctx.beginPath();
    ctx.arc(cx + dx * cap, cy - dz * cap, rad, 0, 7); ctx.fill();
  };
  plot(RUNWAY.x, RUNWAY.z, '#ffffff', 4);
  game.mission.objectives.forEach((o, i) => {
    plot(o.x, o.z, i < game.objectiveIndex ? '#7df0c2' : i === game.objectiveIndex ? '#ffd94d' : 'rgba(160,220,255,.8)',
      i === game.objectiveIndex ? 5.5 : 3.6);
  });
  // Own ship, pointing along heading.
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(game.plane.heading);
  ctx.fillStyle = '#ff7a33';
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8); ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(200,255,230,.9)'; ctx.font = 'bold 12px Verdana'; ctx.textAlign = 'center';
  ctx.fillText('RADAR', cx, cy + r + 17);
  ctx.fillText('N', cx, cy - r + 15);
}
export function drawInstruments(ctx, game) {
  const p = game.plane;
  const y = H - 104;
  panel(ctx, W / 2 - 430, y, 860, 88, 16);
  const items = [
    ['ALT', Math.max(0, Math.round(p.alt * 3.28)).toLocaleString('en-US'), 'FT', PAL.sky],
    ['SPD', String(Math.round(p.speed)), 'KT', PAL.mint],
    ['HDG', String(Math.round(deg(p.heading))).padStart(3, '0') + '°', '', PAL.gold],
    ['VSI', (p.vsi >= 0 ? '+' : '') + Math.round(p.vsi * 19.7), 'FT/MIN', p.vsi < -14 ? PAL.red : PAL.cream]
  ];
  items.forEach(([label, value, unit, col], i) => {
    const x = W / 2 - 262 + i * 158;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(200,225,245,.85)'; ctx.font = 'bold 14px Verdana';
    ctx.fillText(label, x, y + 27);
    ctx.fillStyle = col; ctx.font = 'bold 36px Verdana';
    ctx.fillText(value, x, y + 66);
    ctx.fillStyle = 'rgba(200,225,245,.65)'; ctx.font = '11px Verdana';
    ctx.fillText(unit, x, y + 82);
  });
  // Throttle / fuel / hull bars on the right of the strip.
  const bars = [
    ['THR', p.throttle, PAL.amber], ['FUEL', p.fuel / 100, p.fuel < 22 ? PAL.red : PAL.mint],
    ['HULL', p.hull / 100, p.hull < 40 ? PAL.red : PAL.sky]
  ];
  bars.forEach(([label, frac, col], i) => {
    const bx = W / 2 + 272, by = y + 18 + i * 25;
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(200,225,245,.9)';
    ctx.font = 'bold 12px Verdana'; ctx.fillText(label, bx, by + 11);
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    ctx.beginPath(); ctx.roundRect(bx + 46, by, 104, 12, 6); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.roundRect(bx + 46, by, 104 * clamp(frac, 0, 1), 12, 6); ctx.fill();
  });
  // Gear / flap / boost lamps.
  const lamps = [['GEAR ▼', p.gear, '#39e07a'], ['FLAPS', p.flaps > 0, PAL.gold], ['BOOST', p.boost, PAL.ember]];
  lamps.forEach(([name, on, col], i) => {
    const lx = W / 2 - 402 + i * 4, ly = y + 18 + i * 25;
    ctx.fillStyle = on ? col : 'rgba(255,255,255,.14)';
    ctx.beginPath(); ctx.roundRect(lx, ly, 76, 18, 6); ctx.fill();
    ctx.fillStyle = on ? PAL.ink : 'rgba(255,255,255,.5)';
    ctx.font = 'bold 11px Verdana'; ctx.textAlign = 'center';
    ctx.fillText(name, lx + 38, ly + 13);
  });
  // Artificial horizon mini.
  const hx = W / 2 - 392, hy = y + 44;
  void hx; void hy;
}
export function drawObjectivePointer(ctx, game, screenPt) {
  const obj = game.mission.objectives[game.objectiveIndex];
  if (!obj) return;
  const p = game.plane;
  const dist = Math.round(Math.hypot(obj.x - p.x, obj.z - p.z));
  const bearing = Math.atan2(obj.x - p.x, obj.z - p.z);
  const rel = wrapAngle(bearing - p.heading);
  // Edge arrow when the target is off-screen or behind.
  const onScreen = screenPt && screenPt.x > 60 && screenPt.x < W - 60 && screenPt.y > 190 && screenPt.y < 500 && Math.abs(rel) < 1.2;
  ctx.save();
  if (screenPt && Math.abs(rel) < 0.5 && screenPt.y <= 500) {
    // Target already framed ahead: a small distance tag under the banner.
    ctx.fillStyle = PAL.gold; ctx.font = 'bold 15px Verdana'; ctx.textAlign = 'center';
    ctx.fillText(`${dist} m`, W / 2, 188);
  } else if (onScreen) {
    ctx.strokeStyle = PAL.gold; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(screenPt.x, screenPt.y, 17, 0, 7); ctx.stroke();
    ctx.fillStyle = PAL.gold; ctx.font = 'bold 15px Verdana'; ctx.textAlign = 'center';
    ctx.fillText(`${dist} m`, screenPt.x, screenPt.y - 26);
  } else {
    const ax = W / 2 + Math.sin(rel) * 330, ay = 168 + (1 - Math.cos(rel)) * 60;
    ctx.translate(ax, ay); ctx.rotate(rel);
    ctx.fillStyle = PAL.gold;
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(15, 12); ctx.lineTo(0, 4); ctx.lineTo(-15, 12); ctx.fill();
    ctx.rotate(-rel);
    ctx.font = 'bold 15px Verdana'; ctx.textAlign = 'center';
    ctx.fillText(`${dist} m`, 0, 38);
  }
  ctx.restore();
}
export function drawBanner(ctx, text, sub, color = PAL.gold) {
  ctx.save(); ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(13,24,38,.72)';
  ctx.beginPath(); ctx.roundRect(W / 2 - 270, 96, 540, sub ? 76 : 56, 16); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = color; ctx.font = 'bold 30px Verdana';
  ctx.fillText(text, W / 2, 134);
  if (sub) { ctx.fillStyle = '#eaf6ff'; ctx.font = '16px Verdana'; ctx.fillText(sub, W / 2, 160); }
  ctx.restore();
}
export function drawWarning(ctx, text, t) {
  if (Math.floor(t * 3) % 2) return;
  ctx.save(); ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(120,18,18,.85)';
  ctx.beginPath(); ctx.roundRect(W / 2 - 230, H - 168, 460, 46, 10); ctx.fill();
  ctx.strokeStyle = '#ff8a8a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffe2e2'; ctx.font = 'bold 23px Verdana';
  ctx.fillText('⚠ ' + text, W / 2, H - 137);
  ctx.restore();
}
export function drawTitle(ctx, game, missions) {
  ctx.fillStyle = 'rgba(10,17,30,.44)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = PAL.amber; ctx.font = 'bold 21px Verdana';
  ctx.fillText('✦  EMBER VALLEY RESCUE SERVICE  ✦', W / 2, 108);
  ctx.fillStyle = '#fff6e0'; ctx.font = 'bold 92px Verdana';
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
  ctx.fillText('EMBERWING', W / 2, 196);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.fillStyle = PAL.sky; ctx.font = 'bold 27px Verdana';
  ctx.fillText('C A N Y O N   R E S C U E   P A T R O L', W / 2, 240);
  ctx.fillStyle = 'rgba(234,246,255,.95)'; ctx.font = '18px Verdana';
  ctx.fillText('Fly the EW-07 over coast, canyon and snow peaks. Rings, rescue drops and a lighthouse landing.', W / 2, 276);
  missions.forEach((m, i) => {
    const x = W / 2 - 452 + i * 232, y = 318, w = 216, h = 196;
    const sel = game.menuIndex === i;
    ctx.fillStyle = sel ? 'rgba(255,150,60,.92)' : 'rgba(13,24,38,.82)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill();
    ctx.strokeStyle = sel ? '#ffe2ae' : PAL.glassEdge; ctx.lineWidth = sel ? 3.4 : 1.6; ctx.stroke();
    ctx.fillStyle = sel ? PAL.ink : PAL.amber; ctx.font = 'bold 15px Verdana';
    ctx.fillText(m.id === 'free' ? '✦ FREE' : `SORTIE ${i + 1}`, x + w / 2, y + 36);
    ctx.fillStyle = sel ? PAL.ink : '#fff6e0'; ctx.font = 'bold 23px Verdana';
    wrapText(ctx, m.short, x + w / 2, y + 72, w - 26, 27);
    ctx.fillStyle = sel ? 'rgba(23,32,46,.88)' : 'rgba(220,240,255,.88)';
    ctx.font = '13.5px Verdana';
    wrapText(ctx, m.brief, x + w / 2, y + 122, w - 30, 18);
    ctx.font = 'bold 14px Verdana';
    ctx.fillText(sel ? '▶  ENTER TO FLY' : `press ${i + 1}`, x + w / 2, y + h - 18);
  });
  ctx.fillStyle = 'rgba(234,246,255,.92)'; ctx.font = '16px Verdana';
  ctx.fillText('Mouse or ← → ↑ ↓ fly · W/S throttle · Space drop crate · F flaps · G gear · C camera · P pause', W / 2, 566);
  ctx.fillStyle = PAL.gold; ctx.font = 'bold 17px Verdana';
  ctx.fillText('Throttle and turn discipline win sorties: slow for drops, gentle for landings, watch the fuel.', W / 2, 600);
}
export function wrapText(ctx, text, cx, y, maxW, lineH) {
  const words = text.split(' '); let line = '', yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, cx, yy); line = word; yy += lineH; }
    else line = test;
  }
  if (line) ctx.fillText(line, cx, yy);
  return yy;
}
export function drawHelp(ctx) {
  panel(ctx, W / 2 - 300, 120, 600, 470, 18);
  ctx.textAlign = 'center'; ctx.fillStyle = PAL.amber; ctx.font = 'bold 28px Verdana';
  ctx.fillText('PILOT HANDBOOK', W / 2, 172);
  ctx.textAlign = 'left';
  KEYS_HELP.forEach(([key, what], i) => {
    const y = 218 + i * 32;
    ctx.fillStyle = PAL.gold; ctx.font = 'bold 17px Verdana'; ctx.fillText(key, W / 2 - 262, y);
    ctx.fillStyle = '#eaf6ff'; ctx.font = '17px Verdana'; ctx.fillText(what, W / 2 - 8, y);
  });
  ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(220,240,255,.8)'; ctx.font = '15px Verdana';
  ctx.fillText('H or Esc to close', W / 2, 566);
}
export function drawDebrief(ctx, game, grade) {
  ctx.fillStyle = 'rgba(10,17,30,.55)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 330, 150, 660, 470, 20);
  ctx.textAlign = 'center';
  ctx.fillStyle = PAL.amber; ctx.font = 'bold 20px Verdana';
  ctx.fillText(game.mission.name, W / 2, 204);
  ctx.fillStyle = '#fff6e0'; ctx.font = 'bold 52px Verdana';
  ctx.fillText(game.endTitle, W / 2, 264);
  ctx.fillStyle = PAL.sky; ctx.font = '18px Verdana';
  wrapText(ctx, game.endText, W / 2, 304, 560, 25);
  const rows = [
    ['Objectives', `${game.objectiveIndex} / ${game.mission.objectives.length}`],
    ['Score', String(game.score)], ['Grade', grade],
    ['Time', `${Math.floor(game.time / 60)}:${String(Math.floor(game.time % 60)).padStart(2, '0')}`],
    ['Fuel left', `${Math.round(game.plane.fuel)}%`], ['Hull', `${Math.round(game.plane.hull)}%`]
  ];
  rows.forEach(([k, v], i) => {
    const x = W / 2 - 240 + (i % 3) * 240, y = 404 + Math.floor(i / 3) * 78;
    ctx.fillStyle = 'rgba(200,225,245,.85)'; ctx.font = 'bold 14px Verdana'; ctx.fillText(k.toUpperCase(), x, y);
    ctx.fillStyle = PAL.cream; ctx.font = 'bold 30px Verdana'; ctx.fillText(v, x, y + 36);
  });
  ctx.fillStyle = PAL.gold; ctx.font = 'bold 19px Verdana';
  ctx.fillText('ENTER  next sortie      R  fly again      Esc  hangar', W / 2, 588);
}
