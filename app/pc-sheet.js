/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pc-sheet.js — a laser scan behind a plan or an elevation of the drawing set, where the user asks for it: a light picture of the points in the band of that view, inside the view and inside the frame,
 * and a line that names it and says that it is for reference only. No DOM.
 *
 *   cloudBackground(sheet, ctx)       called by finishSheet before the content hash. The hash has what the picture is made of (file, place, limits, band), never its bytes: the same sheet has the same
 *       hash in every browser and where the file is not at hand. There it is an empty outline, and the line under the title says so, after the hash
 *   setSheetPoints({ flat(r) → the points | null, encode(rgba, w, h, room) → 'data:image/jpeg;base64,…' | null } | null)       from pc-ui.js
 *   sheetPlane(state, id) → { o, n } | null       the plane of a plan or an elevation of the set          sheetsFor(state) → [[id, words]]
 *   paper(C, r, V, box, P, dpmm) → { rgba, w, h, n }       V: a view of the sheet builder; n: the points on it
 */
import { laidCloud, limitOf } from './pc-geo.js';
import { paint } from './pc-paint.js';
import { crc32 } from './zip.js';
import { t } from './i18n.js';
import { elevationsOf } from './elevations.js';

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], LIGHT = 0.45, DPMM = 6, made = new Map();
let source = null; export const setSheetPoints = (s) => { source = s; made.clear(); };
const own = (id) => String(id).replace(/^approval:/, '');

export function sheetPlane(state, id) {
  id = own(id); const p = /^plan:(.*)$/s.exec(id), e = /^elevation:([xy]):(.*)$/s.exec(id); if (p) { const l = state.levels.find((x) => x.name === p[1]); return l ? { o: [0, 0, l.z], n: [0, 0, 1] } : null; }
  if (e) { const g = state.grids[e[1]].find((x) => x.label === e[2]); return g ? (e[1] === 'y' ? { o: [0, g.at, 0], n: [0, -1, 0] } : { o: [g.at, 0, 0], n: [1, 0, 0] }) : null; }
  const E = /^elevation:/.test(id) && elevationsOf(state).find((x) => 'elevation:' + x.name === id); return E ? { o: E.plane.o, n: E.N } : null;
}
export const sheetsFor = (state) => [...[...state.levels].sort((a, b) => a.z - b.z).map((l) => ['plan:' + l.name, t('sheet.plan.title', { level: l.name })]), ...['y', 'x'].flatMap((ax) => state.grids[ax].map((g) => ['elevation:' + ax + ':' + g.label, t('sheet.elev.title', { grid: g.label })])), ...elevationsOf(state).map((E) => ['elevation:' + E.name, t(E.kind === 'plane' ? 'sheet.elev.title-plane' : 'sheet.elev.title', { grid: E.label })])];

