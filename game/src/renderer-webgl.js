// renderer-webgl.js — a small hand-built WebGL renderer: dawn fog, flat-shaded
// valley mesh, pine forest, lit runway, glowing rings and a built-up aeroplane.
// No library: every triangle below is placed by this file.

import { WORLD, terrainHeight, terrainColor, seededRandom } from './terrain-world.js';

const VERT = `
attribute vec3 aPos; attribute vec3 aCol;
uniform mat4 uMvp; varying vec3 vCol; varying float vDist;
void main(){ vec4 p = uMvp * vec4(aPos,1.0); gl_Position = p;
  vCol = aCol; vDist = p.w; }`;
const FRAG = `
precision mediump float; varying vec3 vCol; varying float vDist;
void main(){ float f = clamp((vDist - 700.0) / 3400.0, 0.0, 0.82);
  vec3 fog = vec3(0.86, 0.70, 0.54);
  gl_FragColor = vec4(mix(vCol, fog, f), 1.0); }`;

class MeshBuilder {
  constructor() { this.data = []; }
  tri(a, b, c, col, shade = 1) {
    for (const p of [a, b, c]) {
      this.data.push(p[0], p[1], p[2],
        Math.min(1, col[0] * shade), Math.min(1, col[1] * shade), Math.min(1, col[2] * shade));
    }
  }
  quad(a, b, c, d, col, shade = 1) { this.tri(a, b, c, col, shade); this.tri(a, c, d, col, shade); }
  box(cx, cy, cz, sx, sy, sz, col, yaw = 0) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const corner = (dx, dy, dz) => [cx + dx * c + dz * s, cy + dy, cz - dx * s + dz * c];
    const x = sx / 2, y = sy / 2, z = sz / 2;
    const p = [
      corner(-x, -y, -z), corner(x, -y, -z), corner(x, y, -z), corner(-x, y, -z),
      corner(-x, -y, z), corner(x, -y, z), corner(x, y, z), corner(-x, y, z),
    ];
    this.quad(p[3], p[2], p[6], p[7], col, 1.12);       // top, dawn-lit
    this.quad(p[0], p[4], p[5], p[1], col, 0.55);       // belly
    this.quad(p[0], p[1], p[2], p[3], col, 0.88);
    this.quad(p[5], p[4], p[7], p[6], col, 0.72);
    this.quad(p[1], p[5], p[6], p[2], col, 0.98);
    this.quad(p[4], p[0], p[3], p[7], col, 0.66);
  }
  cone(cx, cy, cz, r, h, col, seg = 7) {
    const apex = [cx, cy + h, cz];
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const shade = 0.72 + 0.4 * Math.max(0, Math.cos(a0 - 0.8));
      this.tri([cx + Math.cos(a0) * r, cy, cz + Math.sin(a0) * r],
        [cx + Math.cos(a1) * r, cy, cz + Math.sin(a1) * r], apex, col, shade);
    }
  }
  build(gl) {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.data), gl.STATIC_DRAW);
    return { buf, count: this.data.length / 6 };
  }
}

