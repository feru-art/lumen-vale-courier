// flight-model.js — throttle, stall, banked turns, crosswind, fuel and damage.
// Arcade-honest: speed is earned with throttle and altitude, turns cost speed,
// and flying slowly with the nose up ends in a stall horn and a dropped wing.

import { terrainHeight, isOverRunway, WORLD } from './terrain-world.js';

export function newAircraft() {
  return {
    x: 40, y: 265, z: 760,
    heading: 0, pitch: 0.02, roll: 0,
    speed: 62, throttle: 0.62,
    fuel: 100, damage: 0, gear: false, flaps: false,
    verticalSpeed: 0, stalled: false, onGround: false,
    propAngle: 0, wind: 0,
  };
}

export const LIMITS = { stallSpeed: 30, maxSpeed: 118, ceiling: 950 };

export function stepFlight(plane, input, dt, clock) {
  const events = [];
  plane.wind = Math.sin(clock * 0.23) * 2.6 + Math.sin(clock * 0.071 + 2) * 2.0;

  if (input.throttleUp) plane.throttle = Math.min(1, plane.throttle + dt * 0.55);
  if (input.throttleDown) plane.throttle = Math.max(0, plane.throttle - dt * 0.55);
  if (plane.fuel <= 0) plane.throttle = 0;

  const rollTarget = input.roll * 0.95;
  plane.roll += (rollTarget - plane.roll) * Math.min(1, dt * 3.2);
  const pitchRate = input.pitch * 0.36 * Math.min(1, plane.speed / 55);
  plane.pitch = clamp(plane.pitch + pitchRate * dt, -0.44, 0.42);
  if (Math.abs(input.pitch) < 0.05) plane.pitch *= Math.pow(0.35, dt); // settle to level

  // Banked turn: heading follows the bank, harder at low speed, plus wind drift.
  plane.heading += Math.sin(plane.roll) * dt * (26 / Math.max(24, plane.speed)) * 1.55;

  const thrust = plane.throttle * (input.boost && plane.fuel > 0 ? 58 : 46);
  const drag = plane.speed * 0.34 + Math.abs(plane.roll) * 7 + (plane.gear ? 4 : 0)
    + (input.brake ? 26 : 0);
  const gravityAlongPath = Math.sin(plane.pitch) * 30;
  plane.speed = clamp(plane.speed + (thrust - drag - gravityAlongPath) * dt, 0, LIMITS.maxSpeed);

  plane.stalled = plane.speed < LIMITS.stallSpeed && !plane.onGround;
  if (plane.stalled) {
    plane.pitch = Math.max(-0.5, plane.pitch - dt * 0.7); // nose drops
    plane.roll += Math.sin(clock * 9) * dt * 0.35;          // wing rock
    events.push('stall');
  }

  const burn = (0.35 + plane.throttle * 1.15 + (input.boost ? 0.8 : 0)) * dt;
  plane.fuel = Math.max(0, plane.fuel - burn);
  if (plane.fuel > 0 && plane.fuel < 18) events.push('low-fuel');

  const cp = Math.cos(plane.pitch);
  const vx = Math.sin(plane.heading) * cp * plane.speed + plane.wind;
  const vz = -Math.cos(plane.heading) * cp * plane.speed;
  const vy = Math.sin(plane.pitch) * plane.speed
    - (plane.stalled ? 16 : Math.max(0, 34 - plane.speed) * 0.35);
  plane.x += vx * dt;
  plane.z += vz * dt;
  plane.y += vy * dt;
  plane.verticalSpeed = vy;
  plane.propAngle += dt * (6 + plane.throttle * 46);
  plane.y = Math.min(plane.y, LIMITS.ceiling);
  plane.x = clamp(plane.x, -WORLD.half + 80, WORLD.half - 80);
  plane.z = clamp(plane.z, -WORLD.half + 80, WORLD.half - 80);

  const ground = terrainHeight(plane.x, plane.z);
  plane.onGround = false;
  if (plane.y <= ground + 3.2) {
    const gentle = vy > -13 && Math.abs(plane.roll) < 0.32 && plane.pitch > -0.20;
    if (isOverRunway(plane.x, plane.z) && plane.gear && gentle && plane.speed < 84) {
      plane.y = ground + 3.2;
      plane.onGround = true;
      plane.pitch *= 0.8;
      plane.roll *= 0.8;
      plane.speed = Math.max(0, plane.speed - dt * (input.brake ? 30 : 11));
      events.push(plane.speed < 6 ? 'landed-stopped' : 'rolling');
    } else if (gentle && plane.speed < 46 && vy > -6) {
      plane.y = ground + 3.2;
      plane.onGround = true;
      plane.damage = Math.min(100, plane.damage + 14);
      plane.speed = Math.max(0, plane.speed - dt * 22);
      events.push('rough-field-landing');
    } else {
      plane.damage = 100;
      events.push('crashed');
    }
  }
  return events;
}

export function landingGrade(plane) {
  const sink = Math.abs(Math.min(0, plane.verticalSpeed));
  if (plane.damage >= 60) return 'BENT BUT HOME';
  if (sink < 2.2 && Math.abs(plane.roll) < 0.06) return 'GREASED IT';
  if (sink < 4.5) return 'FIRM AND FAIR';
  return 'ARRIVED, EVENTUALLY';
}

function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
