// hud-instruments.js — lit instruments and mission guidance, drawn big enough
// to read at a glance: ALT / SPD / HDG numerals, compass strip, attitude ball,
// throttle-fuel-damage bars, target arrow and the sortie checklist.

import { distanceTo, bearingTo } from './missions.js';

const INK = '#fff6e6', AMBER = '#ffb84d', CYAN = '#9fd8ff', RED = '#ff6b57', GREEN = '#8fe388';

export function drawHud(ctx, state) {
  const { plane, legs, legIndex, score, clock, cameraMode, banner, warnings, phase } = state;
  const W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.clearRect(0, 0, W, H);
  if (phase === 'briefing') return;

  const headingDeg = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
  const altFt = Math.round(plane.y * 3.28);
  const spdKt = Math.round(plane.speed * 1.94);

  panel(ctx, 18, 16, 392, 118);
  ctx.fillStyle = AMBER; ctx.font = '800 17px Verdana'; ctx.textAlign = 'left';
  ctx.fillText('LUMEN VALE COURIER', 36, 44);
  ctx.fillStyle = INK; ctx.font = '800 40px Verdana';
  ctx.fillText(`${altFt}`, 36, 92);
  ctx.fillText(`${spdKt}`, 196, 92);
  ctx.fillText(`${String(Math.round(headingDeg)).padStart(3, '0')}°`, 316, 92);
  ctx.fillStyle = CYAN; ctx.font = '700 15px Verdana';
  ctx.fillText('ALT ft', 36, 116); ctx.fillText('SPD kt', 196, 116); ctx.fillText('HDG', 316, 116);

  // Compass strip across the top centre.
  panel(ctx, W / 2 - 210, 16, 420, 54);
  ctx.save();
  ctx.beginPath(); ctx.rect(W / 2 - 200, 20, 400, 46); ctx.clip();
  ctx.font = '800 20px Verdana'; ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const bearing = Math.round((headingDeg + d) / 15) * 15;
    const x = W / 2 + (bearing - headingDeg) * 3.4;
    const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[((bearing % 360) + 360) % 360]
      || String(((bearing % 360) + 360) % 360);
    ctx.fillStyle = label.length === 1 && 'NESW'.includes(label) ? AMBER : INK;
    ctx.fillText(label, x, 52);
    ctx.fillRect(x - 1, 56, 2, 8);
  }
  ctx.restore();
  ctx.fillStyle = RED;
  ctx.beginPath(); ctx.moveTo(W / 2 - 8, 70); ctx.lineTo(W / 2 + 8, 70); ctx.lineTo(W / 2, 82); ctx.fill();

  // Mission card, top right: current job, distance, checklist.
  const leg = legs[legIndex];
  panel(ctx, W - 412, 16, 394, 284);
  ctx.textAlign = 'left'; ctx.fillStyle = CYAN; ctx.font = '800 15px Verdana';
  ctx.fillText(`SORTIE ${Math.min(legIndex + 1, legs.length)}/${legs.length}   SCORE ${score}`, W - 392, 44);
  if (leg) {
    ctx.fillStyle = INK; ctx.font = '800 23px Verdana';
    wrapText(ctx, leg.label, W - 392, 76, 360, 26);
    ctx.fillStyle = AMBER; ctx.font = '800 26px Verdana';
    ctx.fillText(`${Math.round(distanceTo(plane, leg))} m`, W - 392, 140);
    ctx.fillStyle = '#d9e6f5'; ctx.font = '15px Verdana';
    ctx.fillText(leg.hint, W - 392, 166);
    drawTargetArrow(ctx, W - 84, 112, bearingTo(plane, leg) - headingDeg);
  }
  ctx.textAlign = 'left';
  legs.forEach((l, i) => {
    ctx.fillStyle = i < legIndex ? GREEN : i === legIndex ? AMBER : '#8fa3ba';
    ctx.font = '800 16px Verdana';
    ctx.fillText(`${i < legIndex ? '✓' : i === legIndex ? '▸' : '·'} ${l.label}`, W - 392, 214 + i * 24);
  });

  // Bars bottom-left: throttle, fuel, damage — the sortie's three decisions.
  panel(ctx, 18, H - 178, 340, 160);
  bar(ctx, 38, H - 140, 300, 'THROTTLE', plane.throttle, AMBER);
  bar(ctx, 38, H - 98, 300, 'FUEL', plane.fuel / 100, plane.fuel < 18 ? RED : GREEN);
  bar(ctx, 38, H - 56, 300, 'DAMAGE', plane.damage / 100, plane.damage > 55 ? RED : CYAN);
  ctx.fillStyle = INK; ctx.font = '700 15px Verdana'; ctx.textAlign = 'left';
  ctx.fillText(`GEAR ${plane.gear ? 'DOWN ▾' : 'UP ▴'}   WIND ${plane.wind >= 0 ? '→' : '←'} ${Math.abs(Math.round(plane.wind * 1.94))} kt`, 38, H - 24);

  drawAttitudeBall(ctx, W - 118, H - 112, 76, plane);
  ctx.fillStyle = INK; ctx.font = '700 14px Verdana'; ctx.textAlign = 'center';
  ctx.fillText(cameraMode === 'cockpit' ? 'COCKPIT · C chase' : 'CHASE · C cockpit', W - 118, H - 18);

  // Centre reticle and flight-path marker.
  ctx.strokeStyle = 'rgba(255,246,230,.9)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 17, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W / 2 - 34, H / 2); ctx.lineTo(W / 2 - 20, H / 2);
  ctx.moveTo(W / 2 + 20, H / 2); ctx.lineTo(W / 2 + 34, H / 2); ctx.stroke();

  if (cameraMode === 'cockpit') drawCockpitFrame(ctx, plane, altFt, spdKt, headingDeg);

  // Warnings stack, centre-top, impossible to miss.
  warnings.forEach((text, i) => {
    const blink = Math.floor(clock * 2.4) % 2 === 0;
    ctx.font = '900 30px Verdana'; ctx.textAlign = 'center';
    const w = ctx.measureText(text).width + 44;
    ctx.fillStyle = blink ? 'rgba(150,26,12,.88)' : 'rgba(90,16,8,.88)';
    roundRect(ctx, W / 2 - w / 2, 92 + i * 48, w, 42, 10); ctx.fill();
    ctx.fillStyle = '#ffe9d6'; ctx.fillText(text, W / 2, 124 + i * 48);
  });

  if (banner) {
    ctx.font = '900 30px Verdana'; ctx.textAlign = 'center';
    const w = ctx.measureText(banner).width + 52;
    ctx.fillStyle = 'rgba(13,34,22,.86)';
    roundRect(ctx, W / 2 - w / 2, H - 96, w, 50, 14); ctx.fill();
    ctx.strokeStyle = GREEN; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#eaffea'; ctx.fillText(banner, W / 2, H - 62);
  }
  if (phase === 'paused' || phase === 'ended') {
    ctx.fillStyle = 'rgba(8,14,26,.55)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = INK; ctx.font = '900 54px Verdana'; ctx.textAlign = 'center';
    ctx.fillText(state.endTitle || 'PAUSED', W / 2, H / 2 - 30);
    ctx.font = '700 24px Verdana'; ctx.fillStyle = AMBER;
    ctx.fillText(state.endLine || 'Press P to keep flying', W / 2, H / 2 + 22);
  }
}

