// Flight model: throttle, lift, stall, banked turns, fuel, damage, crates.
// Speeds are knots-ish, distances metres, altitude feet on the HUD (x3.28).
import { clamp, lerp, wrapAngle } from './config.js';
import { terrainHeight, RUNWAY } from './terrain.js';

export function newPlane(start) {
  return {
    x: start.x, z: start.z, alt: start.alt, heading: start.heading,
    pitch: 0, bank: 0, speed: start.speed, throttle: 0.62, vsi: 0,
    fuel: 100, hull: 100, gear: false, flaps: 0, boost: false,
    stalled: false, landed: false, crashed: false, prop: 0, shake: 0
  };
}
// input: {pitch:-1..1, roll:-1..1, throttleDelta, boost}
export function stepFlight(p, input, dt, wind, events) {
  if (p.crashed) return;
  p.throttle = clamp(p.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  p.boost = input.boost && p.fuel > 0;
  const thrust = p.throttle * (p.boost ? 1.45 : 1);
  // Pitch & bank answer faster with airspeed, sluggish near the stall.
  const authority = clamp(p.speed / 95, 0.35, 1.25);
  p.pitch = clamp(lerp(p.pitch, input.pitch * 0.52, 1 - Math.exp(-dt * 3.2 * authority)), -0.62, 0.62);
  p.bank = clamp(lerp(p.bank, input.roll * 1.05, 1 - Math.exp(-dt * 3.6 * authority)), -1.25, 1.25);
  // Energy: thrust vs drag (flaps, gear, hard bank) vs gravity in a climb.
  const drag = 0.0011 * p.speed * p.speed + p.flaps * 7 + (p.gear ? 6 : 0) + Math.abs(p.bank) * 5;
  const accel = thrust * 34 - drag - Math.sin(p.pitch) * 52;
  p.speed = clamp(p.speed + accel * dt, 0, 235);
  const stallSpeed = 58 - p.flaps * 9;
  p.stalled = p.speed < stallSpeed && !p.landed;
  if (p.stalled) { p.pitch = lerp(p.pitch, -0.38, dt * 1.6); p.shake = Math.max(p.shake, 0.5); }
  // Banked turn: tighter when slow, wider when fast — discipline matters.
  p.heading = wrapAngle(p.heading + Math.tan(p.bank) * 62 / Math.max(p.speed, 40) * dt);
  const climb = Math.sin(p.pitch) * p.speed * 0.92 - (p.stalled ? 26 : 0) + (p.flaps ? 3.5 : 0);
  p.vsi = lerp(p.vsi, climb, 1 - Math.exp(-dt * 4));
  const vx = Math.sin(p.heading) * p.speed * 0.92 + wind.x;
  const vz = Math.cos(p.heading) * p.speed * 0.92 + wind.z;
  p.x += vx * dt; p.z += vz * dt; p.alt += p.vsi * dt;
  p.alt = Math.min(p.alt, 1650);
  // Keep the pilot in the valley with a soft push, never a wall.
  const edge = Math.hypot(p.x - 100, p.z - 250);
  if (edge > 3300) { p.heading = wrapAngle(p.heading + wrapAngle(Math.atan2(100 - p.x, 250 - p.z) - p.heading) * dt * 0.7); events.push({ type: 'warn', text: 'TURN BACK TO THE VALLEY' }); }
  p.fuel = Math.max(0, p.fuel - dt * (0.16 + p.throttle * 0.34 + (p.boost ? 0.85 : 0)));
  if (p.fuel <= 0) p.throttle = 0;
  p.prop += dt * (6 + p.throttle * 46);
  p.shake = Math.max(0, p.shake - dt * 1.8);
  // Ground contact: runway landing, field landing, water, or a crash.
  const ground = Math.max(terrainHeight(p.x, p.z), 0);
  if (p.landed && p.alt <= ground + 30 && p.throttle < 0.55) {
    // Rolling out: follow the ground, bleed speed, never re-crash.
    p.alt = ground + 4; p.pitch = lerp(p.pitch, 0, dt * 5); p.bank = lerp(p.bank, 0, dt * 5);
    p.speed = Math.max(0, p.speed - dt * 24);
    if (p.speed < 9 && !p.stopReported) { p.stopReported = true; events.push({ type: 'landed', quality: 'butter' }); }
  } else if (p.alt <= ground + 4) {
    const onRunway = Math.abs(p.x - RUNWAY.x) < RUNWAY.width && Math.abs(p.z - RUNWAY.z) < RUNWAY.length / 2;
    const aligned = Math.abs(wrapAngle(p.heading - RUNWAY.heading)) < 0.35 || Math.abs(wrapAngle(p.heading - RUNWAY.heading - Math.PI)) < 0.35;
    const gentle = p.vsi > -17 && Math.abs(p.bank) < 0.32;
    if (onRunway && aligned && gentle && p.gear && p.speed < 118) {
      p.alt = ground + 4; p.landed = true; p.pitch = lerp(p.pitch, 0, dt * 5);
      p.speed = Math.max(0, p.speed - dt * (p.throttle > 0.25 ? 4 : 26));
      if (p.speed < 9) events.push({ type: 'landed', quality: p.vsi > -8 ? 'butter' : 'firm' });
    } else if (ground <= 1) {
      p.crashed = true; events.push({ type: 'crash', text: 'DITCHED IN THE SEA' });
    } else if (gentle && p.speed < 82 && Math.abs(p.bank) < 0.2) {
      p.alt = ground + 4; p.landed = true; p.speed = Math.max(0, p.speed - dt * 34);
      p.hull = Math.max(0, p.hull - dt * 7);
      if (p.speed < 9) events.push({ type: 'landed', quality: 'field' });
    } else {
      p.crashed = true; p.hull = Math.max(0, p.hull - 55);
      events.push({ type: 'crash', text: onRunway && !p.gear ? 'BELLY LANDING — GEAR WAS UP' : 'HARD IMPACT' });
    }
  } else if (p.landed && p.alt > ground + 26) p.landed = false;
  // Terrain scrape warning zone.
  if (!p.landed && p.alt - ground < 34 && p.vsi < -4) events.push({ type: 'warn', text: 'TERRAIN — PULL UP' });
}
export function dropCrate(p, wind) {
  return {
    x: p.x, z: p.z, alt: p.alt - 6,
    vx: Math.sin(p.heading) * p.speed * 0.92, vz: Math.cos(p.heading) * p.speed * 0.92,
    vy: p.vsi * 0.6, windX: wind.x, windZ: wind.z, chute: false, landed: false, score: 0
  };
}
export function stepCrate(c, dt) {
  if (c.landed) return;
  c.chute = c.alt < 300;
  c.vy = Math.max(c.vy - 30 * dt, c.chute ? -13 : -68);
  const drift = c.chute ? 0.92 : 0.25;
  c.vx = lerp(c.vx, c.windX * 2.2, dt * drift); c.vz = lerp(c.vz, c.windZ * 2.2, dt * drift);
  c.x += c.vx * dt; c.z += c.vz * dt; c.alt += c.vy * dt;
  const ground = Math.max(terrainHeight(c.x, c.z), 0);
  if (c.alt <= ground + 3) { c.alt = ground + 3; c.landed = true; }
}
