/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/joints.js — what the kinds of connection (kinds.js) share: a described joint (describe.js) with one case of forces, and the rows of its bolt groups, plates
 * and welds in any pattern, outline and direction. No DOM. N, mm.
 *
 *   context(D, { method, force: { V, N, M, H } in kN and kN·m }) → C { D, R (rows), F (N, N·mm), o (thread, fexx …), assume }
 *   steel(C, id, place)            the part's { fy, fu } or null, with a "not checked: grade" row
 *   boltsInPlane(C, g, load, { from, C: ec, place })      shear, bearing and tearout of every bolt in every ply, slip when it is asked for
 *       from: the ids of the parts the force comes in by; the other plies take it out. conventional: the factor C/n of a single plate (Manual, Part 10)
 *   boltsPulled(C, g, load, plates)     tension with shear, and prying in each plate [{ place, id, b, a, p }]
 *   plateShear, plateTension(C, { id, place, face, holes, u, force, share, … })      gross, net and block shear
 *   idle(force)                    is there no force in a case
 *   boltFit(C, D)                  what no strength can make good: bolts that miss a part, are short or have no whole hole, and those no recipe counted
 *   weldRows(C, w, place, F, P, M)     a weld's lines with any force: elastic, or by the instantaneous center when it all is in its plane
 */
import { add, sub, mul, dot, cross, norm, len } from '../geom.js';
import { onFace, atFace, shapeOf, chord, loadAt, weldPlane } from './describe.js';
import { boltStress } from './materials.js';
import { holeFault } from '../bolt-limits.js';
import { S, KSI, RUPTURE, rowMaker, available, KIP } from './strength.js';
import * as B from './bolts.js';
import * as E from './elements.js';
import * as BG from './boltgroup.js';
import * as W from './weldgroup.js';
import { prying, tributary } from './prying.js';
import { snugPull, pulledSlot } from './holes.js';
import { boltRow, leastLength, bodyLeast } from '../bolt-size.js';

const FILL = /\.(?:fill|shim|pack|(?:f[tb]|w[12])[ab]$)/i;   // a splice's packs too: ft + the side they are on
export const TINY = 1;   // N: less is no force

export function context(D, { method = 'LRFD', force = {} } = {}) {
  const d = D.design, assume = new Map(), say = (k, vars = {}) => { if (!assume.has(k)) assume.set(k, vars); };
  if (!d.method) say('method');
  if (!d.thread) say('thread');
  if (!(d.fexx > 0)) say('fexx');
  if (d.deform === undefined) say('deform');
  const o = { thread: d.thread || 'N', fexx: d.fexx > 0 ? d.fexx : 70 * KSI, deform: d.deform !== false, weldMethod: d.weldMethod || 'elastic', boltMethod: d.boltMethod || 'ic', slip: d.slip || null, fc: d.fc || null, a2: d.a2 || null, pr: d.pr >= 0 ? d.pr * 1e3 : null };
  const F = { V: (force.V || 0) * 1e3, N: (force.N || 0) * 1e3, M: (force.M || 0) * 1e6, H: (force.H || 0) * 1e3 };
  return { D, R: rowMaker(method), method, force, F, o, assume, say, used: new Set(), own: (key) => D.parts.get(D.conn.id + '.' + key) || (D.conn.extra?.shareWith && D.parts.get(D.conn.extra.shareWith + '.' + key)) || null };
}

const told = (C, id, place, m) => { C.R.open('material', place, '', 'grade', { grade: C.D.parts.get(id)?.part.material || '', reason: m?.reason || 'grade' }); return null; };
export function steel(C, id, place) { const p = C.D.parts.get(id); if (!p) return null; return p.mat.ok ? { fy: p.mat.fy, fu: p.mat.fu } : told(C, id, place, p.mat); }
export function boltSteel(C, g) {
  const s = boltStress(g.grade, { d: g.d, thread: C.o.thread }); if (!s.ok) { C.R.open('material', 'bolts', '', 'bolt-grade', { grade: g.grade || '', reason: s.reason }); return null; }
  return s.fnv ? s : { ...s, fnv: C.o.thread === 'X' ? s.fnvX : s.fnvN };
}

/** The lines a part is welded along, where they are known: an edge there is not free. */
export const held = (D, id) => D.welds.filter((w) => w.known && (w.a === id || w.b === id)).flatMap((w) => w.lines);