export function paper(C, r, V, box, P, dpmm = DPMM) {
  const w = Math.max(1, Math.round((box.x1 - box.x0) * dpmm)), h = Math.max(1, Math.round((box.y1 - box.y0) * dpmm)), rgba = new Uint8ClampedArray(4 * w * h).fill(255), deep = new Float32Array(w * h).fill(-Infinity), L = limitOf(r, P), col = paint(r, C), { R, U } = V, N = [R[1] * U[2] - R[2] * U[1], R[2] * U[0] - R[0] * U[2], R[0] * U[1] - R[1] * U[0]];
  const kx = V.bx * dpmm, ky = V.by * dpmm, x0 = (V.ax - box.x0) * dpmm, y0 = (box.y1 - V.ay) * dpmm, size = Math.max(1, Math.min(4, Math.ceil(1.4 * C.spacing * Math.abs(V.bx) * dpmm))) || 1; let n = 0;   // as wide as the points are apart, so that a wall reads as a wall
  const lo = [-Infinity, -Infinity, -Infinity], hi = [Infinity, Infinity, Infinity], B = C.boxes, flat = C.flat, M = C.M;
  for (let q = 0; q < C.blocks; q++) {
    if (L?.miss(B.subarray(6 * q, 6 * q + 3), B.subarray(6 * q + 3, 6 * q + 6))) continue; const X = C.org[3 * q], Y = C.org[3 * q + 1], Z = C.org[3 * q + 2];
    for (let i = flat.start[q], e = flat.start[q + 1], s = 3 * i; i < e; i++, s += 3) {
      const a = flat.pos[s], b = flat.pos[s + 1], c = flat.pos[s + 2], x = M[0][0] * a + M[0][1] * b + M[0][2] * c + X, y = M[1][0] * a + M[1][1] * b + M[1][2] * c + Y, z = M[2][0] * a + M[2][1] * b + M[2][2] * c + Z; if (L && !L.in(x, y, z)) continue;
      const u = Math.floor(x0 + kx * (R[0] * x + R[1] * y + R[2] * z)), v = Math.floor(y0 - ky * (U[0] * x + U[1] * y + U[2] * z)); if (u < 0 || v < 0 || u >= w || v >= h) continue; n++; const d = N[0] * x + N[1] * y + N[2] * z;
      for (let dv = 0; dv < size && v + dv < h; dv++) for (let du = 0; du < size && u + du < w; du++) { const k = (v + dv) * w + u + du; if (d <= deep[k]) continue; deep[k] = d; for (let m = 0; m < 3; m++) rgba[4 * k + m] = 255 - (255 - col[s + m]) * LIGHT; }
    }
  }
  return { rgba, w, h, n };
}
const refOf = (r, V, box, P) => crc32(new TextEncoder().encode(JSON.stringify([r.mark, r.most, r.crop || 0, r.how || 0, r.k, r.up, r.b, r.p, r.q, r.show, r.color || 0, r.box && !r.boxOff ? r.box : 0, r.slice || 0, r.band || 0, P, V.ax, V.bx, V.ay, V.by, V.R, V.U, box].map((x) => (typeof x === 'number' ? Math.round(x * 1e6) / 1e6 : x))))).toString(16).toUpperCase().padStart(8, '0');

export function cloudBackground(sheet, ctx) {
  const state = ctx.state, id = own(sheet.id), L = (state?.pointClouds || []).filter((r) => !r.hidden && r.sheets?.includes(id)); if (!L.length) return null; const S = sheet.S, V = S.views.find((v) => v.id === 'plan' || v.id === 'elevation'), P = sheetPlane(state, id); if (!V?.R || !P) return null;
  const A = ctx.kit.area(), f = { x0: A.x0 - 4, y0: Math.min(A.y0, V.box.y0), x1: A.x1 + 4, y1: A.y1 }, r2 = (v) => Math.round(v * 100) / 100, box = { x0: r2(Math.max(f.x0, V.box.x0 - 8)), y0: r2(Math.max(f.y0, V.box.y0 - 8)), x1: r2(Math.min(f.x1, V.box.x1 + 8)), y1: r2(Math.min(f.y1, V.box.y1 + 8)) }; if (!(box.x1 - box.x0 > 5 && box.y1 - box.y0 > 5)) return null;
  const back = [], lost = [], bare = []; let y = A.y1 + 3.5; for (const r of L) {
    const ref = refOf(r, V, box, P), flat = source?.flat(r) || null, name = r.name.length > 60 ? r.name.slice(0, 57) + '\u2026' : r.name; let pic = flat && made.get(ref);
    if (flat && !pic) { const dpmm = Math.min(DPMM, Math.sqrt(4e6 / ((box.x1 - box.x0) * (box.y1 - box.y0)))), q = paper(laidCloud(r, flat), r, V, box, P, dpmm), data = q.n ? source.encode(q.rgba, q.w, q.h, 700000) : null; pic = { data, pw: q.w, ph: q.h, n: q.n }; if (made.size > 60) made.delete(made.keys().next().value); made.set(ref, pic); }
    if (!flat) lost.push(name); else if (!pic.n) bare.push(name); back.push({ k: 'image', x: box.x0, y: box.y0, w: r2(box.x1 - box.x0), h: r2(box.y1 - box.y0), hash: ref, cloud: true, alt: name, ...(pic?.data ? { data: pic.data, pw: pic.pw, ph: pic.ph } : {}) });
    S.T(t('pc.sheet.line', { name, ref }), A.x1 - 2, y, 2, { align: 'right' }); y -= 3;
  }
  S.items.unshift(...back); return () => { for (const [l, key] of [[lost, 'pc.sheet.lost'], [bare, 'pc.sheet.bare']]) if (l.length) { S.T(t(key, { name: l.join(', ') }), A.x1 - 2, y, 2, { align: 'right', bold: true }); y -= 3; } };
}
