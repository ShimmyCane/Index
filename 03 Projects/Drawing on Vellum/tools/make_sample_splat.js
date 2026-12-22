#!/usr/bin/env node
/* Drawing on Vellum: makes splats/birdfeeder.splat from the birdfeeder in js/model.js, and splats/birdfeeder.splat.js
   (the same bytes in base64) so the sample also opens from file://. No dependencies. Same bytes every run (fixed seed).

   The .splat layout (32 bytes each): position 3 x float32, scale 3 x float32 (standard deviations, inches),
   colour RGBA 4 x uint8, rotation 4 x uint8 (w, x, y, z, each value * 128 + 128).
   Each part's surface is sampled evenly by area. One flattened Gaussian lies in the surface at each point.
   The file is y-up (three.js and Spark): model z (up) is written as y, model y (front to back) as -z.

   Run: node tools/make_sample_splat.js
   Units are inches. Pure geometry, so the test can reuse partTris and build. */
'use strict';
const fs = require('fs');
const path = require('path');

require('../js/model.js');
const V = globalThis.VL;

const OUT_DIR = path.join(__dirname, '..', 'splats');
const TARGET = 30000;                      // about 30,000 splats: 960 KB
const SEED = 20261222;
const SEG = 32;                            // sides of a round part
const RGB = { wood: 0xdcbd86, darkwood: 0xb0855a, metal: 0xb9c3cb, black: 0x4a4641, red: 0xd9695a, green: 0x8abb8a, blue: 0x8cb8de, yellow: 0xeec95c, white: 0xf4efe4, glass: 0x8fc3e6 };
const PI = Math.PI;

// ---- vectors and rotations (3x3 as 9 numbers, row by row)
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scl = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
function norm(a) { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
const LIGHT = norm([-0.45, -0.35, 0.82]);  // from the front, left and above (model axes)
const I9 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
function rotX(t) { const c = Math.cos(t), s = Math.sin(t); return [1, 0, 0, 0, c, -s, 0, s, c]; }
function rotY(t) { const c = Math.cos(t), s = Math.sin(t); return [c, 0, s, 0, 1, 0, -s, 0, c]; }
function rotZ(t) { const c = Math.cos(t), s = Math.sin(t); return [c, -s, 0, s, c, 0, 0, 0, 1]; }
function mul(A, B) {
  const out = new Array(9);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) out[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c];
  return out;
}
const apply = (M, v) => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]];
// three.js Euler order 'XYZ' (as in js/view3d.js): the matrix is Rx * Ry * Rz.
const eulerXYZ = (e) => mul(rotX(e[0]), mul(rotY(e[1]), rotZ(e[2])));
function axisAngle(k, t) {
  const [x, y, z] = k, c = Math.cos(t), s = Math.sin(t), C = 1 - c;
  return [c + x * x * C, x * y * C - z * s, x * z * C + y * s, y * x * C + z * s, c + y * y * C, y * z * C - x * s, z * x * C - y * s, z * y * C + x * s, c + z * z * C];
}
// The turn that takes unit vector a to unit vector b.
function turnFromTo(a, b) {
  const v = cross(a, b), c = dot(a, b), s = len(v);
  if (s < 1e-12) {
    if (c > 0) return I9;
    const p = Math.abs(a[0]) < 0.9 ? cross(a, [1, 0, 0]) : cross(a, [0, 1, 0]);
    return axisAngle(norm(p), PI);
  }
  return axisAngle(norm(v), Math.atan2(s, c));
}