/** The plies that carry, without the fillers; how much of the load each takes. */
function carrying(g, from) {
  const plies = g.bolts[0].plies.map((q, i) => ({ i, id: q.id, t: q.t, from: from.has(q.id) })), real = plies.filter((q) => !FILL.test(q.id)), fill = plies.filter((q) => FILL.test(q.id)), n = real.length;
  if (n < 2 || g.bolts.some((b) => b.plies.length !== plies.length)) return null;
  // two parts, or one between two: the only stacks where who takes how much is plain
  if (n === 2 && real[0].from !== real[1].from) return { real: real.map((q) => ({ ...q, share: 1 })), planes: 1, fill };
  if (n === 3 && real[0].from === real[2].from && real[1].from !== real[0].from) return { real: real.map((q, i) => ({ ...q, share: i === 1 ? 1 : 0.5 })), planes: 2, fill };
  return null;
}
const slotTurn = (h, dir) => { if (!(h.slot?.run > 0)) return null; const a = (h.slot.a || 0) * Math.PI / 180, L = Math.hypot(...dir), c = Math.abs(Math.cos(a) * dir[0] + Math.sin(a) * dir[1]) / L; return Math.acos(Math.min(1, c)) * 180 / Math.PI; };   // 0: the slot runs with the force

/** The force as it reaches each bolt: null when the group cannot hold it. */
export function share(C, g, L) {
  const F = [L.Fx, L.Fy], n = g.pts.length, P = Math.hypot(...F), size = Math.max(1, ...g.pts.map((p) => Math.hypot(...p)));
  if (Math.abs(L.Mz) < Math.max(TINY * size, 1e-4 * P * size)) return { v: g.pts.map(() => [F[0] / n, F[1] / n]), most: P / n, n: n, plain: true };
  const r = C.o.boltMethod === 'elastic' ? BG.elastic(g.pts, F, L.Mz) : BG.instant(g.pts, F, L.Mz);
  return r && { ...r, plain: false, C: r.C ?? (P > TINY ? P / r.most : null) };
}

const FORCE = { V: 1e-3, N: 1e-3, H: 1e-3, M: 1e-3, Mz: 1e-3, T: 1e-3 };   // kN, kN·m: TINY and 1000 N·mm
export const idle = (force) => !Object.entries(FORCE).some(([k, least]) => Math.abs(force?.[k] || 0) >= least) && !Object.values(force?.braces || {}).some((v) => Math.abs(v) >= 1e-3);

const NUT = 0.95;   // of the bolt's diameter: a heavy hex nut is 0.97 d to 1.03 d high, and its outer face is flush with the bolt's end at least (RCSC)
/** How far under the head the last shear plane is; and can the thread reach it, though the check was told it does not? */
const lastPlane = (b) => { const l = b.plies.filter((q) => !FILL.test(q.id || q.part?.id || '')), to = b.plies.indexOf(l[l.length - 1]); return (b.bolt.pack?.head || 0) + b.plies.slice(0, to).reduce((s, q) => s + q.t, 0); };
const threadsIn = (b) => { const row = boltRow(b.d, b.grade); return !!row && b.plies.length > 1 && bodyLeast(row, b.bolt.length) < lastPlane(b) - 0.5; };
export function boltFit(C, D) {
  const { R } = C; let worst = {};
  for (const g of D.groups) {
    if (g.anchor) continue;
    const name = (id) => D.parts.get(id)?.part.role || D.parts.get(id)?.name || id;
    for (const b of g.bolts) {
      if (b.plies.length < 2) R.open('boltFit', 'bolts', '', 'bolt-misses');
      for (const q of b.plies) { const k = holeFault(q.part, q.h); if (k) R.open('boltFit', 'bolts', '', 'hole-' + k, { text: name(q.id) }); }
      // a washer and the nut of its standard where one was read (bolt-size.js)
      const grip = Math.max(b.bolt.grip || 0, b.plies.reduce((s, q) => s + q.t, 0)), row = boltRow(b.d, b.grade), need = row ? leastLength(row, { grip: Math.max(grip - (b.bolt.pack ? b.bolt.pack.head + b.bolt.pack.nut : 0), b.bolt.grip || 0), pack: b.bolt.pack }) : grip + NUT * b.d; if (b.bolt.length < need - 0.5 && !(worst.need - worst.has > need - b.bolt.length)) worst = { has: b.bolt.length, grip, need };
    }
    if (C.o.thread === 'X' && !idle(C.force)) { const no = g.bolts.find((b) => threadsIn(b)); if (no) R.open('boltShear', 'bolts', 'J3-1', 'threads-in', { mm: { l: no.bolt.length, s: bodyLeast(boltRow(no.d, no.grade), no.bolt.length), p: lastPlane(no) } }); }
    if (g.shared) R.open('boltBearing', 'support', 'J3.11', 'bolts-shared');
    if (C.used.size && !C.used.has(g) && g.bolts[0].plies.length > 1 && !idle(C.force)) R.open('boltShear', 'bolts', 'J3-1', 'bolts-apart');
  }
  if (worst.need) R.open('boltFit', 'bolts', '', 'bolt-short', { mm: { l: worst.has, g: worst.grip, min: worst.need } });
}