function buildValleyMesh(gl) {
  const b = new MeshBuilder();
  const N = 132, half = WORLD.half, step = (half * 2) / N;
  const heights = [];
  for (let j = 0; j <= N; j++) {
    heights.push([]);
    for (let i = 0; i <= N; i++) {
      heights[j].push(terrainHeight(-half + i * step, -half + j * step));
    }
  }
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x0 = -half + i * step, z0 = -half + j * step;
      const x1 = x0 + step, z1 = z0 + step;
      const h00 = heights[j][i], h10 = heights[j][i + 1];
      const h01 = heights[j + 1][i], h11 = heights[j + 1][i + 1];
      const slope = Math.max(Math.abs(h10 - h00), Math.abs(h01 - h00)) / step;
      const col = terrainColor(x0 + step / 2, z0 + step / 2, (h00 + h11) / 2, slope);
      const shade = 0.82 + Math.min(0.35, Math.max(-0.25, (h10 - h00) / step * 0.22));
      b.quad([x0, h00, z0], [x1, h10, z0], [x1, h11, z1], [x0, h01, z1], col, shade);
    }
  }
  const rnd = seededRandom(20261219);
  // Pine forest on the slopes, kept off the river, runway and meadow.
  for (let n = 0; n < 900; n++) {
    const x = (rnd() * 2 - 1) * 2350, z = (rnd() * 2 - 1) * 2350;
    const h = terrainHeight(x, z);
    if (h < 42 || h > 330) continue;
    if (Math.hypot(x - WORLD.runway.x, z - WORLD.runway.z) < 430) continue;
    if (Math.hypot(x - WORLD.cargoZone.x, z - WORLD.cargoZone.z) < 210) continue;
    if (Math.hypot(x - WORLD.town.x, z - WORLD.town.z) < 300) continue;
    const s = 0.8 + rnd() * 0.9;
    b.box(x, h + 4 * s, z, 2.2 * s, 9 * s, 2.2 * s, [0.32, 0.22, 0.14]);
    b.cone(x, h + 7 * s, z, 8.5 * s, 26 * s, [0.13, 0.34, 0.20]);
    b.cone(x, h + 19 * s, z, 6 * s, 19 * s, [0.16, 0.40, 0.23]);
  }
  // Town: cream walls, terracotta roofs, a church spire — recognisable from the air.
  for (let n = 0; n < 74; n++) {
    const x = WORLD.town.x + (rnd() * 2 - 1) * 260;
    const z = WORLD.town.z + (rnd() * 2 - 1) * 210;
    const h = terrainHeight(x, z);
    const w = 20 + rnd() * 26, d = 18 + rnd() * 24, ht = 13 + rnd() * 20;
    const wall = rnd() > 0.5 ? [0.92, 0.85, 0.70] : [0.85, 0.72, 0.58];
    b.box(x, h + ht / 2, z, w, ht, d, wall, (rnd() - 0.5) * 0.5);
    b.cone(x, h + ht, z, Math.max(w, d) * 0.62, 11 + rnd() * 8, [0.72, 0.34, 0.22], 4);
  }
  const tx = WORLD.town.x, tz = WORLD.town.z, th = terrainHeight(tx, tz);
  b.box(tx, th + 34, tz, 22, 68, 22, [0.94, 0.90, 0.80]);
  b.cone(tx, th + 68, tz, 17, 44, [0.30, 0.42, 0.55], 4);
  // Runway 36: dark strip, centreline dashes, threshold bars, amber edge lights.
  const rw = WORLD.runway, ry = terrainHeight(rw.x, rw.z) + 1.2;
  b.quad([rw.x - rw.width / 2, ry, rw.z - rw.length / 2], [rw.x + rw.width / 2, ry, rw.z - rw.length / 2],
    [rw.x + rw.width / 2, ry, rw.z + rw.length / 2], [rw.x - rw.width / 2, ry, rw.z + rw.length / 2],
    [0.16, 0.17, 0.20]);
  for (let z = rw.z - rw.length / 2 + 40; z < rw.z + rw.length / 2 - 30; z += 62) {
    b.quad([rw.x - 2, ry + 0.4, z], [rw.x + 2, ry + 0.4, z],
      [rw.x + 2, ry + 0.4, z + 30], [rw.x - 2, ry + 0.4, z + 30], [0.96, 0.95, 0.90]);
  }
  for (let i = -2; i <= 2; i++) {
    b.quad([rw.x + i * 8 - 2.4, ry + 0.4, rw.z + rw.length / 2 - 44],
      [rw.x + i * 8 + 2.4, ry + 0.4, rw.z + rw.length / 2 - 44],
      [rw.x + i * 8 + 2.4, ry + 0.4, rw.z + rw.length / 2 - 8],
      [rw.x + i * 8 - 2.4, ry + 0.4, rw.z + rw.length / 2 - 8], [0.96, 0.95, 0.90]);
  }
  for (let z = rw.z - rw.length / 2; z <= rw.z + rw.length / 2; z += 52) {
    b.box(rw.x - rw.width / 2 - 5, ry + 2, z, 3.4, 4, 3.4, [1.0, 0.72, 0.25]);
    b.box(rw.x + rw.width / 2 + 5, ry + 2, z, 3.4, 4, 3.4, [1.0, 0.72, 0.25]);
  }
  b.box(rw.x + 90, ry + 13, rw.z + 130, 64, 26, 44, [0.55, 0.36, 0.24]);   // hangar
  b.cone(rw.x + 90, ry + 26, rw.z + 130, 40, 18, [0.40, 0.26, 0.18], 4);
  // Cargo meadow target: concentric lit rings on the grass.
  const cz = WORLD.cargoZone, cy = terrainHeight(cz.x, cz.z) + 1.4;
  for (const [r, col] of [[92, [0.95, 0.55, 0.18]], [62, [0.97, 0.93, 0.85]], [34, [0.85, 0.25, 0.18]]]) {
    for (let i = 0; i < 36; i++) {
      const a0 = (i / 36) * Math.PI * 2, a1 = ((i + 1) / 36) * Math.PI * 2;
      b.quad([cz.x + Math.cos(a0) * r, cy, cz.z + Math.sin(a0) * r],
        [cz.x + Math.cos(a1) * r, cy, cz.z + Math.sin(a1) * r],
        [cz.x + Math.cos(a1) * (r - 13), cy, cz.z + Math.sin(a1) * (r - 13)],
        [cz.x + Math.cos(a0) * (r - 13), cy, cz.z + Math.sin(a0) * (r - 13)], col);
    }
  }
  // Dawn clouds: soft stacked slabs drifting over the ridges.
  for (let n = 0; n < 26; n++) {
    const x = (rnd() * 2 - 1) * 2300, z = (rnd() * 2 - 1) * 2300, y = 860 + rnd() * 280;
    const w = 150 + rnd() * 240;
    b.box(x, y, z, w, 10 + rnd() * 8, w * 0.36, [0.99, 0.93, 0.88]);
    b.box(x + w * 0.22, y + 10, z + 18, w * 0.55, 10, w * 0.30, [1.0, 0.97, 0.93]);
  }
  return b.build(gl);
}

