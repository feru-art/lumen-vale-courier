// terrain-world.js — the dawn valley: river, ridges, town, runway and height queries.
// One analytic height field drives both the mesh and every collision/landing check,
// so what the pilot sees is exactly what the aeroplane can hit.

export const WORLD = {
  half: 2600,
  runway: { x: 300, z: 980, length: 620, width: 46, headingDeg: 0 },
  town: { x: -560, z: -260 },
  cargoZone: { x: -430, z: -1180, radius: 95 },
};

const PEAKS = [
  [-1500, -1500, 620, 700], [1550, -1250, 700, 760], [-1750, 350, 560, 680],
  [1750, 500, 640, 720], [-900, -2150, 540, 640], [950, -2200, 600, 700],
  [0, -2450, 520, 760], [-2100, -700, 520, 620], [2150, -450, 560, 660],
];

export function riverCenterX(z) {
  return 210 * Math.sin(z * 0.00145) + 70 * Math.sin(z * 0.00041 + 1.7);
}

function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function terrainHeight(x, z) {
  const riverD = Math.abs(x - riverCenterX(z));
  let h = 14
    + 9 * Math.sin(x * 0.004 + z * 0.0021)
    + 7 * Math.cos(z * 0.005 - x * 0.0016)
    + 4 * Math.sin((x + z) * 0.011);
  // Valley walls rise away from the river; the floor stays flyable and landable-ish.
  const wall = Math.max(0, riverD - 430);
  h += Math.pow(wall, 1.32) * 0.010;
  for (const [px, pz, ph, pr] of PEAKS) {
    const d2 = (x - px) * (x - px) + (z - pz) * (z - pz);
    h += ph * Math.exp(-d2 / (pr * pr));
  }
  // Carve the river channel.
  h -= 16 * Math.exp(-(riverD * riverD) / (58 * 58));
  // Flatten the airfield bench and the cargo meadow so landings read fairly.
  const rw = WORLD.runway;
  const bench = smoothstep(430, 190, Math.hypot(x - rw.x, (z - rw.z) * 0.62));
  h = h * (1 - bench) + 26 * bench;
  const cz = WORLD.cargoZone;
  const meadow = smoothstep(300, 130, Math.hypot(x - cz.x, z - cz.z));
  h = h * (1 - meadow) + 30 * meadow;
  const tw = WORLD.town;
  const townFlat = smoothstep(420, 220, Math.hypot(x - tw.x, z - tw.z));
  h = h * (1 - townFlat) + 34 * townFlat;
  return h;
}

export function isOverRunway(x, z) {
  const rw = WORLD.runway;
  return Math.abs(x - rw.x) < rw.width / 2 + 6 && Math.abs(z - rw.z) < rw.length / 2;
}

export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Vertex colour by altitude, slope and distance to the river: meadow, forest,
// rock, snow, sand banks and blue water, all in one dawn palette.
export function terrainColor(x, z, h, slope) {
  const riverD = Math.abs(x - riverCenterX(z));
  if (riverD < 46 && h < 24) return [0.16, 0.42, 0.62];           // river water
  if (riverD < 72 && h < 30) return [0.76, 0.66, 0.45];           // sand bank
  if (h > 520) return [0.93, 0.94, 0.97];                          // snow cap
  if (h > 380 || slope > 1.05) return [0.52, 0.46, 0.42];          // bare rock
  if (h > 170) return [0.26, 0.44, 0.31];                          // pine slopes
  if (h > 70) return [0.32, 0.52, 0.30];                           // high pasture
  const patch = Math.sin(x * 0.021) * Math.cos(z * 0.017);
  return patch > 0.25 ? [0.55, 0.62, 0.28] : [0.38, 0.60, 0.30];  // fields / meadow
}