export function boltsInPlane(C, g, load, { from, conventional = null, place = 'bolts', at = (id) => id } = {}) {
  C.used.add(g);
  const { R } = C, L = loadAt(g, load), P = Math.hypot(L.Fx, L.Fy); if (P < TINY && Math.abs(L.Mz) < 1000) return { L, most: 0, planes: 0 };
  const st = boltSteel(C, g), k = carrying(g, from), sh = share(C, g, L);
  if (!k) { R.open('boltShear', place, 'J3-1', 'plies'); return { L, most: null }; }
  if (!sh) { R.open('boltShear', place, 'J3-1', 'bolt-moment'); return { L, most: null }; }
  const { d } = g, W3 = (v) => add(mul(g.e1, v[0]), mul(g.e2, v[1])), slipOn = !!C.o.slip, grip = g.bolts[0].plies.reduce((s, q) => s + q.t, 0), filler = k.fill.length ? Math.max(...k.fill.map((q) => q.t)) : 0, long = extent(g, [L.Fx, L.Fy]);
  // the holes, by Table J3.3 and J3.3(c), (d): what is not a standard hole, or a slot square to the force, needs a joint that does not slip
  let kind = 'std', along = false, bad = null;
  const rank = { std: 0, short: 1, over: 2, long: 3 };
  g.bolts.forEach((b, i) => { for (const q of b.plies) { const hk = B.holeKind(d, q.h); if (!hk) { bad = 'hole-size'; continue; } const dir = onFace(q.part, q.face, W3(sh.v[i])), turn = slotTurn(q.h, dir); if (rank[hk] > rank[kind]) kind = hk; if (turn !== null && turn < 80) along = true; if (!slipOn && (hk === 'over' || (turn !== null && turn < 80))) bad = bad || 'hole-slip'; } });
  if (bad) R.open('boltHoles', place, 'J3.2', bad);
  const one = st && B.boltShear({ d, stress: st, planes: k.planes, long: sh.plain ? long : 0, filler, grip });
  const fac = conventional ? conventional.C / g.bolts.length : 1, nBolts = g.bolts.length, conv = conventional ? [['C', conventional.C, ''], ['e', conventional.e, 'mm']] : [];
  const required = sh.plain ? P : sh.most, unit = {};
  if (one) {
    if (sh.plain) R.add('boltShear', place, S(one.eq, one.Rn * nBolts * fac, ...RUPTURE, [...one.inputs, ['n', nBolts, ''], ...conv]), P);
    else R.add('boltShear', place, S(one.eq, one.Rn, ...RUPTURE, [...one.inputs, ['n', nBolts, ''], ...(sh.C ? [['C', sh.C, '']] : sh.Cm ? [["C'", sh.Cm, 'mm']] : [])]), sh.most, { note: 'worst-bolt' });
  }
  // bearing and tearout, bolt by bolt, each ply with the force on it: the parts the force comes in by are pushed back
  const eff = g.bolts.map(() => (one ? one.Rn : Infinity)), shapes = new Map(); let all = !!one;
  for (const q of k.real) {
    const mat = steel(C, q.id, at(q.id)); if (!mat) { all = false; continue; }
    let sum = 0, worst = null;
    g.bolts.forEach((b, i) => {
      const y = b.plies[q.i], F = Math.hypot(...sh.v[i]); if (F < 1e-9) { eff[i] = Math.min(eff[i], Infinity); return; }
      const key = y.id + y.face; if (!shapes.has(key)) shapes.set(key, shapeOf(y.part, y.face, held(C.D, y.id)));
      const shape = shapes.get(key), dir = onFace(y.part, y.face, mul(W3(sh.v[i]), q.from ? -1 : 1)), h = { ...y.h, slot: y.h.slot && { run: y.h.slot.run, angle: y.h.slot.a || 0 } }, long90 = B.holeKind(d, y.h) === 'long' && slotTurn(y.h, dir) >= 80;
      const be = B.bearing({ d, t: y.t, fu: mat.fu, deform: C.o.deform, across: long90 }), c = B.clear(shape, h, dir, d), te = c.to ? B.tearout({ lc: c.lc, t: y.t, fu: mat.fu, deform: C.o.deform, across: long90 }) : null, s = te && te.Rn < be.Rn ? te : be;
      const cap = s.Rn / q.share; eff[i] = Math.min(eff[i], cap); sum += cap; const ratio = F / cap; if (!worst || ratio > worst.ratio) worst = { ratio, s, F: F * q.share, cap };
    });
    if (!worst) continue;
    if (sh.plain) R.add('boltBearing', at(q.id), S(worst.s.eq, sum * fac, ...RUPTURE, [...worst.s.inputs, ['n', nBolts, ''], ...conv]), P);
    else R.add('boltBearing', at(q.id), worst.s, worst.F, { note: 'worst-bolt' });
  }
  if (all && sh.plain && nBolts > 1) R.add('boltsTogether', place, S('J3.7', eff.reduce((s, v) => s + v, 0) * fac, ...RUPTURE, [['n', nBolts, ''], ...conv]), P);
  const Tb = B.pretension(st?.group, d);
  if (slipOn) { if (!Tb) R.open('boltSlip', place, 'J3-4', 'pretension'); else { const s = B.slip({ Tb, planes: k.planes, fillers: k.fill.length, hole: kind, along, cls: C.o.slip.class }); unit.slip = s; unit.Tb = Tb; } }
  return { L, sh, most: sh.most, planes: k.planes, one, stress: st, slip: unit.slip, Tb, v: sh.v, conventional: fac, required };
}
/** The rows for slip, once the pull on the group is known. */
export function slipRow(C, g, r, T = 0, place = 'bolts') {
  if (!r?.slip) return; const n = g.bolts.length, k = B.ksc({ T, Tb: r.Tb, n, method: C.method }), P = r.sh.plain ? Math.hypot(r.L.Fx, r.L.Fy) : r.most;
  C.R.add('boltSlip', place, S(T > 0 ? (C.method === 'ASD' ? 'J3-4, J3-5b' : 'J3-4, J3-5a') : 'J3-4', r.slip.Rn * k * (r.sh.plain ? n : 1), r.slip.phi, r.slip.omega, [...r.slip.inputs, ...(T > 0 ? [['k_{sc}', k, '']] : []), ...(r.sh.plain ? [['n', n, '']] : [])]), P);
}
/** How long the group is along the force. */
function extent(g, F) { const L = Math.hypot(...F); if (!(L > 0)) return 0; const s = g.pts.map((p) => (p[0] * F[0] + p[1] * F[1]) / L); return Math.max(...s) - Math.min(...s); }