// The cockpit: glareshield, six lit gauges and a windscreen frame. Drawn over
// the 3D nose so the panel reads as flown, not pasted.
function drawCockpitFrame(ctx, plane, altFt, spdKt, headingDeg) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.fillStyle = '#1b2434';
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, H - 238); ctx.quadraticCurveTo(W / 2, H - 318, W, H - 238);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#3d4c66'; ctx.lineWidth = 5; ctx.stroke();
  ctx.strokeStyle = 'rgba(20,28,42,.95)'; ctx.lineWidth = 26;
  ctx.beginPath(); ctx.moveTo(38, H - 220); ctx.lineTo(150, 30); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W - 38, H - 220); ctx.lineTo(W - 150, 30); ctx.stroke();
  ctx.fillStyle = '#141c2a';
  roundRect(ctx, W / 2 - 430, H - 252, 860, 226, 22); ctx.fill();
  ctx.strokeStyle = '#46587a'; ctx.lineWidth = 3; ctx.stroke();
  gauge(ctx, W / 2 - 320, H - 140, 82, 'ALT', altFt, (altFt % 1000) / 1000, CYAN);
  drawAttitudeBall(ctx, W / 2 - 108, H - 140, 82, plane);
  gauge(ctx, W / 2 + 108, H - 140, 82, 'SPD kt', spdKt, spdKt / 240, AMBER);
  gauge(ctx, W / 2 + 320, H - 140, 82, 'HDG', Math.round(headingDeg), headingDeg / 360, GREEN);
  ctx.textAlign = 'center'; ctx.fillStyle = plane.fuel < 18 ? RED : GREEN;
  ctx.font = '800 19px Verdana';
  ctx.fillText(`FUEL ${Math.round(plane.fuel)}%`, W / 2 - 320, H - 34);
  ctx.fillStyle = plane.gear ? GREEN : '#8fa3ba';
  ctx.fillText(plane.gear ? '● GEAR DOWN' : '○ GEAR UP', W / 2, H - 34);
  ctx.fillStyle = plane.damage > 55 ? RED : CYAN;
  ctx.fillText(`DAMAGE ${Math.round(plane.damage)}%`, W / 2 + 320, H - 34);
}