// ---- surfaces in local coordinates, as triangles [p, q, r]
const quad = (a, b, c, d) => [[a, b, c], [a, c, d]];
function cylinderY(r, half, seg = SEG) {             // along y, from -half to half, with both caps
  const tris = [], p = (a, y) => [r * Math.cos(a), y, r * Math.sin(a)];
  for (let i = 0; i < seg; i++) {
    const a0 = (2 * PI * i) / seg, a1 = (2 * PI * (i + 1)) / seg;
    tris.push(...quad(p(a0, -half), p(a1, -half), p(a1, half), p(a0, half)));
    tris.push([[0, half, 0], p(a1, half), p(a0, half)], [[0, -half, 0], p(a0, -half), p(a1, -half)]);
  }
  return tris;
}
function coneY(r, h, seg = SEG) {                    // base at y = -h/2 on a ring of radius r, apex at y = h/2
  const tris = [], b = (a) => [r * Math.cos(a), -h / 2, r * Math.sin(a)], apex = [0, h / 2, 0];
  for (let i = 0; i < seg; i++) {
    const a0 = (2 * PI * i) / seg, a1 = (2 * PI * (i + 1)) / seg;
    tris.push([apex, b(a0), b(a1)], [[0, -h / 2, 0], b(a1), b(a0)]);
  }
  return tris;
}
function sphere(r, nLat = 18, nLon = 28) {
  const tris = [], p = (i, j) => { const th = (PI * i) / nLat, ph = (2 * PI * j) / nLon; return [r * Math.sin(th) * Math.cos(ph), r * Math.cos(th), r * Math.sin(th) * Math.sin(ph)]; };
  for (let i = 0; i < nLat; i++) for (let j = 0; j < nLon; j++) tris.push(...quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)));
  return tris;
}
function torusXY(R, t, nU = 48, nV = 14) {          // lies in the xy plane (axis z), as TorusGeometry does
  const tris = [], p = (i, j) => { const u = (2 * PI * i) / nU, v = (2 * PI * j) / nV, k = R + t * Math.cos(v); return [k * Math.cos(u), k * Math.sin(u), t * Math.sin(v)]; };
  for (let i = 0; i < nU; i++) for (let j = 0; j < nV; j++) tris.push(...quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)));
  return tris;
}
function cube(size) {
  const h = size.map((s) => s / 2), tris = [];
  for (let a = 0; a < 3; a++) {
    const u = (a + 1) % 3, v = (a + 2) % 3;
    for (const sg of [-1, 1]) {
      const pt = (su, sv) => { const q = [0, 0, 0]; q[a] = sg * h[a]; q[u] = su * h[u]; q[v] = sv * h[v]; return q; };
      tris.push(...quad(pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1)));
    }
  }
  return tris;
}

// The world triangles of one part, z up, as made by js/view3d.js partMesh.
function partTris(part) {
  const map = (tris, M, off) => tris.map((t) => t.map((p) => add(apply(M, p), off)));
  if (part.shape === 'box') return map(cube(part.size), eulerXYZ((part.turn || [0, 0, 0]).map((d) => (d * PI) / 180)), part.center);
  if (part.shape === 'rod') {
    const a = part.from, b = part.to, dir = sub(b, a), L = len(dir);
    return map(cylinderY(part.d / 2, L / 2), turnFromTo([0, 1, 0], norm(dir)), scl(add(a, b), 0.5));
  }
  if (part.shape === 'disc') {
    const euler = part.axis === 'x' ? [0, 0, PI / 2] : part.axis === 'z' ? [PI / 2, 0, 0] : [0, 0, 0];
    return map(cylinderY(part.d / 2, part.t / 2), eulerXYZ(euler), part.center);
  }
  if (part.shape === 'ring') {
    const euler = part.axis === 'x' ? [0, PI / 2, 0] : part.axis === 'y' ? [PI / 2, 0, 0] : [0, 0, 0];
    return map(torusXY(part.d / 2 - part.t / 2, part.t / 2), eulerXYZ(euler), part.center);
  }
  if (part.shape === 'cone') return map(coneY(part.d / 2, part.h), rotX(PI / 2), add(part.center, [0, 0, part.h / 2]));
  if (part.shape === 'ball') return map(sphere(part.d / 2), I9, part.center);
  throw new Error(`no surface for ${part.shape}`);
}

// The parts of the birdfeeder, as js/model.js replays them.
function modelParts(which = 'birdfeeder') {
  return V.replay(V.seedEntries(which)).parts;
}

