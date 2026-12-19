// Emberwing — Canyon Rescue Patrol. Game state, objective logic and the
// main loop. ?shot=cover|ring|cockpit|rescue|landing renders a staged
// deterministic frame for screenshots; normal play needs no parameters.
import { W, H, clamp, deg } from './config.js';
import { buildScenery, terrainHeight, RUNWAY } from './terrain.js';
import { MISSIONS, gradeFor } from './missions.js';
import { newPlane, stepFlight, dropCrate, stepCrate } from './flight.js';
import { makeCamera, project, drawSky, drawTerrain, drawRunway, drawScenery, drawRing, drawDropTarget, drawCrate } from './render.js';
import { drawChasePlane, drawContrails, drawCockpit } from './aircraft.js';
import { drawCompass, drawMissionCard, drawRadar, drawInstruments, drawObjectivePointer, drawBanner, drawWarning, drawTitle, drawHelp, drawDebrief } from './hud.js';
import { SoundBank } from './audio.js';
import { Controls } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scenery = buildScenery();
const sound = new SoundBank();
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const game = {
  state: 'title', menuIndex: 0, mission: MISSIONS[0], plane: newPlane(MISSIONS[0].start),
  objectiveIndex: 0, score: 0, time: 0, t: 0, crates: [], cratesLeft: null,
  camera: 'chase', banner: null, bannerUntil: 0, warning: '', warningUntil: 0,
  endTitle: '', endText: '', paused: false, help: false, trails: [[], []],
  prevRingDist: null, landedScored: false, birds: []
};
for (let i = 0; i < 14; i++) game.birds.push({ a: i * 0.9, r: 500 + i * 90, alt: 520 + (i % 5) * 70, sp: 0.02 + (i % 3) * 0.008 });

