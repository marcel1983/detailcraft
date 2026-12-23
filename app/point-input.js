/* SPDX-License-Identifier: Apache-2.0 */
/**
 * point-input.js — a point as a person types it. No DOM. Millimeters (or any length numtext.js reads), degrees.
 *
 *   readPoint(text, { plane, base }) → { p, from: 'model' | 'plane' | 'base' } or { why, fills }     why: a key of point.err.*
 *     x, y, z       a place in the building
 *     x, y          a place on the work plane, along its two axes from its zero
 *     @dx, dy[, dz] from the base point: along the axes of the plane (dz off it), or of the building when there is no plane
 *     @L<angle[, dz]  a length and an angle from the base point, from the first axis toward the second
 *   readPoints(text, ctx) → { list: [p] } or { why, fills }   one to a line or ";" between them; each may start from the one before
 */
import { add, mul } from './geom.js';
import { fromPlane } from './work-plane.js';
import { readNum } from './numtext.js';

const FAR = 1e7, R3 = (v) => Math.round(v * 1000) / 1000 + 0;
const FLOOR = { o: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] };

export function readPoint(text, { plane = null, base = null } = {}) {
  const line = String(text ?? '').trim(), no = (why, more = {}) => ({ why, fills: { line: line.slice(0, 40), ...more } });
  if (!line) return no('empty');
  if (line.length > 200) return no('line');
  const rel = line.startsWith('@'), body = rel ? line.slice(1) : line, cells = body.split(',').map((s) => s.trim());
  const polar = cells[0].includes('<');
  if (polar && !rel) return no('polar');
  if (rel && !base) return no('base');
  const n = (s) => { const r = readNum(s); return s !== '' && r.ok && Number.isFinite(r.value) && Math.abs(r.value) <= FAR ? r.value : null; };
  const P = plane || FLOOR, off = (a, b, c) => add(add(mul(P.u, a), mul(P.v, b)), mul(P.n, c));
  if (polar) {
    const [l, a, ...rest] = cells[0].split('<'), L = n(l), A = n(a ?? ''), dz = cells.length > 1 ? n(cells[1]) : 0;
    if (rest.length || cells.length > 2 || L === null || A === null || dz === null) return no('line');
    const r = A * Math.PI / 180;
    return { p: add(base, off(L * Math.cos(r), L * Math.sin(r), dz)).map(R3), from: 'base' };
  }
  const v = cells.map(n);
  if (v.includes(null) || v.length < 2 || v.length > 3) return no('line');
  if (rel) return { p: add(base, off(v[0], v[1], v[2] ?? 0)).map(R3), from: 'base' };
  if (v.length === 3) return { p: v.map(R3), from: 'model' };
  return plane ? { p: fromPlane(plane, v[0], v[1]), from: 'plane' } : no('plane');
}

export function readPoints(text, ctx = {}) {
  const rows = String(text ?? '').split(/[;\n]+/).map((s) => s.trim()).filter(Boolean), list = []; let base = ctx.base || null;
  if (!rows.length) return { why: 'empty', fills: {} };
  if (rows.length > 200) return { why: 'many', fills: { max: 200 } };
  for (const row of rows) { const r = readPoint(row, { ...ctx, base }); if (r.why) return r; list.push(r.p); base = r.p; }
  return { list };
}
