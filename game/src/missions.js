// Three sorties with different goals, plus free flight. Each mission is a
// list of objectives the flight model checks as you fly.
import { RUNWAY, BOAT, CAMP } from './terrain.js';

export const MISSIONS = [
  {
    id: 'rings', name: 'MISSION 1 · DAWN RING RUN', short: 'Ring Run',
    brief: 'Thread 8 rescue rings from the coast into the canyon. Clean centres score most; every second saved is bonus.',
    start: { x: -1150, z: -700, alt: 330, heading: 0.72, speed: 118 },
    wind: { x: 4, z: 2 }, fuel: 100, par: 150,
    objectives: [
      { kind: 'ring', x: -720, z: -260, alt: 320, r: 62, label: 'Ring 1 · Shoreline' },
      { kind: 'ring', x: -260, z: 120, alt: 360, r: 58, label: 'Ring 2 · River Bend' },
      { kind: 'ring', x: 210, z: 430, alt: 410, r: 56, label: 'Ring 3 · Field Gate' },
      { kind: 'ring', x: 430, z: 830, alt: 470, r: 54, label: 'Ring 4 · Canyon Mouth' },
      { kind: 'ring', x: 90, z: 1250, alt: 520, r: 52, label: 'Ring 5 · Red Wall' },
      { kind: 'ring', x: 520, z: 1620, alt: 560, r: 52, label: 'Ring 6 · Eagle Shelf' },
      { kind: 'ring', x: 980, z: 1280, alt: 500, r: 56, label: 'Ring 7 · Peak Turn' },
      { kind: 'ring', x: 760, z: 760, alt: 430, r: 60, label: 'Ring 8 · Homeward' }
    ]
  },
  {
    id: 'rescue', name: 'MISSION 2 · RESCUE DROP', short: 'Rescue Drop',
    brief: 'Drop 3 supply crates: two to the stranded boat, one to the canyon camp. Mind the wind — low and slow lands closest.',
    start: { x: -150, z: 250, alt: 420, heading: -0.9, speed: 112 },
    wind: { x: 13, z: -6 }, fuel: 100, par: 210, crates: 5,
    objectives: [
      { kind: 'drop', x: BOAT.x, z: BOAT.z, alt: 0, r: 95, label: 'Drop 1 · Stranded Boat' },
      { kind: 'drop', x: BOAT.x + 60, z: BOAT.z + 90, alt: 0, r: 95, label: 'Drop 2 · Boat, second crate' },
      { kind: 'drop', x: CAMP.x, z: CAMP.z, alt: 96, r: 105, label: 'Drop 3 · Canyon Camp' }
    ]
  },
  {
    id: 'landing', name: 'MISSION 3 · LIGHTHOUSE LANDING', short: 'Landing',
    brief: 'Come home past the lighthouse and land on Runway 27. Gear down, flaps set, gentle descent — butter earns the bonus.',
    start: { x: -1350, z: 760, alt: 460, heading: 1.25, speed: 116 },
    wind: { x: -7, z: 3 }, fuel: 82, par: 180,
    objectives: [
      { kind: 'ring', x: -760, z: 520, alt: 380, r: 74, label: 'Gate · Lighthouse' },
      { kind: 'ring', x: -120, z: 60, alt: 320, r: 80, label: 'Gate · Downwind' },
      { kind: 'land', x: RUNWAY.x, z: RUNWAY.z, alt: RUNWAY.elev, r: 320, label: 'Land · Runway 27' }
    ]
  },
  {
    id: 'free', name: 'FREE FLIGHT · EMBER VALLEY', short: 'Free Flight',
    brief: 'No clock, no orders. Explore the coast, canyon and snow peaks; land whenever you like.',
    start: { x: -900, z: -500, alt: 430, heading: 0.8, speed: 120 },
    wind: { x: 5, z: 0 }, fuel: 100, par: 0, objectives: []
  }
];
export function gradeFor(score, par) {
  if (!par) return '—';
  const r = score / par;
  return r >= 1.5 ? 'S · ACE' : r >= 1.15 ? 'A · SHARP' : r >= 0.85 ? 'B · STEADY' : r >= 0.5 ? 'C · ROUGH' : 'D · LUCKY';
}