/**
 * Bolts pulled along themselves: T from the force and the moments by the bolts' own middle, with the shear r (boltsInPlane) they also have, then each plate they bend.
 * plates [{ id, place, b, a, p(i), dh }]: b to the pulling part's face, a to the edge, p the length per bolt.
 */
export function boltsPulled(C, g, L, r, plates = [], place = 'bolts') {
  C.used.add(g);
  const st = r?.stress || boltSteel(C, g); if (!st) return null;
  // the pull is shared as a plane over the bolts, through their middle: any pattern, turned any way
  const n = g.bolts.length, sum = (f) => g.pts.reduce((q, p) => q + f(p), 0), X = sum((p) => p[0] ** 2), Y = sum((p) => p[1] ** 2), XY = sum((p) => p[0] * p[1]), det = X * Y - XY * XY, bends = Math.abs(L.Mx) + Math.abs(L.My) > 1000;
  let bx = 0, by = 0;
  if (bends && det > 1e-6 * (X + Y) ** 2) { bx = (-L.My * Y - L.Mx * XY) / det; by = (L.Mx * X + L.My * XY) / det; }
  else if (bends) {   // one line of bolts bends along itself only
    const a = Math.atan2(2 * XY, X - Y) / 2, c = Math.cos(a), s = Math.sin(a), I = X + Y, about = L.Mx * s - L.My * c, other = L.Mx * c + L.My * s;
    if (!(I > 1) || Math.abs(other) > 1000 + 1e-3 * Math.abs(about)) { C.R.open('boltTension', place, 'J3-1', 'bolt-moment'); return null; }
    bx = about * c / I; by = about * s / I;
  }
  const way = Math.sign(L.Fz) || 1, T = g.pts.map((p) => way * (L.Fz / n + bx * p[0] + by * p[1])), i = T.reduce((w, v, k) => (v > T[w] ? k : w), 0), most = T[i]; if (most < TINY) return { T, most: 0 };
  const planes = r?.planes || 1, frv = r?.v ? Math.hypot(...r.v[i]) / planes / B.area(g.d) : 0, Fnv = r?.one?.Fnv ?? st.fnv, alone = B.boltTension({ d: g.d, stress: st }), av = (C.method === 'ASD' ? 0.5 : 0.75) * Fnv;
  const s = frv > 0.3 * av && most / B.area(g.d) > 0.3 * (C.method === 'ASD' ? 0.5 : 0.75) * st.fnt ? B.boltBoth({ d: g.d, stress: st, frv, method: C.method, Fnv }) : alone;
  C.R.add('boltTension', place, s, most, { note: 'worst-bolt' }); snugPull(C, st, place);
  const Bc = available(C.method, s);
  for (const q of plates) {
    const mat = steel(C, q.id, q.place); if (!mat) continue;
    if (pulledSlot(g, q.id)) { C.R.open('prying', q.place, 'M 9-26', 'pulled-slot'); continue; }
    const y = prying({ B: Bc, t: q.t, fu: mat.fu, b: q.b, a: q.a, p: tributary(q.before, q.after, q.b), d: g.d, dh: q.dh, method: C.method });
    if (y.why) { C.R.open('prying', q.place, 'M 9-26', y.why); continue; }
    C.R.add('prying', q.place, S('M 9-26 to 9-30', C.method === 'ASD' ? y.T * 2 : y.T / 0.75, ...RUPTURE, y.inputs), most, { note: 'worst-bolt' });
  }
  return { T, most, tension: Math.abs(L.Fz) };
}

