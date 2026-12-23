/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ref-make.js — grid lines and members proposed from the lines of a background. No DOM, and nothing is made here: it gives a list for the person to look at
 * (ref-make-ui.js), each row with what was read, where from, and why it cannot be done when it cannot.
 *
 *   gridRows(state, r, flat, lines) → { x: [row], y: [row], no: [{ i, why }] }        row: { axis, at, label, read (the words it was read from, or ''), had (the grid line there already), i }
 *   memberRows(state, r, flat, lines, { type, profile, snap }) → { rows: [row], no: [{ i, why, n }] }
 *     row: { i, type, start, end, profile, read, notes: [{ key, … }] }   type 'auto': upright → column, level → beam, sloped (on an upright drawing) → brace
 *     snap: mm an end may be moved to a crossing of the grid or the end of another member (0 = never)
 *   profileIn(words, custom) → { name, read } | null
 * why, notes: bg.make.no.<why>, bg.make.note.<key>.
 */
import { CURVE } from './ref-flat.js';
import { place, lieOn } from './ref-rec.js';
import { getProfile } from './profiles.js';
import { nodes } from './model.js';

const TOL_ANGLE = 0.0015, r2 = (v) => Math.round(v * 100) / 100, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Pieces of one straight line (dashes, a line broken at a bubble) joined; [{ a, b, i }] in drawing units. */
export function joined(flat, lines, gap) {
  const S = lines.map((i) => { const q = flat.xy, a = [q[4 * i], q[4 * i + 1]], b = [q[4 * i + 2], q[4 * i + 3]]; let d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...d); d = d.map((v) => v / L); if (d[0] < -1e-9 || (Math.abs(d[0]) <= 1e-9 && d[1] < 0)) { d = [-d[0], -d[1]]; return { a: b, b: a, d, L, i }; } return { a, b, d, L, i }; }), by = new Map();
  for (const s of S) { const off = -s.d[1] * s.a[0] + s.d[0] * s.a[1], k = [Math.round(Math.atan2(s.d[1], s.d[0]) / 0.002), Math.round(off / Math.max(gap / 50, 1e-9))].join(); (by.get(k) || by.set(k, []).get(k)).push({ ...s, t: s.a[0] * s.d[0] + s.a[1] * s.d[1] }); }
  const out = [];
  for (const list of by.values()) { list.sort((p, q) => p.t - q.t); let cur = null; for (const s of list) { if (cur && s.t <= cur.t + cur.L + gap) { if (s.t + s.L > cur.t + cur.L) { cur.b = s.b; cur.L = s.t + s.L - cur.t; } } else out.push(cur = { ...s }); } }
  return out;
}
const mid = (t) => { const n = t.s.length * 0.4; return [t.x + t.ux * n + t.vx / 2, t.y + t.uy * n + t.vy / 2]; };
/** The name at one end of a line: short words just past that end, or in the circle the line stops at. */
export function labelAt(flat, end, dir) {
  let best = null;
  for (const t of flat.texts) {
    const s = t.s.trim(); if (!s || s.length > 6 || /\s/.test(s) || !/^[\p{L}\d][\p{L}\d.'\-]*$/u.test(s)) continue;
    const h = Math.hypot(t.vx, t.vy), c = mid(t), d = [c[0] - end[0], c[1] - end[1]], along = d[0] * dir[0] + d[1] * dir[1], side = Math.abs(d[0] * dir[1] - d[1] * dir[0]);
    if (along < -3 * h || along > 6 * h || side > 1.6 * h) continue;
    const q = Math.abs(along) + 2 * side; if (!best || q < best.q) best = { q, s: s.slice(0, 8) };
  }
  return best?.s || '';
}
export function gridRows(state, r, flat, lines) {
  const P = place(r), out = { x: [], y: [], no: [] }, L = lieOn(r);
  if (L.kind !== 'level') return { ...out, no: lines.map((i) => ({ i, why: 'grid-plane' })) };
  const good = []; for (const i of lines) if (flat.flag[i] === CURVE) out.no.push({ i, why: 'curve' }); else good.push(i);
  for (const s of joined(flat, good, 3000 / r.k)) {
    const a = P.at(s.a), b = P.at(s.b), dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    if (len < 500) { out.no.push({ i: s.i, why: 'grid-short' }); continue; }
    const axis = Math.abs(dx) <= TOL_ANGLE * len ? 'x' : Math.abs(dy) <= TOL_ANGLE * len ? 'y' : '';
    if (!axis) { out.no.push({ i: s.i, why: 'grid-slope' }); continue; }
    const at = r2(axis === 'x' ? (a[0] + b[0]) / 2 : (a[1] + b[1]) / 2), read = labelAt(flat, s.a, [-s.d[0], -s.d[1]]) || labelAt(flat, s.b, s.d), had = state.grids[axis].find((g) => Math.abs(g.at - at) < 5);
    const same = out[axis].find((q) => Math.abs(q.at - at) < 5); if (same) { same.read ||= read; same.label ||= read; continue; }
    out[axis].push({ axis, at, label: read, read, had: had?.label || '', i: s.i });
  }
  for (const axis of ['x', 'y']) {
    const rows = out[axis].sort((p, q) => p.at - q.at), used = new Set(rows.map((g) => g.label).filter(Boolean)); let n = 0;
    for (const g of rows) if (!g.label) { let l; do { l = axis === 'x' ? String(++n) : letters(n++); } while (used.has(l)); used.add(l); g.label = l; }
  }
  return out;
}
export const letters = (n) => { let s = ''; n++; while (n > 0) { s = String.fromCharCode(65 + (n - 1) % 26) + s; n = Math.floor((n - 1) / 26); } return s; };

const SHAPE = /(?:2L|[A-Z]{1,5})\s?\d+(?:[./-]\d+)*(?:\s?[X×*]\s?\d+(?:[./-]\d+)*)*(?:\s?(?:UB|UC|PFC|UBP))?|\d+\s?X\s?\d+(?:\s?X\s?\d+)?\s?(?:UB|UC|PFC|UBP)/g;
export function profileIn(words, custom = []) {
  const s = String(words).trim(), whole = getProfile(s, custom); if (whole) return { name: whole.name, read: s };
  for (const m of s.toUpperCase().match(SHAPE) || []) for (const q of [m, m.replace(/\s/g, ''), m.replace(/\s/g, '').replace(/[×*]/g, 'X')]) { if (/^PL/.test(q)) continue; const p = getProfile(q, custom); if (p) return { name: p.name, read: s.slice(0, 60) }; }
  return null;
}
/** The section written along a line: beside it, between its ends, turned the same way. */
function profileFor(marks, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), d = [dx / L, dy / L]; let best = null;
  for (const t of marks) {
    const c = [t.c[0] - a[0], t.c[1] - a[1]], along = c[0] * d[0] + c[1] * d[1], side = Math.abs(c[0] * d[1] - c[1] * d[0]);
    if (along < 0 || along > L || side > 4 * t.h || Math.abs(t.d[0] * d[1] - t.d[1] * d[0]) > 0.1) continue;
    const q = side + Math.abs(along - L / 2) * 0.2; if (!best || q < best.q) best = { q, t };
  }
  return best?.t || null;
}
/** How far from a crossing or a member end an end is still said to stop short of it, mm. */
const NEAR = 600;
export function memberRows(state, r, flat, lines, { type = 'auto', profile = '', snap = 0 } = {}) {
  const P = place(r), upright = lieOn(r).kind !== 'level', rows = [], no = [], custom = state.profiles || [];
  const marks = flat.texts.map((t) => { const p = profileIn(t.s, custom), u = Math.hypot(t.ux, t.uy) || 1; return p && { ...p, c: mid(t), d: [t.ux / u, t.uy / u], h: Math.hypot(t.vx, t.vy) }; }).filter(Boolean);
  const places = [...nodes(state).map((n) => n.p), ...state.members.flatMap((m) => [m.start, m.end])], cell = new Map(), key = (p) => p.map((v) => Math.floor(v / NEAR)).join();
  for (const p of places) { const k = key(p); (cell.get(k) || cell.set(k, []).get(k)).push(p); }
  const close = (p) => { let best = null; const [i, j, k] = p.map((v) => Math.floor(v / NEAR)); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (const q of cell.get([i + a, j + b, k + c].join()) || []) { const d = dist(p, q); if (d <= NEAR && (!best || d < best.d)) best = { d, p: q }; } return best; };
  const taken = new Set(), end = (p) => p.map((v) => Math.round(v / 10)).join(), pair = (a, b) => [end(a), end(b)].sort().join('|'); for (const m of state.members) taken.add(pair(m.start, m.end));
  for (const i of lines) {
    if (flat.flag[i] === CURVE) { no.push({ i, why: 'curve' }); continue; }
    const q = flat.xy, A = [q[4 * i], q[4 * i + 1]], B = [q[4 * i + 2], q[4 * i + 3]]; let a = P.at(A).map(r2), b = P.at(B).map(r2), notes = [];
    if (dist(a, b) < 100) { no.push({ i, why: 'short' }); continue; }
    const turn = (e) => { const c = close(e); if (!c || c.d < 0.05) return e; if (c.d <= snap) { notes.push({ key: 'moved', d: r2(c.d) }); return [...c.p]; } if (c.d <= NEAR) notes.push({ key: 'near', d: r2(c.d) }); return e; };
    a = turn(a); b = turn(b);
    if (dist(a, b) < 100) { no.push({ i, why: 'short' }); continue; }
    const rise = Math.abs(b[2] - a[2]), run = Math.hypot(b[0] - a[0], b[1] - a[1]), ty = type !== 'auto' ? type : !upright ? 'beam' : run < 0.01 * rise ? 'column' : rise < 0.02 * run ? 'beam' : 'brace';
    if ((ty === 'column' && a[2] > b[2]) || (ty !== 'column' && (a[0] - b[0] || a[1] - b[1] || a[2] - b[2]) > 0)) [a, b] = [b, a];
    const k = pair(a, b); if (taken.has(k)) { no.push({ i, why: 'there' }); continue; } taken.add(k);
    const m = profileFor(marks, A, B);
    rows.push({ i, type: ty, start: a, end: b, profile: m?.name || profile || '', read: m?.read || '', notes });
  }
  const sum = new Map(); for (const x of no) { const s = sum.get(x.why); if (s) s.n++; else sum.set(x.why, { ...x, n: 1 }); }
  return { rows, no: [...sum.values()] };
}
