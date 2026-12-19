// missions.js — one sortie, four different jobs: ring, cargo drop, low gate, landing.
// Each leg names its goal, its marker and its pay, so the HUD always answers
// "where next, how far, and what is it worth?".

import { WORLD, terrainHeight } from './terrain-world.js';

export function sortiePlan() {
  return [
    { kind: 'ring', label: 'THREAD THE DAWN RING', pay: 300,
      x: 30, y: 235, z: -420, radius: 46,
      hint: 'Line up early — bank costs speed.' },
    { kind: 'cargo', label: 'DROP CARGO ON THE MEADOW', pay: 450,
      x: WORLD.cargoZone.x, y: terrainHeight(WORLD.cargoZone.x, WORLD.cargoZone.z),
      z: WORLD.cargoZone.z, radius: WORLD.cargoZone.radius,
      hint: 'Press B over the meadow — low & slow drops truer.' },
    { kind: 'ring', label: 'SKIM THE LOW GATE', pay: 400,
      x: 520, y: 150, z: -1620, radius: 40,
      hint: 'A low gate by the ridge — mind the crosswind.' },
    { kind: 'land', label: 'LAND ON RUNWAY 36', pay: 600,
      x: WORLD.runway.x, y: 30, z: WORLD.runway.z, radius: 320,
      hint: 'Gear down (G), brake with Space, flare gently.' },
  ];
}

export function distanceTo(plane, leg) {
  return Math.hypot(plane.x - leg.x, plane.y - leg.y, plane.z - leg.z);
}

export function bearingTo(plane, leg) {
  const deg = Math.atan2(leg.x - plane.x, -(leg.z - plane.z)) * 180 / Math.PI;
  return (deg + 360) % 360;
}

// A dropped crate falls with a parachute drag and a push from the same wind
// the pilot feels, so the drop is a judgement, not a button press.
export function newCrate(plane) {
  return {
    x: plane.x, y: plane.y - 4, z: plane.z,
    vx: Math.sin(plane.heading) * plane.speed * 0.55,
    vz: -Math.cos(plane.heading) * plane.speed * 0.55,
    vy: 0, landed: false, scored: false,
  };
}

export function stepCrate(crate, wind, dt) {
  if (crate.landed) return;
  crate.vy = Math.max(-17, crate.vy - 22 * dt);
  crate.vx += (wind - crate.vx) * dt * 0.5;
  crate.x += crate.vx * dt;
  crate.z += crate.vz * dt;
  crate.y += crate.vy * dt;
  const ground = terrainHeight(crate.x, crate.z);
  if (crate.y <= ground + 2) { crate.y = ground + 2; crate.landed = true; }
}

export function crateScore(crate, leg) {
  const d = Math.hypot(crate.x - leg.x, crate.z - leg.z);
  if (d < leg.radius * 0.4) return { points: leg.pay, note: 'CARGO ON THE MARK' };
  if (d < leg.radius) return { points: Math.round(leg.pay * 0.65), note: 'CARGO IN THE MEADOW' };
  if (d < leg.radius * 1.8) return { points: Math.round(leg.pay * 0.25), note: 'CARGO CLOSE ENOUGH' };
  return { points: 0, note: 'CARGO LOST IN THE VALE' };
}