/** Gross and net shear of a plate, a leg or a web along its bolt lines, and the block shear that takes the bolts out. u: the force on the part (world). holes: those of the joint. */
export function plateShear(C, { id, place, face, holes, u, force, share: k = 1, width = null, nonuniform = false, block = true, net = true, gross = true }) {
  if (force < TINY) return; const mat = steel(C, id, place), part = C.D.parts.get(id)?.part; if (!mat) return; if (!part || !holes.length) { C.R.open('plateShear', place, 'J4-3', 'no-bolts'); return; }
  const t = thick(part, face), d2 = onFace(part, face, u), F = force * k, sh = shapeOf(part, face, held(C.D, id)), A = E.across(sh, holes.map(asHole), d2);
  let worst = null;
  for (const l of A.lines) { const c = width === null ? chord(part, face, [l.back.h.x, l.back.h.y], d2)?.width : width; if (!c) continue; const Lnet = c - l.q.reduce((s, q) => s + holeAlong(q.h, A.d), 0); if (!worst || Lnet < worst.net) worst = { gross: c, net: Lnet }; }
  if (!worst) { C.R.open('plateShear', place, 'J4-3', 'shape'); return; }
  if (gross) C.R.add('shearYield', place, E.grossShear({ A: worst.gross * t, fy: mat.fy }), F);
  if (net) C.R.add('shearRupture', place, E.netShear({ A: Math.max(0, worst.net) * t, fu: mat.fu }), F);
  if (block) blockRow(C, { id, place, sh, holes, d2, t, mat, F, nonuniform });
}
const asHole = (h) => ({ ...h, slot: h.slot && h.slot.angle === undefined ? { run: h.slot.run, angle: h.slot.a || 0 } : h.slot });
const holeAlong = (h, d) => { const a = (h.slot?.angle || 0) * Math.PI / 180; return E.netHole(h) + (h.slot?.run ? h.slot.run * Math.abs(Math.cos(a) * d[0] + Math.sin(a) * d[1]) : 0); };
export function blockRow(C, { place, sh, holes, d2, t, mat, F, nonuniform }) { const b = E.blockPaths(sh, holes.map(asHole), d2, { t, fy: mat.fy, fu: mat.fu, nonuniform }); if (b.length) C.R.add('blockShear', place, b[0], F, { note: 'path-' + b[0].path.toLowerCase() }); return b[0] || null; }
export function thick(part, face) { const k = part.profile; return k.kind === 'PL' ? k.t : k.kind === 'RHS' || k.kind === 'CHS' ? k.t : k.kind === 'L' ? k.t : face === 'web' ? k.tw ?? k.t : k.tf ?? k.t; }