// The courier aeroplane, nose toward -Z: tapered fuselage, high wing with
// orange tips, glass canopy, tail feathers, spinning prop, gear when down.
function buildAircraftMesh(gl, gearDown, propAngle) {
  const b = new MeshBuilder();
  const cream = [0.96, 0.90, 0.78], orange = [0.95, 0.48, 0.14];
  const teal = [0.10, 0.45, 0.52], dark = [0.16, 0.18, 0.22];
  b.box(0, 0, 1.5, 3.4, 3.6, 13, cream);                    // fuselage
  b.box(0, 0.3, -6.4, 2.7, 2.9, 3.4, orange);               // engine cowling
  b.box(0, 1.9, -1.2, 2.6, 1.9, 5.2, [0.35, 0.62, 0.78]);   // canopy glass
  b.box(0, 2.15, 0.9, 17.5, 0.55, 3.6, cream);              // main wing
  b.box(-8.1, 2.15, 0.9, 1.6, 0.6, 3.6, orange);
  b.box(8.1, 2.15, 0.9, 1.6, 0.6, 3.6, orange);
  b.box(-4.6, 2.5, 0.9, 3.4, 0.3, 3.0, teal);               // wing panels
  b.box(4.6, 2.5, 0.9, 3.4, 0.3, 3.0, teal);
  b.box(0, 0.9, 8.2, 6.4, 0.45, 2.4, orange);                // tailplane
  b.box(0, 2.4, 8.4, 0.45, 3.6, 2.6, orange);                // fin
  b.box(0, 2.4, 8.4, 0.6, 1.4, 1.2, teal);
  b.box(-1.85, 0, 2.2, 0.25, 1.1, 8.5, teal);                // cheatlines
  b.box(1.85, 0, 2.2, 0.25, 1.1, 8.5, teal);
  const pa = propAngle;
  for (const s of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    const dx = Math.cos(pa + s), dy = Math.sin(pa + s);
    const px = -dy * 0.42, py = dx * 0.42;
    b.quad([px, 0.3 + py, -8.4], [-px, 0.3 - py, -8.4],
      [dx * 4.8 - px, 0.3 + dy * 4.8 - py, -8.4], [dx * 4.8 + px, 0.3 + dy * 4.8 + py, -8.4], dark);
  }
  b.cone(0, -0.6, -9.6, 0.9, 1.8, orange, 8);                // spinner (approx)
  if (gearDown) {
    b.box(-2.4, -3.1, -1.5, 0.5, 3.2, 0.5, dark);
    b.box(2.4, -3.1, -1.5, 0.5, 3.2, 0.5, dark);
    b.box(-2.4, -4.9, -1.5, 1.1, 1.7, 1.7, dark);
    b.box(2.4, -4.9, -1.5, 1.1, 1.7, 1.7, dark);
    b.box(0, -2.6, 7.6, 0.45, 2.2, 0.45, dark);
    b.box(0, -3.9, 7.6, 0.9, 1.3, 1.3, dark);
  }
  return b.build(gl);
}

