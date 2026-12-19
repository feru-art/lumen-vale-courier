// main-game.js — sortie flow: briefing, four legs, scoring, endings, and the
// deterministic screenshot poses (?shot=cover|cockpit|mission|landing) that
// freeze real gameplay states for the entry's screenshots.

import { newAircraft, stepFlight, landingGrade } from './flight-model.js';
import { sortiePlan, newCrate, stepCrate, crateScore, distanceTo } from './missions.js';
import { createInput } from './input-controls.js';
import { createRenderer } from './renderer-webgl.js';
import { drawHud } from './hud-instruments.js';
import { createAudio } from './audio-engine.js';

const glCanvas = document.getElementById('gl');
const hudCanvas = document.getElementById('hud');
const briefing = document.getElementById('briefing');
const hudCtx = hudCanvas.getContext('2d');
const renderer = createRenderer(glCanvas);
const input = createInput(glCanvas);
const audio = createAudio();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const state = {
  plane: newAircraft(),
  legs: sortiePlan(),
  legIndex: 0,
  crate: null,
  crateDropped: false,
  score: 0,
  clock: 0,
  cameraMode: 'chase',
  phase: shot ? 'flying' : 'briefing',
  banner: '',
  bannerUntil: 0,
  warnings: [],
  endTitle: '',
  endLine: '',
  stallHornAt: 0,
};

function say(text, seconds = 3.2) {
  state.banner = text;
  state.bannerUntil = state.clock + seconds;
}

function startSortie() {
  state.plane = newAircraft();
  state.legs = sortiePlan();
  state.legIndex = 0;
  state.crate = null;
  state.crateDropped = false;
  state.score = 0;
  state.phase = 'flying';
  state.endTitle = '';
  briefing.classList.add('hidden');
  audio.unlock();
  say('THREAD THE DAWN RING');
}

document.getElementById('fly').addEventListener('click', startSortie);
addEventListener('keydown', () => audio.unlock(), { once: true });

function completeLeg(points, note) {
  state.score += points;
  state.legIndex += 1;
  audio.chime();
  const next = state.legs[state.legIndex];
  say(next ? `${note}  +${points} — NEXT: ${next.label}` : `${note}  +${points}`, 4);
}

function endSortie(title, line) {
  state.phase = 'ended';
  state.endTitle = title;
  state.endLine = line;
  audio.thud();
}

function update(dt) {
  const intent = input.read();
  if (state.phase === 'briefing') {
    if (intent.confirm) startSortie();
    return;
  }
  if (intent.toggleMute) audio.toggleMute();
  if (intent.toggleCamera) {
    state.cameraMode = state.cameraMode === 'chase' ? 'cockpit' : 'chase';
  }
  if (state.phase === 'ended') {
    if (intent.restart || intent.confirm) startSortie();
    return;
  }
  if (intent.togglePause) {
    state.phase = state.phase === 'paused' ? 'flying' : 'paused';
  }
  if (state.phase === 'paused') return;

  if (intent.toggleGear) {
    state.plane.gear = !state.plane.gear;
    say(state.plane.gear ? 'GEAR DOWN' : 'GEAR UP', 1.6);
  }
  const leg = state.legs[state.legIndex];
  if (intent.dropCargo && leg && leg.kind === 'cargo' && !state.crateDropped) {
    state.crate = newCrate(state.plane);
    state.crateDropped = true;
    say('CARGO AWAY', 2);
  }

  const events = stepFlight(state.plane, intent, dt, state.clock);
  audio.setEngine(state.plane.throttle, state.plane.speed);
  state.warnings = [];
  if (events.includes('stall')) {
    state.warnings.push('⚠ STALL — NOSE DOWN, POWER UP');
    if (state.clock - state.stallHornAt > 0.7) { audio.stallHorn(); state.stallHornAt = state.clock; }
  }
  if (events.includes('low-fuel')) state.warnings.push('⚠ LOW FUEL');
  if (state.plane.damage > 55) state.warnings.push('⚠ AIRFRAME DAMAGE');
  if (events.includes('crashed')) {
    endSortie('CRASHED IN THE VALE',
      `Score ${state.score} · the courier walks home · press T to fly again`);
    return;
  }
  if (events.includes('rough-field-landing')) {
    endSortie('DOWN IN A FIELD',
      `Score ${state.score} · bent gear, whole pilot · press T to fly again`);
    return;
  }

  if (state.crate) {
    stepCrate(state.crate, state.plane.wind, dt);
    if (state.crate.landed && !state.crate.scored && leg && leg.kind === 'cargo') {
      state.crate.scored = true;
      const result = crateScore(state.crate, leg);
      completeLeg(result.points, result.note);
    }
  }
  const current = state.legs[state.legIndex];
  if (current && current.kind === 'ring' && distanceTo(state.plane, current) < current.radius) {
    completeLeg(current.pay, 'THROUGH THE RING');
  }
  if (events.includes('landed-stopped')) {
    const bonus = Math.round(state.plane.fuel * 4);
    if (state.legIndex >= state.legs.length - 1) {
      state.score += state.legs[state.legs.length - 1].pay + bonus;
      state.legIndex = state.legs.length;
      endSortie(`HOME — ${landingGrade(state.plane)}`,
        `Final score ${state.score} (fuel bonus +${bonus}) · press T to fly again`);
    } else {
      endSortie('LANDED EARLY',
        `Score ${state.score} · the sortie was unfinished · press T to fly again`);
    }
  }
  if (state.clock > state.bannerUntil) state.banner = '';
}

// Screenshot poses: real states of the real game, held still for the camera.
function poseForShot(name) {
  const p = state.plane;
  briefing.classList.add('hidden');
  state.phase = 'flying';
  if (name === 'cover') {
    Object.assign(p, { x: -58, y: 248, z: -105, heading: 0.14, pitch: 0.05, roll: -0.20,
      speed: 71, throttle: 0.74, fuel: 86, gear: false, propAngle: 0.7 });
    state.legIndex = 0; state.score = 0;
    say('THREAD THE DAWN RING', 999);
  } else if (name === 'cockpit') {
    Object.assign(p, { x: 12, y: 252, z: -190, heading: -0.03, pitch: 0.03, roll: 0.16,
      speed: 68, throttle: 0.7, fuel: 79, gear: false, propAngle: 0.4 });
    state.cameraMode = 'cockpit';
    state.legIndex = 0; state.score = 300;
  } else if (name === 'mission') {
    Object.assign(p, { x: -360, y: 275, z: -880, heading: -0.20, pitch: -0.03, roll: 0.24,
      speed: 54, throttle: 0.52, fuel: 61, gear: false, propAngle: 1.1 });
    state.legIndex = 1; state.score = 300;
    state.crate = { x: -412, y: 150, z: -1085, vx: 0, vz: 0, vy: -14, landed: false, scored: false };
    state.crateDropped = true;
    say('CARGO AWAY', 999);
  } else if (name === 'landing') {
    Object.assign(p, { x: 286, y: 118, z: 1510, heading: 0.02, pitch: -0.07, roll: 0.05,
      speed: 47, throttle: 0.34, fuel: 14, damage: 22, gear: true, propAngle: 0.2 });
    state.legIndex = 3; state.score = 1250;
    state.warnings = ['⚠ LOW FUEL'];
    say('FINAL APPROACH — RUNWAY 36', 999);
  }
  p.wind = 4;
}

if (shot) poseForShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) {
    state.clock += dt;
    update(dt);
  } else {
    state.clock = 12.5; // held dawn moment; banner and warnings stay lit
  }
  renderer.render(state);
  drawHud(hudCtx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