/** A plate pulled or pushed along u through its bolts. force > 0 pulls. Lc: the free length when it is pushed, K with it. whole: the plate's own width (else no more than Whitmore's). */
export function plateTension(C, { id, place, face, holes, u, force, share: k = 1, Lc = 0, limitWidth = Infinity, U = 1, area = null }) {
  if (Math.abs(force) < TINY) return; const mat = steel(C, id, place), part = C.D.parts.get(id)?.part; if (!mat) return; if (!part || !holes.length) { C.R.open('tensionYield', place, 'J4-1', 'no-bolts'); return; }
  const t = thick(part, face), d2 = onFace(part, face, u), F = Math.abs(force) * k, sh = shapeOf(part, face, held(C.D, id)), A = E.across(sh, holes.map(asHole), d2), c = chord(part, face, [A.lines[0].back.h.x, A.lines[0].back.h.y], A.n);
  if (!c) { C.R.open('tensionYield', place, 'J4-1', 'shape'); return; }
  const w = Math.min(c.width, limitWidth);
  if (force > 0) {
    C.R.add('tensionYield', place, E.grossTension({ A: area ? area.g : w * t, fy: mat.fy }), F);
    const nw = E.netWidth(A, w).net; C.R.add('tensionRupture', place, E.netTension({ A: area ? Math.max(0, area.g - (w - nw) * t) : nw * t, fu: mat.fu, U }), F); blockRow(C, { place, sh, holes, d2, t, mat, F });
  } else C.R.add('compression', place, E.compression({ A: w * t, r: t / Math.sqrt(12), Lc, fy: mat.fy }), F);
}