// ---- seeded random numbers (mulberry32): the same every run
function rngFrom(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Quaternion [w, x, y, z] from a row-major rotation matrix.
function quatFrom(m) {
  const tr = m[0] + m[4] + m[8];
  let w, x, y, z;
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; w = s / 4; x = (m[7] - m[5]) / s; y = (m[2] - m[6]) / s; z = (m[3] - m[1]) / s; }
  else if (m[0] > m[4] && m[0] > m[8]) { const s = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2; w = (m[7] - m[5]) / s; x = s / 4; y = (m[1] + m[3]) / s; z = (m[2] + m[6]) / s; }
  else if (m[4] > m[8]) { const s = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2; w = (m[2] - m[6]) / s; x = (m[1] + m[3]) / s; y = s / 4; z = (m[5] + m[7]) / s; }
  else { const s = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2; w = (m[3] - m[1]) / s; x = (m[2] + m[6]) / s; y = (m[5] + m[7]) / s; z = s / 4; }
  const l = Math.hypot(w, x, y, z) || 1;
  return [w / l, x / l, y / l, z / l];
}
const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 128 + 128)));

// The splat file (Buffer) for the parts. Sampled by area; `density` is splats per square inch.
function build(parts = modelParts()) {
  const tris = [];
  for (const part of parts) {
    const color = RGB[part.color] !== undefined ? RGB[part.color] : RGB.wood;
    const alpha = part.color === 'glass' ? 120 : 255;
    for (const t of partTris(part)) tris.push({ t, color, alpha });
  }
  const areaOf = (t) => len(cross(sub(t[1], t[0]), sub(t[2], t[0]))) / 2;
  const total = tris.reduce((sum, x) => sum + areaOf(x.t), 0);
  const density = TARGET / total;
  const spacing = Math.sqrt(1 / density);
  const sTan = Math.max(0.012, 0.62 * spacing), sNorm = Math.max(0.004, 0.05 * spacing);
  const rand = rngFrom(SEED);
  const out = [];
  let carry = 0;
  for (const { t, color, alpha } of tris) {
    const [a, b, c] = t, area = areaOf(t);
    if (area <= 0) continue;
    const e = area * density + carry, n = Math.floor(e);
    carry = e - n;
    if (!n) continue;
    const nrm = norm(cross(sub(b, a), sub(c, a)));
    const t1 = norm(sub(b, a)), t2 = cross(nrm, t1);
    const q = quatFrom([t1[0], t2[0], nrm[0], t1[1], t2[1], nrm[1], t1[2], t2[2], nrm[2]]);
    const shade = 0.55 + 0.45 * Math.abs(dot(nrm, LIGHT));
    const rgb = [color >> 16 & 255, color >> 8 & 255, color & 255].map((v) => Math.round(Math.min(255, v * shade)));
    for (let k = 0; k < n; k++) {
      let u = rand(), v = rand();
      if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const p = add(a, add(scl(sub(b, a), u), scl(sub(c, a), v)));
      out.push({ p, q, rgb, alpha });
    }
  }
  const buf = Buffer.alloc(out.length * 32);
  out.forEach((s, i) => {
    const o = i * 32;
    // the file is y-up: model (x, y, z) is written as (x, z, -y)
    buf.writeFloatLE(s.p[0], o); buf.writeFloatLE(s.p[2], o + 4); buf.writeFloatLE(-s.p[1], o + 8);
    buf.writeFloatLE(sTan, o + 12); buf.writeFloatLE(sTan, o + 16); buf.writeFloatLE(sNorm, o + 20);
    buf[o + 24] = s.rgb[0]; buf[o + 25] = s.rgb[1]; buf[o + 26] = s.rgb[2]; buf[o + 27] = s.alpha;
    buf[o + 28] = byte(s.q[0]); buf[o + 29] = byte(s.q[1]); buf[o + 30] = byte(s.q[2]); buf[o + 31] = byte(s.q[3]);
  });
  return buf;
}

function main() {
  const bytes = build();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, 'birdfeeder.splat'), bytes);
  const b64 = bytes.toString('base64');
  fs.writeFileSync(path.join(OUT_DIR, 'birdfeeder.splat.js'),
    `/* Sample splat (the birdfeeder from js/model.js), as base64, for pages opened from file://. Made by tools/make_sample_splat.js. */\nwindow.VL_SPLAT_BYTES = window.VL_SPLAT_BYTES || {};\nwindow.VL_SPLAT_BYTES["birdfeeder.splat"] = "${b64}";\n`);
  console.log(`birdfeeder.splat: ${bytes.length / 32} splats, ${bytes.length} bytes`);
}

if (require.main === module) main();
module.exports = { build, partTris, modelParts, quatFrom, turnFromTo, eulerXYZ };