function startMission(index) {
  game.mission = MISSIONS[index];
  game.menuIndex = index;
  game.plane = newPlane(game.mission.start);
  game.plane.fuel = game.mission.fuel;
  game.objectiveIndex = 0; game.score = 0; game.time = 0;
  game.crates = []; game.cratesLeft = game.mission.crates ?? null;
  game.state = 'flying'; game.paused = false; game.landedScored = false;
  game.trails = [[], []]; game.prevRingDist = null;
  showBanner(game.mission.name, game.mission.objectives[0]?.label ?? 'Free flight — explore the valley');
  sound.ensure(); sound.click();
}
function showBanner(text, sub, color) {
  game.banner = { text, sub, color }; game.bannerUntil = game.t + 3.4;
}
function endSortie(title, text, bonus = 0) {
  if (game.state !== 'flying') return;
  game.score += bonus;
  const timeBonus = game.mission.par ? Math.max(0, Math.round((game.mission.par - game.time) * 1.5)) : 0;
  if (game.objectiveIndex >= game.mission.objectives.length && game.mission.objectives.length) game.score += timeBonus;
  game.endTitle = title; game.endText = text;
  game.state = 'debrief';
  if (title.includes('COMPLETE') || title.includes('LANDED')) sound.fanfare();
}
function tryDrop() {
  if (game.state !== 'flying' || game.cratesLeft === null || game.cratesLeft <= 0) return;
  if (game.plane.alt - Math.max(terrainHeight(game.plane.x, game.plane.z), 0) < 60) {
    showBanner('TOO LOW TO DROP', 'Climb above 200 ft so the parachute can open', '#ff8a8a'); return;
  }
  game.crates.push(dropCrate(game.plane, game.mission.wind));
  game.cratesLeft--; sound.drop();
  showBanner('CRATE AWAY', `${game.cratesLeft} crates left — watch the wind drift`);
}
function onAction(code) {
  sound.ensure();
  if (game.state === 'title') {
    if (code === 'ArrowRight' || code === 'KeyD') game.menuIndex = (game.menuIndex + 1) % MISSIONS.length;
    if (code === 'ArrowLeft' || code === 'KeyA') game.menuIndex = (game.menuIndex + MISSIONS.length - 1) % MISSIONS.length;
    if (['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(code)) startMission(Number(code.slice(-1)) - 1);
    if (code === 'Enter' || code === 'MouseClick') startMission(game.menuIndex);
    if (code === 'KeyH') game.help = !game.help;
    return;
  }
  if (game.state === 'debrief') {
    if (code === 'Enter') startMission(Math.min(game.menuIndex + 1, MISSIONS.length - 1));
    if (code === 'KeyR') startMission(game.menuIndex);
    if (code === 'Escape') { game.state = 'title'; game.plane = newPlane(MISSIONS[game.menuIndex].start); }
    return;
  }
  const p = game.plane;
  if (code === 'KeyF') { p.flaps = p.flaps ? 0 : 1; showBanner(p.flaps ? 'FLAPS SET' : 'FLAPS UP', p.flaps ? 'Slower stall, more drag' : 'Clean wing, faster cruise'); sound.click(); }
  if (code === 'KeyG') { p.gear = !p.gear; showBanner(p.gear ? 'GEAR DOWN' : 'GEAR UP', p.gear ? 'Three greens — ready to land' : 'Gear retracted'); sound.click(); }
  if (code === 'KeyC') { game.camera = game.camera === 'chase' ? 'cockpit' : 'chase'; sound.click(); }
  if (code === 'KeyP') game.paused = !game.paused;
  if (code === 'KeyM') { sound.muted = !sound.muted; showBanner(sound.muted ? 'SOUND OFF' : 'SOUND ON', ''); }
  if (code === 'KeyH') game.help = !game.help;
  if (code === 'Escape') { if (game.help) game.help = false; else game.state = 'title'; }
  if (code === 'KeyR') startMission(game.menuIndex);
  if (code === 'Space' || code === 'MouseClick') tryDrop();
}
const controls = new Controls(canvas, onAction);

function checkObjectives(dt) {
  const obj = game.mission.objectives[game.objectiveIndex];
  const p = game.plane;
  // Crates score when they land, nearest objective first.
  for (const c of game.crates) {
    stepCrate(c, dt);
    if (c.landed && !c.scored) {
      c.scored = true; sound.splash();
      const target = game.mission.objectives[game.objectiveIndex];
      if (target && target.kind === 'drop') {
        const d = Math.hypot(c.x - target.x, c.z - target.z);
        if (d < target.r) {
          const pts = Math.round(160 - d * 1.1);
          game.score += pts; game.objectiveIndex++;
          showBanner(d < 34 ? 'BULLSEYE DROP!' : 'CRATE DELIVERED', `+${pts} · ${Math.round(d)} m from the marker`, '#7df0c2');
          sound.ring(d < 34);
        } else showBanner('CRATE MISSED', `${Math.round(d)} m off — aim upwind, drop slower`, '#ff8a8a');
      }
      if (game.cratesLeft === 0 && game.mission.objectives[game.objectiveIndex]?.kind === 'drop'
          && game.crates.every(x => x.landed)) {
        setTimeout(() => endSortie('OUT OF CRATES', 'The valley still needs you. Fly it again — low, slow, and upwind of the marker.'), 1600);
      }
    }
  }
  if (!obj) {
    if (game.mission.objectives.length && game.state === 'flying')
      endSortie('SORTIE COMPLETE', 'Every objective flown. The Ember Valley salutes you, pilot.', Math.round(p.fuel + p.hull));
    return;
  }
  if (obj.kind === 'ring') {
    const d = Math.hypot(p.x - obj.x, p.z - obj.z, (p.alt - obj.alt) * 0.9);
    if (game.prevRingDist !== null && game.prevRingDist > obj.r && d <= obj.r + 14) {
      const centre = d < obj.r * 0.42;
      const pts = centre ? 150 : 100;
      game.score += pts; game.objectiveIndex++; game.prevRingDist = null;
      showBanner(centre ? 'DEAD CENTRE!' : 'RING THREADED', `+${pts} · ${game.mission.objectives[game.objectiveIndex]?.label ?? 'Final gate cleared'}`, '#7df0c2');
      sound.ring(centre);
    } else game.prevRingDist = d;
    if (d > obj.r * 6) game.prevRingDist = d;
  }
  if (obj.kind === 'land' && p.landed && p.speed < 9 && !game.landedScored) {
    game.landedScored = true; game.objectiveIndex++;
    const pts = 220 + Math.round(p.hull) + Math.round(p.fuel);
    game.score += pts;
    endSortie('LANDED — WELCOME HOME', `Runway 27, wheels down and rolling to a stop. +${pts} for the landing, hull and fuel kept.`);
  }
}
function step(dt) {
  game.t += dt;
  if (game.state === 'title') {
    // Slow orbit over the valley behind the hangar menu.
    const a = game.t * 0.045;
    game.plane.x = Math.sin(a) * 1250 - 100; game.plane.z = Math.cos(a) * 1250 + 250;
    game.plane.alt = 560 + Math.sin(game.t * 0.3) * 40;
    game.plane.heading = a + Math.PI / 2; game.plane.bank = 0.34; game.plane.pitch = 0.02;
    game.plane.speed = 118; game.plane.prop += dt * 34;
    return;
  }
  if (game.state !== 'flying' || game.paused || game.help) return;
  game.time += dt;
  const events = [];
  stepFlight(game.plane, controls.read(), dt, game.mission.wind, events);
  for (const e of events) {
    if (e.type === 'warn') { game.warning = e.text; game.warningUntil = game.t + 0.7; }
    if (e.type === 'crash') {
      sound.thud();
      endSortie('DOWN IN THE VALLEY', `${e.text}. The rescue crew will tow the EW-07 home — fly it again, gentler this time.`);
    }
    if (e.type === 'landed' && game.mission.id === 'free')
      showBanner('TOUCHDOWN', e.quality === 'butter' ? 'Butter-smooth. Throttle up to fly again.' : 'Down safely. Throttle up to fly again.', '#7df0c2');
    if (e.type === 'landed' && game.mission.id !== 'landing' && game.mission.id !== 'free' && !game.landedScored) {
      game.landedScored = true;
      endSortie('LANDED EARLY', 'You put her down before the sortie was done. Safe — but the valley still needs those objectives.');
    }
  }
  if (game.plane.stalled) { game.warning = 'STALL — NOSE DOWN, ADD POWER'; game.warningUntil = game.t + 0.7; }
  if (game.plane.fuel < 18 && game.plane.fuel > 0) { game.warning = 'LOW FUEL'; game.warningUntil = game.t + 0.7; }
  checkObjectives(dt);
  sound.update(game.plane, game.state === 'flying');
}
function drawBirds(ctx, cam) {
  ctx.strokeStyle = 'rgba(30,42,58,.8)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  for (const b of game.birds) {
    const a = b.a + game.t * b.sp;
    const p = project(cam, game.plane.x + Math.sin(a) * b.r, b.alt, game.plane.z + Math.cos(a) * b.r);
    if (!p || p.dist > 2600) continue;
    const s = clamp(16 * p.scale, 3, 22), flap = Math.sin(game.t * 7 + b.a * 9) * s * 0.55;
    ctx.beginPath();
    ctx.moveTo(p.x - s, p.y - flap); ctx.quadraticCurveTo(p.x - s * 0.3, p.y + s * 0.2, p.x, p.y);
    ctx.quadraticCurveTo(p.x + s * 0.3, p.y + s * 0.2, p.x + s, p.y - flap);
    ctx.stroke();
  }
}
function draw() {
  const p = game.plane;
  const cam = makeCamera(p, game.state === 'title' ? 'chase' : game.camera, game.t);
  const shake = p.shake * 7;
  ctx.save();
  if (shake > 0.4) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  drawSky(ctx, cam, p);
  drawTerrain(ctx, cam);
  drawRunway(ctx, cam, game.t);
  drawScenery(ctx, cam, scenery, game.t);
  drawBirds(ctx, cam);
  let objectivePt = null;
  if (game.state === 'flying' || shotMode) {
    game.mission.objectives.forEach((obj, i) => {
      const state = i < game.objectiveIndex ? 'done' : i === game.objectiveIndex ? 'next' : 'todo';
      if (obj.kind === 'ring') {
        const pt = drawRing(ctx, cam, obj, state, game.t);
        if (state === 'next') objectivePt = pt;
      } else if (obj.kind === 'drop' && state !== 'done') {
        const pt = drawDropTarget(ctx, cam, obj, game.t);
        if (state === 'next') objectivePt = pt;
      } else if (obj.kind === 'land' && state === 'next') {
        objectivePt = project(cam, RUNWAY.x, RUNWAY.elev + 30, RUNWAY.z);
      }
    });
    for (const c of game.crates) drawCrate(ctx, cam, c);
  }
  if (game.state !== 'title' && game.camera === 'cockpit' && !shotMode?.startsWith('cover')) {
    drawCockpit(ctx, p, game.t, [
      { value: p.speed, min: 0, max: 220, unit: 'KNOTS', color: '#7df0c2' },
      { value: p.alt * 3.28, min: 0, max: 5000, unit: 'FEET', color: '#9fd8ff' },
      { value: deg(p.heading), min: 0, max: 360, unit: 'DEGREES', color: '#ffd94d' },
      { value: p.vsi * 19.7, min: -2000, max: 2000, unit: 'FT / MIN', color: '#fff3d6' },
      { value: p.fuel, min: 0, max: 100, unit: 'PERCENT', color: p.fuel < 22 ? '#ff5a5a' : '#7df0c2' },
      { value: p.hull, min: 0, max: 100, unit: 'PERCENT', color: '#9fd8ff' }
    ]);
  } else {
    drawContrails(ctx, game.trails);
    const pose = drawChasePlane(ctx, p, game.t, game.trails);
    if (game.state === 'flying' && !game.paused) {
      game.trails[0].push(pose.tipL); game.trails[1].push(pose.tipR);
      for (const tr of game.trails) { while (tr.length > 26) tr.shift(); tr.forEach(pt => { pt[1] += 2.6; pt[0] += (pt[0] - W / 2) * 0.012; }); }
    }
  }
  ctx.restore();
  if (game.state === 'title' && !shotMode) {
    drawTitle(ctx, game, MISSIONS);
  } else if (game.state === 'debrief' && !shotMode) {
    drawCompass(ctx, p); drawMissionCard(ctx, game); drawRadar(ctx, game); drawInstruments(ctx, game);
    drawDebrief(ctx, game, gradeFor(game.score, game.mission.par * 1.6));
  } else {
    drawCompass(ctx, p); drawMissionCard(ctx, game); drawRadar(ctx, game);
    if (game.camera !== 'cockpit') drawInstruments(ctx, game);
    drawObjectivePointer(ctx, game, objectivePt);
    if (game.banner && game.t < game.bannerUntil) drawBanner(ctx, game.banner.text, game.banner.sub, game.banner.color);
    if (game.t < game.warningUntil) drawWarning(ctx, game.warning, game.t);
    if (game.paused) drawBanner(ctx, 'PAUSED', 'P to resume · H handbook · R restart');
  }
  if (game.help) drawHelp(ctx);
}
// Staged deterministic frames for screenshots (real game rendering, posed).
function stageShot(name) {
  const poses = {
    cover:   { mission: 0, obj: 0, pos: [-1095, 305, -635], heading: 0.79, bank: -0.28, pitch: 0.05, speed: 126, camera: 'chase', score: 0, time: 18, banner: ['DAWN PATROL', 'Ring 1 · Shoreline — thread it dead centre'], gear: false },
    ring:    { mission: 0, obj: 4, pos: [210, 505, 1010], heading: -0.32, bank: 0.42, pitch: 0.1, speed: 132, camera: 'chase', score: 550, time: 96, banner: ['DEAD CENTRE!', '+150 · Ring 5 · Red Wall'], gear: false },
    cockpit: { mission: 2, obj: 2, pos: [268, 245, -1180], heading: 0.36, bank: 0.06, pitch: -0.06, speed: 88, camera: 'cockpit', score: 300, time: 121, banner: ['FINAL APPROACH', 'Runway 27 · gear down · flaps set'], gear: true, flaps: 1 },
    rescue:  { mission: 1, obj: 0, pos: [-1550, 215, 650], heading: 1.02, bank: -0.18, pitch: -0.04, speed: 96, camera: 'chase', score: 0, time: 58, banner: ['CRATE AWAY', '4 crates left — watch the wind drift'], gear: false, crate: true },
    landing: { mission: 2, obj: 2, pos: [430, 165, -760], heading: 0.03, bank: -0.08, pitch: -0.05, speed: 84, camera: 'chase', score: 300, time: 138, banner: ['FINAL APPROACH', 'Runway 27 ahead · gentle descent'], gear: true, flaps: 1 }
  };
  const pose = poses[name] ?? poses.cover;
  game.mission = MISSIONS[pose.mission]; game.menuIndex = pose.mission;
  game.state = 'flying'; game.objectiveIndex = pose.obj;
  game.score = pose.score; game.time = pose.time; game.t = 12.4;
  game.camera = pose.camera;
  game.plane = newPlane(game.mission.start);
  Object.assign(game.plane, {
    x: pose.pos[0], alt: pose.pos[1], z: pose.pos[2], heading: pose.heading,
    bank: pose.bank, pitch: pose.pitch, speed: pose.speed, throttle: 0.68,
    fuel: 76, hull: 94, gear: !!pose.gear, flaps: pose.flaps ?? 0, vsi: pose.pitch * 90, prop: 2.2
  });
  game.cratesLeft = game.mission.crates ?? null;
  if (pose.crate) {
    game.cratesLeft = 4;
    game.crates = [{ x: -1185, z: 985, alt: 150, vx: 0, vz: 0, vy: -13, windX: 13, windZ: -6, chute: true, landed: false, scored: false }];
  }
  showBanner(pose.banner[0], pose.banner[1], '#7df0c2');
  game.bannerUntil = game.t + 99;
  // Pre-fill contrails so the hero frame has ribbons.
  game.trails = [[], []];
  for (let i = 0; i < 24; i++) {
    game.trails[0].push([W / 2 - 392 + i * 3.2, H * 0.665 + 58 + i * 3.4]);
    game.trails[1].push([W / 2 + 392 - i * 3.2, H * 0.665 + 58 + i * 3.4]);
  }
}
if (shotMode) {
  stageShot(shotMode);
  draw();
  document.title = 'shot-ready';
} else {
  let last = performance.now();
  const frame = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    step(dt); draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
