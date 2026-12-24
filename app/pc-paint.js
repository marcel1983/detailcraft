/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pc-paint.js — the colors of the points of a cloud, the same in the 3D view (pc-view.js) and behind a drawing (pc-sheet.js). No DOM.
 *
 *   paint(r, C, dev) → 3 bytes a point        heightsOf(C, r) → [from, to] mm        rampColor(0 … 1) → [r, g, b]        hexOf('#rrggbb') → [r, g, b]
 */
import { colorOf } from './pc-dev.js';

const RAMP = [[48, 18, 120], [40, 90, 200], [30, 160, 190], [70, 190, 90], [210, 205, 50], [240, 140, 30], [205, 40, 30]], ramp = Uint8Array.from({ length: 768 }, (_, i) => { const x = (i / 3 | 0) / 255 * (RAMP.length - 1), k = Math.min(RAMP.length - 2, Math.floor(x)), c = i % 3; return Math.round(RAMP[k][c] + (RAMP[k + 1][c] - RAMP[k][c]) * (x - k)); });
export const rampColor = (x) => { const i = 3 * Math.round(255 * Math.max(0, Math.min(1, x))); return [ramp[i], ramp[i + 1], ramp[i + 2]]; };
export const hexOf = (c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
/** The colors of a cloud as it is to be shown → 3 bytes a point. dev: { d, tol } */
export function paint(r, C, dev = null) {
  const { flat } = C, n = flat.n, a = new Uint8Array(3 * n); if (dev) { const memo = new Map(); for (let i = 0; i < n; i++) { const d = dev.d[i]; let c = null; if (d === d) { const k = Math.round(d / dev.tol * 20); c = memo.get(k); if (!c) memo.set(k, c = colorOf(k / 20, 1)); } a[3 * i] = c ? c[0] : 120; a[3 * i + 1] = c ? c[1] : 122; a[3 * i + 2] = c ? c[2] : 126; } return a; }
  if (r.show === 'rgb' && flat.rgb) return flat.rgb; if (r.show === 'int' && flat.inten) { for (let i = 0; i < n; i++) a[3 * i] = a[3 * i + 1] = a[3 * i + 2] = 30 + flat.inten[i] * 0.88; return a; }
  if (r.show === 'one') { const c = hexOf(r.color || '#c9752d'); for (let i = 0; i < 3 * n; i++) a[i] = c[i % 3]; return a; }
  const m = C.M[2], [lo, hi] = heightsOf(C, r), k = 255 / (hi - lo || 1), pos = flat.pos; for (let q = 0; q < C.blocks; q++) { const Z = C.org[3 * q + 2] - lo; for (let i = flat.start[q], e = flat.start[q + 1]; i < e; i++) { const j = 3 * i, h = (m[0] * pos[j] + m[1] * pos[j + 1] + m[2] * pos[j + 2] + Z) * k, c = 3 * (h < 0 ? 0 : h > 255 ? 255 : h | 0); a[j] = ramp[c]; a[j + 1] = ramp[c + 1]; a[j + 2] = ramp[c + 2]; } } return a;
}
/** From where to where the colors of the height go: the box when there is one, else nearly all the points. */
export function heightsOf(C, r) { if (r.box && !r.boxOff) return [r.box[2], r.box[5]]; const m = C.flat.main; let lo = Infinity, hi = -Infinity; const P = [0, 1, 2].map((i) => C.org[i]), o = C.flat.origin; for (let c = 0; c < 8; c++) { let z = P[2]; for (let j = 0; j < 3; j++) z += C.M[2][j] * (m[c >> j & 1 ? j + 3 : j] - o[j]); lo = Math.min(lo, z); hi = Math.max(hi, z); } return [lo, hi]; }