function buildRingMesh(gl, leg, active, clock) {
  const b = new MeshBuilder();
  const seg = 40, tube = active ? 3.2 : 2.0;
  const col = active ? [1.0, 0.62, 0.12] : [0.55, 0.75, 0.85];
  const pulse = active ? 1 + Math.sin(clock * 4) * 0.03 : 1;
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    const p = (a, r) => [leg.x + Math.cos(a) * r * pulse, leg.y + Math.sin(a) * r * pulse, leg.z];
    const shade = 0.8 + 0.35 * Math.max(0, Math.sin(a0));
    b.quad(p(a0, leg.radius - tube), p(a1, leg.radius - tube),
      p(a1, leg.radius + tube), p(a0, leg.radius + tube), col, shade);
    if (i % 5 === 0) { // beacon studs around the ring
      const q = p(a0, leg.radius);
      b.box(q[0], q[1], q[2], 3.4, 3.4, 3.4, [1, 0.92, 0.55]);
    }
  }
  return b.build(gl);
}

function buildCrateMesh(gl, crate) {
  const b = new MeshBuilder();
  b.box(crate.x, crate.y, crate.z, 4.6, 4.6, 4.6, [0.62, 0.44, 0.26]);
  b.box(crate.x, crate.y + 2.5, crate.z, 5.0, 0.7, 5.0, [0.95, 0.48, 0.14]);
  if (!crate.landed) b.cone(crate.x, crate.y + 9, crate.z, 8.5, 5, [0.95, 0.55, 0.16], 10);
  return b.build(gl);
}

// --- minimal mat4 helpers (column-major, like WebGL expects) ---
function perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
  return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0];
}
function multiply(a, b) {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
    for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}