/** ductile: 1.25 for a gusset's edge (Manual, Part 13): the greater of the peak and 1.25 times the average, so that the stress can even out. */
/** A weld with a force F at P and a moment M (world), and its least size (Table J2.4) and greatest (J2.2b). load n: square to the plane its lines are in. */
export function weldRows(C, w, place, { F, P, M = [0, 0, 0] }, n, { sizes = true, ductile = 1, edge = 0 } = {}) {
  const { R } = C, any = len(F) > TINY || len(M) > 1000;
  if (w.kind === 'cjp') { C.say('cjp'); return null; }   // with matching filler metal the base metal governs (Table J2.5), and it has its own rows
  const throat = w.kind === 'pjp' ? w.size : 0;
  if (w.kind !== 'fillet' && w.kind !== 'pjp') { R.open('weld', place, 'J2-4', 'weld-kind'); return null; }
  if (!(w.size > 0)) { R.open('weld', place, 'J2-4', 'weld-size'); return null; }
  if (!w.known || !w.lines.length) { R.open('weld', place, 'J2-4', 'weld-lines'); return null; }
  if (sizes) weldSizes(C, w, place, edge);
  const q = weldPlane(w.lines, n); if (!q) { R.open('weld', place, 'J2-4', 'weld-plane'); return null; }
  const L = loadAt(q, { F, P, M }), segs = q.flat.map(([a, b]) => ({ a, b, w: w.size, n: w.sides, throat })), P2 = Math.hypot(L.Fx, L.Fy), still = Math.abs(L.Mx) + Math.abs(L.My) + Math.abs(L.Mz) < 0.01 * len(F) + 1000, inPlane = Math.abs(L.Fz) < TINY && Math.abs(L.Mx) < 1000 && Math.abs(L.My) < 1000;
  if (!any) return { q, L, segs };
  // lines that all run one way, with the force through their middle: strain compatible, so the angle of the force counts (J2.4(b)(1))
  const dirs = segs.map((q) => { const l = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]); return [(q.b[0] - q.a[0]) / l, (q.b[1] - q.a[1]) / l, l]; });
  if (!throat && still && len(F) > TINY && dirs.every((d) => Math.abs(d[0] * dirs[0][1] - d[1] * dirs[0][0]) < 0.01)) {
    const a = Math.acos(Math.min(1, Math.abs(dirs[0][0] * L.Fx + dirs[0][1] * L.Fy) / len(F))) * 180 / Math.PI, most = Math.max(...dirs.map((d) => d[2])), all = dirs.reduce((s, d) => s + d[2], 0), one = W.line({ length: most, w: w.size, n: w.sides, fexx: C.o.fexx, angle: a });
    R.add('weld', place, { ...one, Rn: one.Rn * all / most, inputs: one.inputs.map((i) => (i[0] === 'l' ? ['l', all, 'mm'] : i)) }, len(F) * ductile, { note: ductile > 1 ? 'ductile' : null }); return { q, L, segs };
  }
  if (!throat && inPlane && C.o.weldMethod === 'ic') {
    const r = W.instant(segs, [L.Fx, L.Fy], L.Mz, C.o.fexx); if (!r) { R.open('weld', place, 'J2-4', 'weld-ic'); return null; }
    if (P2 > TINY) R.add('weld', place, S('J2-4, J2-5', r.Rn, ...RUPTURE, [['w', w.size, 'mm'], ['l', W.props(segs).L, 'mm'], ['F_{EXX}', C.o.fexx, 'MPa'], ['e', Math.abs(L.Mz) / P2, 'mm']]), P2); else R.add('weld', place, S('J2-4, J2-5', r.Mn, ...RUPTURE, [['w', w.size, 'mm'], ['l', W.props(segs).L, 'mm'], ['F_{EXX}', C.o.fexx, 'MPa']]), Math.abs(L.Mz), { unit: 'Nmm' });
    return { q, L, segs };
  }
  const e = W.elastic(segs, L); if (!e) { R.open('weld', place, 'J2-4', 'weld-moment'); return null; }
  const most = Math.max(e.most, ductile > 1 ? ductile * (e.most + e.least) / 2 : 0), s = W.elasticLimit(C.o.fexx), tens = throat && Math.abs(L.Fz) + Math.abs(L.Mx) + Math.abs(L.My) > TINY && P2 < TINY && Math.abs(L.Mz) < 1000;   // a partial penetration weld that is only pulled: Table J2.5, 0.80 / 1.88; with shear in it, the shear's 0.75 / 2.00
  R.add('weld', place, S(s.eq, s.Rn, ...(tens ? [0.8, 1.88] : RUPTURE), [[throat ? 'E' : 'w', w.size, 'mm'], ['l', e.length, 'mm'], ...s.inputs]), most, { unit: 'MPa', note: most > e.most ? 'ductile' : 'elastic' });
  return { q, L, segs, most: e.most };
}
/** edge: the thickness of the part whose edge the fillet runs along, when it does (a lap): J2.2b. In a T there is no greatest size. */
export function weldSizes(C, w, place, edge = 0) {
  if (w.kind !== 'fillet' && w.kind !== 'pjp') return;
  const a = C.D.parts.get(w.a), b = C.D.parts.get(w.b), ta = joined(a, w), tb = joined(b, w), t = Math.min(ta, tb);
  if (w.kind === 'pjp') C.R.limit('weldThroatMin', place, 'J2.3', w.size, W.minThroat(t), { unit: 'mm', least: true, inputs: [['t', t, 'mm']] });
  else C.R.limit('weldMin', place, 'J2.4', w.size, W.minFillet(t), { unit: 'mm', least: true, inputs: [['t', t, 'mm']] });
  if (w.kind === 'fillet' && edge > 0) C.R.limit('weldMax', place, 'J2.2b', w.size, W.maxFillet(edge), { unit: 'mm', inputs: [['t', edge, 'mm']] });
}
/** The thickness a weld meets: a column's flange or web, whichever is there. */
function joined(p, w) { const k = p.prof; if (k.kind !== 'I') return k.t ?? k.tw ?? k.tf; const l = w.lines[0]; if (!l) return Math.min(k.tf, k.tw); const v = Math.abs(atFace(p.part, 'web', mul(add(l[0], l[1]), 0.5))[1]); return v > (k.d / 2 - k.tf * 1.5) ? k.tf : k.tw; }

export const kipText = (n) => n / KIP;
export { add, sub, mul, dot, cross, norm, len, loadAt, shapeOf, onFace, atFace, chord };