function gauge(ctx, cx, cy, r, label, value, frac, colour) {
  ctx.fillStyle = '#0b1220';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5a6f92'; ctx.lineWidth = 4; ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.strokeStyle = '#cfe0f2'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(a) * (r - 13), cy - Math.cos(a) * (r - 13));
    ctx.lineTo(cx + Math.sin(a) * (r - 4), cy - Math.cos(a) * (r - 4));
    ctx.stroke();
  }
  const a = frac * Math.PI * 2;
  ctx.strokeStyle = colour; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.sin(a) * (r - 20), cy - Math.cos(a) * (r - 20)); ctx.stroke();
  ctx.fillStyle = INK; ctx.font = '800 25px Verdana'; ctx.textAlign = 'center';
  ctx.fillText(String(value), cx, cy + 38);
  ctx.fillStyle = CYAN; ctx.font = '700 14px Verdana';
  ctx.fillText(label, cx, cy + 58);
}

function drawAttitudeBall(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll);
  const pitchPx = plane.pitch * r * 1.5;
  ctx.fillStyle = '#3f74a8'; ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#7a5a34'; ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#fff6e6'; ctx.fillRect(-r * 1.6, pitchPx - 2, r * 3.2, 4);
  ctx.restore();
  ctx.strokeStyle = '#5a6f92'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.55, cy); ctx.lineTo(cx - r * 0.18, cy); ctx.lineTo(cx, cy + 9);
  ctx.lineTo(cx + r * 0.18, cy); ctx.lineTo(cx + r * 0.55, cy); ctx.stroke();
}

function drawTargetArrow(ctx, cx, cy, relativeDeg) {
  const a = relativeDeg * Math.PI / 180;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(15, 16); ctx.lineTo(0, 6); ctx.lineTo(-15, 16);
  ctx.closePath(); ctx.fill(); ctx.restore();
  ctx.fillStyle = CYAN; ctx.font = '700 13px Verdana'; ctx.textAlign = 'center';
  ctx.fillText('TARGET', cx, cy + 42);
}

function bar(ctx, x, y, w, label, frac, colour) {
  ctx.fillStyle = CYAN; ctx.font = '800 14px Verdana'; ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 6);
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  roundRect(ctx, x, y, w, 15, 7); ctx.fill();
  ctx.fillStyle = colour;
  roundRect(ctx, x, y, Math.max(8, w * Math.min(1, Math.max(0, frac))), 15, 7); ctx.fill();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,18,32,.78)';
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(159,216,255,.45)'; ctx.lineWidth = 2; ctx.stroke();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxWidth && line) {
      ctx.fillText(line, x, yy); line = word; yy += lineHeight;
    } else line = line ? `${line} ${word}` : word;
  }
  ctx.fillText(line, x, yy);
}