function lookAt(eye, center, up) {
  const z = norm(sub(eye, center)), x = norm(cross(up, z)), y = cross(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
    -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
}
function modelMatrix(px, py, pz, heading, pitch, roll) {
  const cy = Math.cos(-heading), sy = Math.sin(-heading);
  const cx = Math.cos(pitch), sx = Math.sin(pitch);
  const cz = Math.cos(roll), sz = Math.sin(roll);
  const ry = [cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, 0, 0, 0, 1];
  const rx = [1, 0, 0, 0, 0, cx, sx, 0, 0, -sx, cx, 0, 0, 0, 0, 1];
  const rz = [cz, sz, 0, 0, -sz, cz, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const t = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, px, py, pz, 1];
  return multiply(t, multiply(ry, multiply(rx, rz)));
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
  if (!gl) throw new Error('WebGL unavailable');
  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh);
    return sh;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  const aCol = gl.getAttribLocation(prog, 'aCol');
  const uMvp = gl.getUniformLocation(prog, 'uMvp');
  gl.enable(gl.DEPTH_TEST);
  const valley = buildValleyMesh(gl);

  function drawMesh(mesh, mvp) {
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
    gl.enableVertexAttribArray(aPos);
    gl.enableVertexAttribArray(aCol);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(aCol, 3, gl.FLOAT, false, 24, 12);
    gl.uniformMatrix4fv(uMvp, false, mvp);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  }

  return {
    render(state) {
      const { plane, legs, legIndex, crate, cameraMode, clock } = state;
      const w = canvas.width, h = canvas.height;
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const proj = perspective(1.12, w / h, 0.5, 9000);
      const fwd = [Math.sin(plane.heading) * Math.cos(plane.pitch),
        Math.sin(plane.pitch), -Math.cos(plane.heading) * Math.cos(plane.pitch)];
      const right = [Math.cos(plane.heading), 0, Math.sin(plane.heading)];
      let eye, center, up;
      if (cameraMode === 'cockpit') {
        eye = [plane.x + fwd[0] * 2, plane.y + 3.4, plane.z + fwd[2] * 2];
        center = [eye[0] + fwd[0] * 100, eye[1] + fwd[1] * 100 - 4, eye[2] + fwd[2] * 100];
        up = [-Math.sin(plane.roll) * right[0], Math.cos(plane.roll), -Math.sin(plane.roll) * right[2]];
      } else {
        const back = 40, lift = 12;
        eye = [plane.x - fwd[0] * back + right[0] * Math.sin(plane.roll) * -8,
          plane.y - fwd[1] * back + lift, plane.z - fwd[2] * back + right[2] * Math.sin(plane.roll) * -8];
        center = [plane.x + fwd[0] * 70, plane.y + fwd[1] * 70 + 1, plane.z + fwd[2] * 70];
        up = [0, 1, 0];
      }
      const view = lookAt(eye, center, up);
      const vp = multiply(proj, view);
      drawMesh(valley, vp);
      legs.forEach((leg, i) => {
        if (leg.kind === 'ring' && i >= legIndex) {
          const mesh = buildRingMesh(gl, leg, i === legIndex, clock);
          drawMesh(mesh, vp);
          gl.deleteBuffer(mesh.buf);
        }
      });
      if (crate) {
        const mesh = buildCrateMesh(gl, crate);
        drawMesh(mesh, vp);
        gl.deleteBuffer(mesh.buf);
      }
      if (cameraMode !== 'cockpit') {
        const planeMesh = buildAircraftMesh(gl, plane.gear, plane.propAngle);
        const m = modelMatrix(plane.x, plane.y, plane.z, plane.heading, plane.pitch, plane.roll);
        drawMesh(planeMesh, multiply(vp, m));
        gl.deleteBuffer(planeMesh.buf);
      } else {
        // Nose and cowling in frame below the windscreen.
        const nose = new MeshBuilder();
        nose.box(0, -3.4, -13, 3.6, 2.6, 12, [0.95, 0.48, 0.14]);
        nose.box(0, -2.0, -16, 2.2, 1.0, 5, [0.10, 0.45, 0.52]);
        const mesh = nose.build(gl);
        const m = modelMatrix(plane.x, plane.y, plane.z, plane.heading, plane.pitch, plane.roll);
        drawMesh(mesh, multiply(vp, m));
        gl.deleteBuffer(mesh.buf);
      }
    },
  };
}
