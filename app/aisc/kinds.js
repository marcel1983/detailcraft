/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/kinds.js — what is checked in each kind of connection, to ANSI/AISC 360-22 and the 16th edition Manual. No DOM. N, mm.
 *
 * defineCheck(type, fn(C, D)): fn adds rows to C.R for the forces C.F (joints.js context). A kind without one answers one "not checked" row, and so must whatever a
 * recipe meets and does not know: C.R.open(limit state, place, equation, why). A new kind: describe.js has its bolts, plates and welds; call boltsInPlane, plateShear,
 * plateTension and weldRows with the force and its place, and open() the rest.
 *
 * Forces at a member's end: N pulls the member away from the joint, V pushes it against its own v axis (down, for a beam), H along its u axis, M > 0 pulls at the top.
 */
import { baseHost, webStrip } from '../anchor/base.js';
import { toWorld } from '../geom.js';
import { S, IN, KSI, RUPTURE, YIELD, available } from './strength.js';
import { TINY, steel, boltSteel, boltsInPlane, boltsPulled, slipRow, slotTurn, plateShear, plateTension, blockRow, weldRows, weldSizes, thick, held, add, sub, mul, dot, cross, norm, len, loadAt, shapeOf, onFace, atFace, chord } from './joints.js';
import { weldPlane } from './describe.js';
import { kindAsk, kindHas } from '../conn-kinds.js';
import { pastEnd } from '../conn-meet.js';
import * as EL from './elements.js';
import * as BG from './boltgroup.js';
import * as BO from './bolts.js';
import * as W from './weldgroup.js';
import * as H from './hss.js';
import * as BP from './base.js';
import * as FF from './flange-forces.js';
import { stiffenersAt, fits, carry, doublers } from './stiffeners.js';
import * as GU from './gusset.js';

const CHECKS = new Map(), WAYS = new Map();
/** when(c): for the connections of the kind that are made this way only (a method of extendKind); the kind's own check is for the rest. The last one that fits counts, and may call the one before it. */
export function defineCheck(type, fn, when = null) {
  if (when) { (WAYS.get(type) || WAYS.set(type, []).get(type)).unshift({ fn, when }); return; }
  if (CHECKS.has(type)) throw new Error('aisc: "' + type + '" has two checks'); CHECKS.set(type, fn);
}
export const checkOf = (type, conn = null) => (conn && WAYS.get(type)?.find((w) => w.when(conn))?.fn) || CHECKS.get(type) || null;

// ---------------------------------------------------------------------------------------------------------------- a member's end

/** A member's end in the model: out of the joint along it (`away`), down against its v axis, across along u, and the points of its line. */
export function endOfMember(D, id, end) {
  const p = D.parts.get(id); if (!p) return null; const f = p.part.frame, v0 = p.part.voff || 0;
  return { p, prof: p.prof, f, away: end === 'end' ? mul(f.x, -1) : f.x, up: f.v, u: f.u, on: (s) => toWorld(f, s, 0, 0, v0), s: (q) => dot(sub(q, toWorld(f, 0, 0, 0, v0)), f.x) };
}
/** The force and the moment a member's end puts on its joint. */
export const forceOf = (C, m) => ({ F: add(add(mul(m.away, C.F.N), mul(m.up, -C.F.V)), mul(m.u, C.F.H)), M: mul(cross(m.up, m.away), C.F.M) });
export const uses = (C, list) => { for (const k of ['V', 'N', 'M', 'H']) if (Math.abs(C.F[k]) > (k === 'M' ? 1000 : TINY) && !list.includes(k)) C.R.open('force' + k, 'joint', '', 'force-' + k.toLowerCase()); };
export const groupOf = (D, a, b) => D.groups.filter((g) => g.ids.includes(a) && g.ids.includes(b));
export const weldsOf = (D, a, b) => D.welds.filter((w) => (w.a === a && w.b === b) || (w.a === b && w.b === a));
export const holesOf = (g, id) => g.bolts.flatMap((b) => b.plies.filter((q) => q.id === id).map((q) => q.h)), faceOf = (g, id) => g.bolts[0].plies.find((q) => q.id === id)?.face;
export const kOf = (k) => k.tf + (k.r || 0);
/** From a point on a member to its nearer end. */
export const toEnd = (part, q) => { const x = dot(sub(q, toWorld(part.frame, 0, 0, 0, part.voff || 0)), part.frame.x); return Math.min(x, part.length - x); };

/** What a load through its web, in its plane, does to a beam or a column of I section: yielding, crippling, and the flange's bending when it is pulled. P > 0 pulls. */
export function webForces(C, id, place, { P, lb, at, wide = 0, pair = false, thick: thickOn = lb }) {
  const m = C.D.parts.get(id), k = m.prof, st = steel(C, id, place); if (!st || Math.abs(P) < TINY) return;
  const end = toEnd(m.part, at), o = { fyw: st.fy, fyf: st.fy, tw: k.tw, tf: k.tf, d: k.d, bf: k.bf, k: kOf(k), lb, end };
  const all = []; if (P > 0 && wide) all.push(['flangeBending', FF.localBending({ ...o, b: wide })]); all.push(['webYielding', FF.webYielding(o)]);
  if (P < 0) { all.push(['webCrippling', FF.webCrippling(o)]); if (pair) all.push(['webBuckling', FF.webBuckling({ ...o, h: k.d - 2 * kOf(k) })]); }
  concentrated(C, m, place, { P, lb, at, wide, thick: thickOn, end, all });
}
/** Limit states of a member under a force across it, [[name, strength]], with what the connection's own stiffeners add to those that are over. */
export function concentrated(C, m, place, { P, lb, at, wide = 0, thick: thickOn, end, all }) {
  const k = m.prof;
  // the connection's own stiffeners at this level take what is over (J10, J10.8): what the column alone does not hold, for the states they are the right kind for
  const need = Math.abs(P), have = (s) => available(C.method, s), T = stiffenersAt(C, { sup: m, at, lb }), over = all.filter(([, s]) => s && need > have(s)), good = T ? over.filter(([key]) => fits(key, T, k)) : [];
  const add = good.length ? carry(C, m, T, { P, R: need - Math.min(...good.map(([, s]) => have(s))), t: thickOn, wide, end }).A : 0, doubled = [...C.D.parts.keys()].some((q) => q.startsWith(C.D.conn.id + '.db'));
  for (const [key, s] of all) {
    if (!s) continue; const helped = good.some(([q]) => q === key), more = C.method === 'ASD' ? add * s.omega : add / s.phi;
    if (helped) C.R.add(key, place, { ...s, eq: s.eq + ', J10.8', Rn: s.Rn + more, inputs: [...s.inputs, ['R_{st}', more, 'N']] }, need, { note: 'stiffeners-add' });
    else if (need > have(s) && doubled && !T && key !== 'flangeBending') C.R.open(key, place, s.eq, 'doubler-web');
    else C.R.add(key, place, s, need, T && need > have(s) ? { note: 'stiffeners-not' } : {});
  }
}
/** A flange or a web that bolts pull: prying by the distance from its web. */
export function pulledFlange(g, id, D) {
  const p = D.parts.get(id), k = p?.prof, face = faceOf(g, id); if (!k || k.kind !== 'I' || face === 'web') return null;
  const hs = holesOf(g, id), y = Math.min(...hs.map((h) => Math.abs(h.y))), t = k.tf, xs = [...new Set(hs.map((h) => Math.round(h.x)))].sort((a, b) => a - b), s = spacing(xs);
  return { id, place: 'support-flange', t, b: y - k.tw / 2, a: k.bf / 2 - Math.max(...hs.map((h) => Math.abs(h.y))), before: s / 2, after: Math.min(s / 2, Math.max(0, Math.min(xs[0], p.part.length - xs[xs.length - 1]))), dh: Math.max(...hs.map((h) => h.d)) };
}
export const spacing = (xs) => (xs.length > 1 ? Math.min(...xs.slice(1).map((v, i) => v - xs[i])) : Infinity);

export const extentAlong = (g, dir) => { const s = g.bolts.map((b) => dot(b.at, dir)); return Math.max(...s) - Math.min(...s); };
/** From the face of an I section's web to the center of gravity of the half of the section on that side. */
const halfCentre = (k) => { const hw = k.d - 2 * k.tf; return (2 * k.bf / 2 * k.tf * k.bf / 4 + hw * k.tw * k.tw / 8) / (k.bf * k.tf + hw * k.tw / 2) - k.tw / 2; };
/**
 * A beam pulled by its web alone, or by all of its parts (all: a splice): what the holes leave of its section, with the shear lag of Table D3.1. The part of the area that is held is
 * always enough of a U (D3), and a web with bolts one behind another has case 2. l: the length of the joint along the beam.
 */
export function memberPull(C, m, N, { out = 0, l = 0, held: Aw = null, all = false, U: given = 0 }) {
  if (N < TINY) return null; const k = m.prof, st = steel(C, m.p.id, 'member-section'); if (!st) return null;
  const U = all ? 1 : Math.max(given, (Aw ?? (k.d - 2 * k.tf) * k.tw) / k.area, k.kind === 'I' && l > 0 && Aw === null ? 1 - halfCentre(k) / l : 0), s = EL.netTension({ A: k.area - out, fu: st.fu, U });
  C.R.add('tensionYield', 'member-section', EL.grossTension({ A: k.area, fy: st.fy }), N); C.R.add('tensionRupture', 'member-section', { ...s, inputs: [...s.inputs, ...(l > 0 && !all ? [['l', l, 'mm']] : [])] }, N); return s;
}
/** What the holes of a group take out of a web or a flange, mm². */
export const holesOut = (part, face, hs, u) => { if (!hs.length) return 0; const A = EL.across({ edges: [], holes: [] }, hs, onFace(part, face, u)), w = 1e5; return (w - EL.netWidth(A, w).net) * thick(part, face); };

/** The web of a beam at its bolts or its weld: block shear, shear on what the cope and the holes leave, and its bending at the cope. lc: how long the connection is along the beam's depth; lap: what an angle's weld covers of the web { deep, wide } and where its lower end is. */
export function beamWeb(C, m, g, F, e0, { lc = 0, lap = null } = {}) {
  const D = C.D, part = m.p.part, k = m.prof, st = steel(C, m.p.id, 'beam-web'); if (!st) return;
  const V = Math.abs(C.F.V), end = m.away === m.f.x ? 'start' : 'end', copes = (part.cuts || []).filter((c) => c.kind === 'cope' && c.end === end), of = (s) => copes.find((c) => c.side === s) || null, top = of('top'), bot = of('bottom');
  const dc = (c) => (c ? Math.max(c.depth, c.depthIn || 0) : 0), hc = k.d - dc(top) - dc(bot);
  if (V > TINY && lc > 0 && lc < Infinity && lc < (k.d - 2 * kOf(k)) / 2 - 0.5) C.say('end-short');
  if (g && V > TINY) { const rows = {}; for (const h of holesOf(g, m.p.id)) (rows[Math.round(h.x)] ||= []).push(h); const out = Math.max(...Object.values(rows).map((l) => l.reduce((s, h) => s + EL.netHole(h), 0))); C.R.add('shearRupture', 'beam-web', EL.netShear({ A: Math.max(0, hc - out) * k.tw, fu: st.fu }), V); }
  if (copes.length && k.kind !== 'I') C.R.open('copedBending', 'beam-web', 'M 9-9', 'shape');
  if (copes.length && k.kind === 'I') {
    if (V > TINY) {
      C.R.add('shearYield', 'beam-web', EL.grossShear({ A: hc * k.tw, fy: st.fy }), V);
      const xEnd = Math.max(...copes.map((c) => c.length)), x = end === 'start' ? xEnd : part.length - xEnd, e = Math.abs(x - m.s(e0)), s = EL.coped({ d: k.d, tw: k.tw, bf: k.bf, tf: k.tf, top: top && { c: top.length, dc: dc(top) }, bottom: bot && { c: bot.length, dc: dc(bot) }, fy: st.fy });
      if (copes.some((c) => c.depthIn > 0 && Math.abs(c.depthIn - c.depth) > 0.05)) C.R.open('copedBending', 'beam-web', 'M 9-9', 'cope-sloped');
      else if (!(top && bot) && lc < hc / 2 - 0.5) C.R.open('copedBending', 'beam-web', 'M 9-10', 'cope-short', { mm: { l: lc, min: hc / 2 } });   // the Manual's method, page 9-8
      else C.say('cope-braced'), C.R.add('copedBending', 'beam-web', { ...s, Rn: s.Rn / e, inputs: [...s.inputs, ['e', e, 'mm']] }, V);
    }
  }
  if (g && len(F) > TINY) {   // block shear by the way the bolts push the web: only where an edge is free
    const sh = shapeOf(part, 'web', held(D, m.p.id)), hs = holesOf(g, m.p.id), rows = new Set(hs.map((h) => Math.round(h.x))).size;
    const row = (q, un) => blockRow(C, { place: 'beam-web', sh, holes: hs, d2: onFace(part, 'web', mul(q, -1)), t: thick(part, 'web'), mat: st, F: len(q), nonuniform: rows > 1 && un });   // a straight pull is even over the block (Ubs 1)
    if (!row(F, V > TINY) && C.F.N > TINY && V > TINY) row(mul(m.away, dot(F, m.away)), false);   // the slanted force meets a flange: its pull alone still reaches the end
    if (Math.abs(C.F.N) > TINY && V > TINY) C.say('block-resultant');
  }
  if (lap && len(F) > TINY) {   // an angle welded on the web: down from the cope along the weld at its toe and back under it; or all of it pulled out
    const pull = (path, Av, At, P) => C.R.add('blockShear', 'beam-web', S('J4-5', Math.min(0.6 * st.fu, 0.6 * st.fy) * Av + st.fu * At, ...RUPTURE, [['F_y', st.fy, 'MPa'], ['F_u', st.fu, 'MPa'], ['A_{gv}', Av, 'mm2'], ['A_{nv}', Av, 'mm2'], ['A_{nt}', At, 'mm2'], ['U_{bs}', 1, '']]), P, { note: 'path-' + path });
    const N = Math.max(0, C.F.N), P = Math.hypot(V, N), a = V > TINY && top ? Math.min(0.6 * st.fu, 0.6 * st.fy) * Math.max(0, lap.foot - dc(top)) * k.tw + st.fu * lap.wide * k.tw : Infinity, b = N > TINY ? Math.min(0.6 * st.fu, 0.6 * st.fy) * 2 * lap.wide * k.tw + st.fu * lap.deep * k.tw : Infinity;
    if (a < Infinity && a <= b) pull('l', Math.max(0, lap.foot - dc(top)) * k.tw, lap.wide * k.tw, P); else if (b < Infinity) pull('u', 2 * lap.wide * k.tw, lap.deep * k.tw, P);
    if (N > TINY && V > TINY) C.say('block-resultant');
  }
}

// ---------------------------------------------------------------------------------------------------------------- shear tab

/** Square to a plate. */
const pn = (p) => p.part.frame.v;
/** The plate and the web lie side by side: that small lap is left out, as in the Manual's method, so the force runs in the plate's own plane. */
export function shearTab(C, D, { concentric = false } = {}) {
  const c = D.conn, plate = C.own('plate'), m = endOfMember(D, c.beam, c.end), sup = D.parts.get(c.column);
  if (!plate || !m || !sup) return C.R.open('joint', 'joint', '', 'not-built');
  if (!['I', 'C'].includes(m.prof.kind)) return C.R.open('joint', 'joint', '', 'shape');
  if (!concentric) uses(C, ['V', 'N', 'H']);
  const g = groupOf(D, plate.id, c.beam)[0], thru = !concentric && D.params.tubeWay === 2; let w = weldsOf(D, plate.id, c.column).find((x) => !x.hand) || weldsOf(D, plate.id, c.column)[0];
  if (!g) return C.R.open('boltShear', 'bolts', 'J3-1', 'no-bolts');
  if (Math.abs(C.F.H) > TINY) C.R.open('plateWeak', 'plate', '', 'force-h');
  if (thru && w) w = nearWall(m, sup, plate, w);
  if (!w || !w.lines.length) { C.R.open('weld', 'weld-support', 'J2-4', 'weld-lines'); w = { ...(w || { kind: 'none', size: 0 }), lines: [nearEdge(plate.part, m.away)], lost: true }; }   // the plate, its bolts and the beam still have their rows
  const wc = lineMiddle(w.lines), P0 = m.on(m.s(wc)), P = add(P0, mul(pn(plate), dot(sub(wc, P0), pn(plate)))), F = add(mul(m.away, concentric ? 0 : C.F.N), mul(m.up, -C.F.V)), V = Math.abs(C.F.V), N = concentric ? 0 : C.F.N;
  const pl = plate.part, st = steel(C, plate.id, 'plate'), tp = plate.prof.t, holes = holesOf(g, plate.id), up2 = onFace(pl, 'plate', m.up), A = EL.across({ edges: [], holes: [] }, holes, up2), nl = A.lines.length, d = g.d;
  // a: from the weld to the first bolt line; e: to the group's middle; l: the plate's depth at its bolts
  const near = g.bolts.map((b) => Math.abs(dot(sub(b.at, P), m.away))), a = Math.min(...near), e = Math.abs(dot(sub(g.c, P), m.away)), first = g.bolts[near.indexOf(a)], ch = chord(pl, 'plate', atFace(pl, 'plate', first.plies.find((q) => q.id === plate.id).at), up2), l = ch?.width || 0;
  const n = g.bolts.length, tw = m.prof.tw, kinds = g.bolts.flatMap((b) => b.plies.map((q) => ({ k: BO.holeKind(d, q.h), turn: slotTurn(q.h, onFace(q.part, q.face, m.away)) }))), std = kinds.every((q) => q.k === 'std'), sslt = kinds.every((q) => q.k === 'std' || (q.k === 'short' && q.turn < 10)) && !std;   // the Manual's Part 10: short slots that run along the beam, not up and down
  const leh = Math.min(...g.bolts.flatMap((b) => b.plies.map((q) => sideEdge(D, q, m.away)))), pitches = nl === 1 ? A.lines[0].q.slice(1).map((q, i) => q.s - A.lines[0].q[i].s) : [];
  const tmax = (count) => (count <= 5 ? (sslt ? Infinity : d / 2 + IN / 16) : sslt ? d / 2 + IN / 16 : d / 2 - IN / 16), thinOk = (t) => t <= tmax(nl === 1 ? n : n / nl) + 0.05;
  const why = nl !== 1 ? 'st-lines' : n < 2 || n > 12 ? 'st-count' : pitches.some((p) => Math.abs(p - 3 * IN) > 2) ? 'st-pitch' : a > 3.5 * IN + 0.5 ? 'st-a' : !(std || sslt) ? 'st-holes' : leh < 2 * d - 0.5 ? 'st-leh' : !(thinOk(tp) || thinOk(tw)) ? 'st-thick' : Math.abs(N) > TINY ? 'st-axial' : null;
  const conventional = !concentric && !why, load = { F, P: concentric || conventional ? g.c : P };
  C.say('tab-lap');
  if (!concentric) C.say(conventional ? 'st-conventional' : 'st-extended', conventional ? {} : { why });
  else C.say('fr-tab');
  const eBolt = conventional ? (n <= 5 || sslt ? a / 2 : a) : e, ic = conventional ? BG.instant(g.pts, onAxes(g, F), len(F) * eBolt) : null;
  const r = boltsInPlane(C, g, load, { from: new Set([c.beam]), conventional: conventional && ic ? { C: ic.C, e: eBolt } : null, at: (id) => (id === plate.id ? 'plate' : 'beam-web') });
  slipRow(C, g, r);
  // the plate
    if (V > TINY) plateShear(C, { id: plate.id, place: 'plate', face: 'plate', holes, u: mul(m.up, -Math.sign(C.F.V)), force: V, nonuniform: nl > 1 });
  if (Math.abs(N) > TINY) plateTension(C, { id: plate.id, place: 'plate', face: 'plate', holes, u: mul(m.away, Math.sign(N)), force: N, Lc: 1.2 * a });
  if (V > TINY && Math.abs(N) > TINY) { const sh = shapeOf(pl, 'plate', held(D, plate.id)); if (st) blockRow(C, { place: 'plate', sh, holes, d2: onFace(pl, 'plate', F), t: tp, mat: st, F: len(F), nonuniform: true }); }
  if (st && l > 0 && !concentric && !conventional && V > TINY) {
    const mc = EL.plateBending({ t: tp, d: l, Lb: a, Cb: 1.84, fy: st.fy }), vc = EL.grossShear({ A: l * tp, fy: st.fy }), M = V * a;
    if (Math.abs(N) > TINY) { const pc = EL.grossTension({ A: l * tp, fy: st.fy }), x = M / available(C.method, mc) + (N / available(C.method, pc)) ** 2 + (V / available(C.method, vc)) ** 4; C.R.limit('plateTogether', 'plate', 'M 9-1', x, 1, { inputs: [['V_r', V, 'N'], ['V_c', available(C.method, vc), 'N'], ['M_r', M, 'Nmm'], ['M_c', available(C.method, mc), 'Nmm'], ['P_r', Math.abs(N), 'N'], ['P_c', available(C.method, pc), 'N']] }); }
    else C.R.limit('plateTogether', 'plate', 'M 10-8', (V / available(C.method, vc)) ** 2 + (M / available(C.method, mc)) ** 2, 1, { inputs: [['V_r', V, 'N'], ['V_c', available(C.method, vc), 'N'], ['a', a, 'mm'], ['M_r', M, 'Nmm'], ['M_c', available(C.method, mc), 'Nmm']] });
    const line = A.lines.find((x) => x.q.some((q) => q.h === first.plies.find((y) => y.id === plate.id).h)) || A.lines[0], zero = line.q.find((q) => q.h === first.plies.find((y) => y.id === plate.id).h).s;
    C.R.add('flexRupture', 'plate', EL.netBending({ Znet: EL.netModulus(tp, ch.a, ch.b, line.q.map((q) => ({ y: q.s - zero, w: EL.netHole(q.h) }))), fu: st.fu }), M, { unit: 'Nmm' });
    // thick plates only as far as the bolts hold what the plate can: a hinge in the plate, not a broken bolt (10-6, 10-7)
    const free = leh >= 2 * d - 0.5 && (nl === 1 ? thinOk(tp) || thinOk(tw) : nl === 2 ? thinOk(tp) && thinOk(tw) : false), bs = boltSteel(C, g), cm = BG.instant(g.pts, [0, 0], 1);
    if (!free && bs && cm) { const Mmax = bs.fnv / 0.9 * BO.area(d) * cm.Cm; C.R.limit('plateThickMax', 'plate', 'M 10-6', tp, 6 * Mmax / (st.fy * l * l), { unit: 'mm', inputs: [["C'", cm.Cm, 'mm'], ['M_{max}', Mmax, 'Nmm'], ['l', l, 'mm'], ['F_y', st.fy, 'MPa']] }); }
  }
  const tabBeam = () => { beamWeb(C, m, g, F, P, { lc: concentric ? Infinity : l }); if (!concentric) memberPull(C, m, N, { out: holesOut(m.p.part, 'web', holesOf(g, c.beam), m.away), l: extentAlong(g, m.away) }); };
  // the weld: 5/8 of the plate, so that the plate yields first; and its own strength
  const k58 = 0.625 * Math.max(1, 70 * KSI / C.o.fexx);   // the rule is for E70: weaker metal needs a larger weld, a stronger one is not counted
  if (w.kind === 'pjp' && !concentric) C.R.open('weldDuctile', 'weld-support', 'M 10', 'weld-kind');
  if (w.kind === 'fillet' && !concentric && st) { if (st.fy <= 50 * KSI + 0.5) { if (w.size > 0) C.R.limit('weldDuctile', 'weld-support', 'M 10', w.size, k58 * tp, { unit: 'mm', least: true, note: w.size < k58 * tp - 1e-6 ? 'weld-58' : null, vars: { mm: { w: k58 * tp, t: w.size / k58 } }, inputs: [['t_p', tp, 'mm'], ['F_{EXX}', C.o.fexx, 'MPa']] }); } else C.R.open('weldDuctile', 'weld-support', 'M 10', 'st-steel'); }
  if (w.lost) { C.R.open('support', 'support', '', 'weld-lines'); return tabBeam(); }
  const along = norm(sub(w.lines[0][1], w.lines[0][0]));   // the face it is on: square to the plate, whatever the beam's slope or skew
  if (thru) {   // both walls hold the plate: the near one takes the shear and its lever over the far one (Manual, Part 10; the plate's other end is not needed for it)
    const most = 1 + e / w.apart; C.say('thru-couple'); weldRows(C, w, 'weld-support', { F: add(mul(m.up, -C.F.V * most), mul(m.away, N)), P: wc }, norm(cross(along, pn(plate))));
    tabBeam(); return throughWall(C, D, { sup, w, V: V * most, N });
  }
  weldRows(C, w, 'weld-support', { F, P }, norm(cross(along, pn(plate))));
  tabBeam();
  tabSupport(C, D, { sup, plate, w, m, F, P, V, N, R: conventional || concentric ? V * (conventional ? a : 0) : V * e });
}
/** The weld of a plate that goes through a tube, at the wall on the beam's side: its lines on both sides of the plate, and how far apart the two walls are. */
function nearWall(m, sup, plate, w) {
  const k = sup.prof, B = k.kind === 'CHS' ? k.depth : Math.abs(dot(m.away, sup.part.frame.u)) > 0.7 ? k.b ?? k.width : k.h ?? k.depth, f = sup.part.frame, O = toWorld(f, dot(sub(m.on(0), f.o), f.x), 0, 0, sup.part.voff || 0), q = add(O, mul(m.away, B / 2)), on = add(q, mul(pn(plate), dot(sub(plate.part.frame.o, q), pn(plate))));
  const c = chord(plate.part, 'plate', atFace(plate.part, 'plate', on), onFace(plate.part, 'plate', f.x)); if (!c) return { ...w, lines: [], apart: B };
  return { ...w, lines: [[add(on, mul(f.x, c.a)), add(on, mul(f.x, c.b))]], sides: 2, known: Math.abs(2 * c.width - w.weld.length) <= Math.max(10, 0.05 * w.weld.length), apart: B };
}
/** The wall of a tube a plate goes through, along its weld. */
function throughWall(C, D, { sup, w, V, N }) {
  const k = sup.prof, st = steel(C, sup.id, 'support'); if (!st) return; const dw = H.designWall(sup.part.material, k), l = len(sub(w.lines[0][1], w.lines[0][0])); if (dw.factor < 1) C.say('design-wall');
  C.say('thru-slots'); if (D.info.tube === 'shared') { if (C.F.V < 0) C.R.open('support', 'support', '', 'thru-shared'); else C.say('thru-shared'); }
  if (V > TINY) { const [y, r] = H.wallShear({ t: dw.t, l, n: 2, fy: st.fy, fu: st.fu }); C.R.add('wallShearYield', 'support', y, V); C.R.add('wallShearRupture', 'support', r, V); }
  if (Math.abs(N) > TINY) C.R.open('wallPlastic', 'support', 'K2', 'thru-pull');
}
/** The edge of a flat plate that is farthest against `away`: where it would meet its support. */
function nearEdge(p, away) {
  const h = p.profile.b / 2, q = [[0, -h], [p.length, -h], [p.length, h], [0, h]].map(([s, u]) => toWorld(p.frame, s, u, 0, 0)), side = q.map((a, i) => [a, q[(i + 1) % 4]]);
  return side.reduce((b, e) => (dot(add(...e), away) < dot(add(...b), away) ? e : b));
}
const onAxes = (g, F) => [dot(F, g.e1), dot(F, g.e2)];
export const lineMiddle = (lines) => { const L = lines.reduce((s, [p, q]) => s + len(sub(q, p)), 0); return mul(lines.reduce((s, [p, q]) => add(s, mul(add(p, q), len(sub(q, p)) / 2)), [0, 0, 0]), 1 / L); };
/** From a hole to the free edge at either side, along the member: the nearer one. Infinity: none (the weld is there). */
export function sideEdge(D, q, axis) { const sh = shapeOf(q.part, q.face, held(D, q.id)), u = onFace(q.part, q.face, axis), L = Math.hypot(...u), p = [q.h.x, q.h.y], both = [1, -1].map((s) => EL.toEdge(sh.edges, p, [u[0] * s / L, u[1] * s / L])).filter((v) => v !== null); return both.length ? Math.min(...both) : Infinity; }

/** What a tab does to the steel it is welded to. R: the moment it brings to a tube's wall. */
export function tabSupport(C, D, { sup, plate, w, m, F, P, V, N, R }) {
  if (D.type === 'embed') return;   // a plate cast into concrete has its own rows (kinds-embed.js)
  if (D.params.pad > 0) C.R.open('support', 'support', 'J10', 'pad');
  const k = sup.prof, st = steel(C, sup.id, 'support'); if (!st) return;
  const l = w.lines.reduce((s, [p, q]) => s + len(sub(q, p)), 0), tp = plate.prof.t, c = lineMiddle(w.lines);
  if (k.kind === 'I') {
    const y = Math.abs(atFace(sup.part, 'web', c)[1]), onFlange = y > k.d / 2 - 1.5 * k.tf, t = onFlange ? k.tf : k.tw;
    if (V > TINY) C.R.add('baseShear', 'support', EL.netShear({ A: 2 * l * t, fu: st.fu }), V);
    if (Math.abs(N) > TINY) { if (onFlange) webForces(C, sup.id, 'support', { P: N, lb: l, at: P, wide: tp + 2 * w.size }); else C.R.open('webPlastic', 'support', 'M 9-45', 'support-web'); }
    if (onFlange && Math.abs(N) > TINY && Math.abs(atFace(sup.part, 'top', c)[1]) > k.tw) C.R.open('flangeBending', 'support', 'J10-1', 'off-web');
    return;
  }
  if (k.kind === 'RHS' || k.kind === 'CHS') {
    const dw = H.designWall(sup.part.material, k); if (dw.factor < 1) C.say('design-wall');
    if (V > TINY) { const [y, r] = H.wallShear({ t: dw.t, l, n: 2, fy: st.fy, fu: st.fu }); C.R.add('wallShearYield', 'support', y, V); C.R.add('wallShearRupture', 'support', r, V); }
    if (k.kind === 'CHS') { if (R > 0) C.R.open('wallMoment', 'support', 'K2-2b', 'round-moment'); if (Math.abs(N) > TINY) wallPull(C, sup, dw, st, { N, l, tp, at: P }); return; }
    const B = Math.abs(dot(m.away, sup.part.frame.u)) > 0.7 ? k.h ?? k.depth : k.b ?? k.width, q = H.shearTab({ B, t: dw.t, fy: st.fy, fu: st.fu, lp: l });
    C.R.limit('wallSlender', 'support', 'M 10', q.slender, q.limit, { inputs: [['b', B - 3 * dw.t, 'mm'], ['t', dw.t, 'mm'], ['F_y', st.fy, 'MPa']] });
    if (R > 0) C.R.add('wallMoment', 'support', q.S, R, { unit: 'Nmm' });
    if (Math.abs(N) > TINY) wallPull(C, sup, dw, st, { N, l, tp, at: P });
    return;
  }
  C.R.open('support', 'support', '', 'support-shape');
}
/** A plate along a tube, square to its wall. */
export function wallPull(C, sup, dw, st, { N, l, tp, at }) {
  const k = sup.prof, lend = toEnd(sup.part, at) - l / 2, eq = k.kind === 'CHS' ? 'K2-2a' : 'M 9-44', D = k.depth || k.d;
  if (k.kind === 'CHS') { const bad = H.roundLimits({ D, t: dw.t, fy: st.fy, fu: st.fu }); if (bad) return C.R.open('wallPlastic', 'support', eq, bad); }
  // the stress along the tube itself is not known here: with none (Qf 1), and with the tube at its yield (U 1: Qf 0.4, K1-3)
  const s = (Qf) => (k.kind === 'CHS' ? H.longitudinalRound({ D, t: dw.t, fy: st.fy, lb: l, tp, lend, Qf }) : H.longitudinalFlat({ B: Math.min(k.b ?? k.width, k.h ?? k.depth), t: dw.t, fy: st.fy, lb: l, tp, lend, Qf })), free = s(1), full = s(0.4), P = Math.abs(N);
  if (!free) return C.R.open('wallPlastic', 'support', eq, 'support-shape');
  if (P <= available(C.method, full)) { C.say('chord-full'); return C.R.add('wallPlastic', 'support', full, P); }
  C.R.add('wallPlastic', 'support', free, P); if (P <= available(C.method, free)) C.R.open('wallPlastic', 'support', eq, 'chord-stress');
}
defineCheck('sheartab', (C, D) => shearTab(C, D));

// ---------------------------------------------------------------------------------------------------------------- clip angles, and a seat

defineCheck('clipangle', (C, D) => {
  const c = D.conn, p = D.params, m = endOfMember(D, c.beam, c.end), sup = D.parts.get(c.column);
  if (!m || !sup) return C.R.open('joint', 'joint', '', 'not-built');
  if (C.own('seat')) return seat(C, D, m, sup);
  const angles = [C.own('angle1'), C.own('angle2')].filter(Boolean); if (!angles.length) return C.R.open('joint', 'joint', '', 'not-built');
  uses(C, ['V', 'N']);
  const k = angles.length, a0 = angles[0].prof, t = a0.t, F = add(mul(m.away, C.F.N), mul(m.up, -C.F.V)), V = Math.abs(C.F.V), N = C.F.N, gc = groupOf(D, angles[0].id, c.column)[0], onWeld = p.colJoin === 1 || p.colJoin === 2; if (!gc && !onWeld) return C.R.open('boltShear', 'bolts-support', 'J3-1', 'no-bolts');
  const face = gc ? dot(sub(gc.bolts[0].plies.find((q) => q.id === angles[0].id).at, m.on(0)), m.away) - t / 2 : backOf(angles[0].part, m), P = add(m.on(0), mul(m.away, face)), st = steel(C, angles[0].id, 'angle');
  C.say(k === 2 ? 'ca-two' : 'ca-one');
  C.R.limit('angleThickMax', 'angle', 'M 10', t, 0.625 * IN, { unit: 'mm' });
  // the leg on the beam's web
  const gb = groupOf(D, angles[0].id, c.beam)[0];
  if (gb) {
    // the Manual leaves the eccentricity out for one line of bolts, in standard holes or short slots, no more than 3 in. from the support (Part 10)
    const cols = new Set(gb.pts.map((q) => Math.round(q[1]))).size, far = Math.max(...gb.bolts.map((b) => Math.abs(dot(sub(b.at, P), m.away)))) > 3 * IN + 0.5 || gb.bolts.some((b) => b.plies.some((q) => !['std', 'short'].includes(BO.holeKind(gb.d, q.h)))), two = far || Math.min(cols, new Set(gb.pts.map((q) => Math.round(q[0]))).size) > 1, r = boltsInPlane(C, gb, { F, P: two ? P : gb.c }, { from: new Set([c.beam]), place: 'bolts-beam', at: (id) => (id === c.beam ? 'beam-web' : 'angle-web-leg') }); slipRow(C, gb, r, 0, 'bolts-beam');
    const hs = holesOf(gb, angles[0].id), f = faceOf(gb, angles[0].id); if (V > TINY) plateShear(C, { id: angles[0].id, place: 'angle-web-leg', face: f, holes: hs, u: mul(m.up, -Math.sign(C.F.V)), force: V, share: 1 / k });
    if (Math.abs(N) > TINY) plateTension(C, { id: angles[0].id, place: 'angle-web-leg', face: f, holes: hs, u: mul(m.away, Math.sign(N)), force: N, share: 1 / k, Lc: 1.2 * (p.gWeb || 0) });
    if (st && V > TINY && Math.abs(N) > TINY) {   // both at once in each leg (Manual, Part 12)
      const L = angles[0].part.length, vc = available(C.method, EL.grossShear({ A: L * t, fy: st.fy })), pc = available(C.method, N > 0 ? EL.grossTension({ A: L * t, fy: st.fy }) : EL.compression({ A: L * t, r: t / Math.sqrt(12), Lc: 1.2 * (p.gWeb || 0), fy: st.fy }));
      C.R.limit('plateTogether', 'angle-web-leg', 'M 9-1', (N / k / pc) ** 2 + (V / k / vc) ** 4, 1, { inputs: [['V_r', V / k, 'N'], ['V_c', vc, 'N'], ['P_r', Math.abs(N) / k, 'N'], ['P_c', pc, 'N']] });
      if (N > 0) blockRow(C, { place: 'angle-web-leg', sh: shapeOf(angles[0].part, f, held(D, angles[0].id)), holes: hs, d2: onFace(angles[0].part, f, F), t, mat: st, F: len(F) / k, nonuniform: true });
    }
    beamWeb(C, m, gb, F, P, { lc: angles[0].part.length }); memberPull(C, m, N, { out: holesOut(m.p.part, 'web', holesOf(gb, c.beam), m.away), l: extentAlong(gb, m.away) });
  } else {
    const w = weldsOf(D, angles[0].id, c.beam)[0]; if (!w) C.R.open('weld', 'weld-beam', 'J2-4', 'not-built');
    else {   // a weld at the toe of the leg and along its two ends, from the beam's end on
      const f = angles[0].part, L = f.length, gap = p.gap || 0, leg = legOn(angles[0], m.away), mid = add(add(P, mul(m.away, 0)), mul(m.up, dot(sub(toWorld(f.frame, L / 2, 0, 0, f.voff || 0), P), m.up))), q = (h, z) => add(mid, add(mul(m.away, h), mul(m.up, z))), h = L / 2;
      const known = Math.abs(w.weld.length - (L + 2 * (leg - gap))) < 2; weldRows(C, { ...w, known: w.hand ? w.known : known, sides: 1, lines: w.hand ? w.lines : [[q(gap, h), q(leg, h)], [q(leg, h), q(leg, -h)], [q(leg, -h), q(gap, -h)]] }, 'weld-beam', { F: mul(F, 1 / k), P }, m.u, { edge: t });
      const bw = steel(C, c.beam, 'beam-web'); if (bw) C.R.limit('baseThick', 'beam-web', 'M 9-7', m.prof.tw, W.matchThickness({ w: w.size, n: k, fexx: C.o.fexx, fu: bw.fu }) * Math.min(1, worstOf(C, 'weld', 'weld-beam')), { unit: 'mm', least: true, inputs: [['w', w.size, 'mm'], ['F_u', bw.fu, 'MPa']] });
    }
    const f = angles[0].part, mid = toWorld(f.frame, f.length / 2, 0, 0, f.voff || 0), foot = m.prof.d / 2 - dot(sub(mid, m.on(0)), m.up) + f.length / 2;   // from the beam's top down to the angle's lower end
    beamWeb(C, m, null, F, P, { lc: f.length, lap: { deep: f.length, wide: legOn(angles[0], m.away) - (p.gap || 0), foot } }); memberPull(C, m, N, { held: (m.prof.d - 2 * m.prof.tf) * m.prof.tw });
  }
  // the legs on the support
  if (onWeld) return angleWelds(C, D, { angles, sup, m, V, N, t });
  const eOut = k === 1 ? Math.abs(dot(sub(gc.c, m.on(0)), m.u)) : 0;
  for (const one of angles) {
    const g = groupOf(D, one.id, c.column)[0]; if (!g) { C.R.open('boltShear', 'bolts-support', 'J3-1', 'no-bolts'); continue; }
    C.used.add(g); let r = null; const Vw = mul(m.up, -C.F.V / k), ang = one.id, hs = holesOf(g, ang), f = faceOf(g, ang);
    if (V > TINY) { r = boltsInPlane(C, g, { F: Vw, P: k === 1 ? add(g.c, mul(m.u, -dot(sub(g.c, m.on(0)), m.u))) : g.c }, { from: new Set([ang]), place: 'bolts-support', at: (id) => (id === ang ? 'angle-support-leg' : 'support') }); slipRow(C, g, r, Math.max(0, N) / k, 'bolts-support'); plateShear(C, { id: ang, place: 'angle-support-leg', face: f, holes: hs, u: mul(m.up, -Math.sign(C.F.V)), force: V, share: 1 / k }); }
    if (k === 1 && V > TINY && st) { const L = angles[0].part.length, M = V * eOut; C.R.add('flexYield', 'angle-support-leg', EL.plateBending({ t, d: L, Lb: eOut, Cb: 1, fy: st.fy }), M, { unit: 'Nmm' }); C.R.add('flexRupture', 'angle-support-leg', EL.netBending({ Znet: EL.netModulus(t, 0, L, hs.map((h) => ({ y: h.x, w: EL.netHole(h) }))), fu: st.fu }), M, { unit: 'Nmm' }); }
    if (N > TINY) {
      const leg = legOn(angles[0], m.u), gx = Math.min(...hs.map((h) => h.x)), s = spacing([...new Set(hs.map((h) => h.x))].sort((q, y) => q - y)), gage = p.gCol || 0, pf = pulledFlange(g, c.column, D);
      if (k === 1) C.R.open('prying', 'angle-support-leg', 'M 9-26', 'one-angle-pull'); else boltsPulled(C, g, { Fz: N / k, Mx: 0, My: 0, Mz: 0 }, r, [{ id: ang, place: 'angle-support-leg', t, b: gage - t / 2, a: leg - gage, before: s / 2, after: Math.min(gx, s / 2), dh: Math.max(...hs.map((h) => h.d)) }, ...(pf ? [pf] : [])], 'bolts-support');
      if (!pf) C.R.open('webPlastic', 'support', 'M 9-45', 'support-web'); else webForces(C, c.column, 'support', { P: N, lb: angles[0].part.length, at: P });
    } else if (N < -TINY) { if (faceOf(g, c.column) === 'web') C.R.open('webPlastic', 'support', 'M 9-45', 'support-web'); else webForces(C, c.column, 'support', { P: N, lb: angles[0].part.length, at: P }); }
  }
});
/** How far out of a joint a section's back is: the least of its corners along the member. */
export const backOf = (part, m) => { const k = part.profile, w = (k.width ?? k.b) / 2, h = (k.depth ?? k.d) / 2; return Math.min(...[[w, h], [w, -h], [-w, h], [-w, -h]].map(([u, v]) => dot(sub(toWorld(part.frame, 0, u, v, part.voff || 0), m.on(0)), m.away))); };
/** Two angles whose legs on the support are welded down their toes: the shear with the turning of each leg on the support (Manual, Part 8, Eq. 8-18), and the support beside the welds. */
function angleWelds(C, D, { angles, sup, m, V, N, t }) {
  const c = D.conn, k = angles.length, L = angles[0].part.length, w = weldsOf(D, angles[0].id, c.column)[0], ss = steel(C, c.column, 'support'), sk = sup.prof, tube = sk.kind === 'RHS' || sk.kind === 'CHS', dw = tube ? H.designWall(sup.part.material, sk) : null, st = steel(C, angles[0].id, 'angle-support-leg');
  if (!w) return C.R.open('weld', 'weld-support', 'J2-4', 'not-built'); if (!(w.size > 0)) return C.R.open('weld', 'weld-support', 'J2-4', 'weld-size');
  if (dw?.factor < 1) C.say('design-wall'); weldSizes(C, w, 'weld-support', t);
  if (Math.abs(N) > TINY) C.R.open('weld', 'weld-support', 'J2-4', 'force-n'); if (V < TINY) return;
  if (angles.some((a) => offEnd(D, sup, a))) return C.R.open('weld', 'weld-support', 'J2-4', 'weld-off');
  if (k === 1) C.R.open('weld', 'weld-support', 'J2-4', 'one-angle-weld');
  else { const e = legOn(angles[0], m.u); C.R.add('weld', 'weld-support', turnedWelds(C, w.size, L, e), V); }
  if (st) C.R.add('shearYield', 'angle-support-leg', EL.grossShear({ A: L * t, fy: st.fy }), V / k);
  if (!ss) return;
  if (tube) { const [y, r] = H.wallShear({ t: dw.t, l: L, n: 1, fy: ss.fy, fu: ss.fu }); C.R.add('wallShearYield', 'support', y, V / k); C.R.add('wallShearRupture', 'support', r, V / k); if (k > 1) C.R.limit('baseThick', 'support', 'M 9-7', dw.t, W.matchThickness({ w: w.size, n: 1, fexx: C.o.fexx, fu: ss.fu }) * Math.min(1, worstOf(C, 'weld', 'weld-support')), { unit: 'mm', least: true, inputs: [['w', w.size, 'mm'], ['F_u', ss.fu, 'MPa']] }); }
  else C.R.add('baseShear', 'support', EL.netShear({ A: L * thickAt(sup, m), fu: ss.fu }), V / k);
}
/** Two lines of weld l long at the toes of a double angle or of a tee, that the lever e turns away from the support (Manual Eq. 8-18, the stress on them elastic). */
export const turnedWelds = (C, w, l, e) => S('M 8-18', 2 * 0.6 * C.o.fexx * w * Math.SQRT1_2 * l / Math.sqrt(1 + 12.96 * (e / l) ** 2), ...RUPTURE, [['F_{EXX}', C.o.fexx, 'MPa'], ['w', w, 'mm'], ['l', l, 'mm'], ['e', e, 'mm']]);
/** Does a part welded to the support run past its end? Then only some of the weld is there. */
export const offEnd = (D, sup, q) => { const B = D.parts.get(D.conn.beam); return !!B && pastEnd(D.conn, sup.part, q.part, B.part).over > 0.5; };
/** The thickness of an I section a beam comes up to: its flange, or its web from the side. */
export const thickAt = (sup, m) => (sup.prof.kind !== 'I' ? sup.prof.t : Math.abs(dot(m.away, sup.part.frame.u)) > 0.7 ? sup.prof.tw : sup.prof.tf);
/** The metal between the two fillets of a T is as strong as what is asked of them (Manual Eq. 9-6). */
export const baseMetal = (C, place, weld, w, t, st) => C.R.limit('baseThick', place, 'M 9-6', t, W.matchThickness({ w: w.size, n: 2, fexx: C.o.fexx, fu: st.fu }) * Math.min(1, worstOf(C, 'weld', weld)), { unit: 'mm', least: true, inputs: [['w', w.size, 'mm'], ['F_u', st.fu, 'MPa']] });
export const worstOf = (C, id, place) => Math.max(0, ...C.R.rows.filter((r) => r.id === id && r.place === place && r.ratio !== null).map((r) => r.ratio));
/** The length of an angle's leg that runs along a direction. */
export const legOn = (a, dir) => (Math.abs(dot(a.part.frame.u, dir)) > 0.7 ? a.prof.b : a.prof.h ?? a.prof.b);

/** An unstiffened seat (Manual, Part 10): the angle under the beam carries all of it, the one at the top only holds the beam up. */
function seat(C, D, m, sup) {
  const c = D.conn, p = D.params, s = C.own('seat'), g = groupOf(D, s.id, c.column)[0], V = C.F.V; uses(C, ['V']); C.say('seat-all'); for (const q of D.groups) if (!q.ids.includes(s.id) || !q.ids.includes(c.column)) C.used.add(q);   // the bolts to the beam and those of the top angle
  if (V < 0) return C.R.open('seatBending', 'seat', '', 'seat-up'); if (V < TINY) return;
  if (!g) return C.R.open('boltShear', 'bolts-support', 'J3-1', 'no-bolts');
  const r = boltsInPlane(C, g, { F: mul(m.up, -V), P: g.c }, { from: new Set([s.id]), place: 'bolts-support', at: (id) => (id === s.id ? 'seat' : 'support') }); slipRow(C, g, r, 0, 'bolts-support');
  plateShear(C, { id: s.id, place: 'seat', face: faceOf(g, s.id), holes: holesOf(g, s.id), u: mul(m.up, -1), force: V, gross: false, net: false });
  const k = m.prof, bw = steel(C, c.beam, 'beam-web'), sa = steel(C, s.id, 'seat'), leg = legOn(s, m.away), gap = p.gap || 0, lb = leg - gap; if (!bw) return;
  const o = { fyw: bw.fy, tw: k.tw, tf: k.tf, d: k.d, k: kOf(k), end: 0 };
  C.R.add('webYielding', 'beam-web', FF.webYielding({ ...o, lb }), V); C.R.add('webCrippling', 'beam-web', FF.webCrippling({ ...o, lb }), V);
  if (C.own('sst') || D.params.seatStiff) return C.R.open('seatBending', 'seat', '', 'seat-stiff');
  if (!sa) return;
  const f = (lb1) => Math.min(available(C.method, FF.webYielding({ ...o, lb: lb1 })), available(C.method, FF.webCrippling({ ...o, lb: lb1 }))); let need = kOf(k); if (f(need) < V) { let a = need, b = Math.max(lb, need) * 4; for (let i = 0; i < 60; i++) { const q = (a + b) / 2; if (f(q) < V) a = q; else b = q; } need = b; }
  const L = s.part.length, t = s.prof.t, back = Math.max(gap + IN / 4, 0.75 * IN), e = need / 2 + back - t - 0.375 * IN;
  C.R.limit('seatLength', 'seat', 'M 10-1', lb - IN / 4, need, { unit: 'mm', least: true });
  C.R.add('shearYield', 'seat', EL.grossShear({ A: L * t, fy: sa.fy }), V);
  if (e > 0) C.R.add('seatBending', 'seat', S('F11-1', sa.fy * L * t * t / 4 / e, ...YIELD, [['F_y', sa.fy, 'MPa'], ['L', L, 'mm'], ['t', t, 'mm'], ['l_{b,req}', need, 'mm'], ['e', e, 'mm']]), V);
}

// ---------------------------------------------------------------------------------------------------------------- end plate

/** The lines of a fillet all round the end of a section, on a plane at `at`: both sides of the flanges and the web, or the outside of a tube. what: 'web' | 'flanges' | 'all'. */
export function endLines(m, at, what = 'all') {
  const k = m.prof, q = (u, v) => add(at, add(mul(m.u, u), mul(m.up, v))), out = [];
  if (k.kind === 'I') {
    const r = k.r || 0, w = k.tw / 2;
    if (what !== 'web') for (const s of [1, -1]) { out.push([q(-k.bf / 2, s * k.d / 2), q(k.bf / 2, s * k.d / 2)]); for (const x of [1, -1]) out.push([q(x * k.bf / 2, s * (k.d / 2 - k.tf)), q(x * (w + r), s * (k.d / 2 - k.tf))]); }
    if (what !== 'flanges') for (const x of [1, -1]) out.push([q(x * w, -(k.d / 2 - k.tf - r)), q(x * w, k.d / 2 - k.tf - r)]);
    return out;
  }
  if (k.kind === 'RHS') { const b = (k.b ?? k.width) / 2, h = (k.h ?? k.depth) / 2, r = 2 * k.t; return [[q(-b + r, h), q(b - r, h)], [q(-b + r, -h), q(b - r, -h)], [q(-b, -h + r), q(-b, h - r)], [q(b, -h + r), q(b, h - r)]]; }
  if (k.kind === 'CHS') { const R = k.depth / 2, n = 32, P = (i) => q(R * Math.cos(2 * Math.PI * i / n), R * Math.sin(2 * Math.PI * i / n)); return Array.from({ length: n }, (_, i) => [P(i), P(i + 1)]); }
  return null;
}
defineCheck('endplate', (C, D) => {
  const c = D.conn, p = D.params, m = endOfMember(D, c.beam, c.end), sup = D.parts.get(c.column), pl = C.own('plate');
  if (!m || !sup || !pl) return C.R.open('joint', 'joint', '', 'not-built'); if (m.prof.kind !== 'I') return C.R.open('joint', 'joint', '', 'shape');
  if (p.haunchD > 0) C.R.open('joint', 'joint', '', 'haunch');
  if (sup.prof.kind !== 'I') return C.R.open('joint', 'joint', 'J3.11b', 'thru-bolts');
  if (D.info?.skew > 0.1 && (D.info.slope > 0.06 || p.epWay === 1) || (p.epWay === 1 && D.info?.slope > 0.06)) C.R.open('weld', 'weld-beam', 'J2.2', 'ep-angle');
  uses(C, ['V', 'N']);   // a moment is told as not checked: the bolts and the plate of a moment end plate are not coded
  const g = groupOf(D, pl.id, c.column)[0]; if (!g) return C.R.open('boltShear', 'bolts', 'J3-1', 'no-bolts');
  const V = Math.abs(C.F.V), N = C.F.N, down = mul(m.up, -C.F.V), hs = holesOf(g, pl.id), P = m.on(m.s(g.c)), st = steel(C, pl.id, 'plate'), tw = m.prof.tw, moment = Math.abs(C.F.M) > 1000;
  const r = boltsInPlane(C, g, { F: down, P: g.c }, { from: new Set([pl.id]), at: (id) => (id === pl.id ? 'plate' : 'support') }); if (r) slipRow(C, g, r, Math.max(0, N));
  if (V > TINY && st) {   // each side of the plate, between the web and its edge, takes half
    const sides = [hs.filter((h) => across1(pl.part, h, m.u) > across1(pl.part, null, m.u)), hs.filter((h) => across1(pl.part, h, m.u) <= across1(pl.part, null, m.u))].filter((l) => l.length), most = sides.sort((a, b) => b.length - a.length)[0];
    plateShear(C, { id: pl.id, place: 'plate', face: 'plate', holes: most, u: down, force: V, share: sides.length > 1 ? 0.5 : 1 });
  }
  if (N > TINY && !moment) {
    const u2 = onFace(pl.part, 'plate', m.up), ys = [...new Set(hs.map((h) => Math.round(h.x * u2[0] + h.y * u2[1])))].sort((a, b) => a - b), s = spacing(ys), us = hs.map((h) => Math.abs(across1(pl.part, h, m.u) - across1(pl.part, null, m.u))), pf = pulledFlange(g, c.column, D), half = pl.prof.b / 2, len2 = pl.part.length;
    boltsPulled(C, g, loadAt(g, { F: mul(m.away, N), P }), r, [{ id: pl.id, place: 'plate', t: pl.prof.t, b: Math.min(...us) - tw / 2, a: half - Math.max(...us), before: s / 2, after: Math.min(s / 2, (len2 - (ys[ys.length - 1] - ys[0])) / 2), dh: Math.max(...hs.map((h) => h.d)) }, ...(pf ? [pf] : [])]);
    if (!pf) C.R.open('webPlastic', 'support', 'M 9-45', 'support-web'); else webForces(C, c.column, 'support', { P: N, lb: len2, at: P });
  } else if (N < -TINY && !moment) { if (faceOf(g, c.column) === 'web') C.R.open('webPlastic', 'support', 'M 9-45', 'support-web'); else webForces(C, c.column, 'support', { P: N, lb: Math.min(len2Of(pl), m.prof.d) + 2 * pl.prof.t, at: P }); }
  // the web's welds carry the shear and what pulls the beam
  const w = weldsOf(D, pl.id, c.beam).find((x) => !x.hand && x.kind === 'fillet'), at = m.on(m.s(sub(g.c, mul(m.away, -pl.prof.t))));
  if (!w) C.R.open('weld', 'weld-beam', 'J2-4', 'weld-lines');
  else {
    const lo = Math.max(-(m.prof.d / 2 - m.prof.tf - (m.prof.r || 0)), -Infinity), cut = plateSpan(pl.part, m, at), a = Math.max(lo, cut[0] + w.size), b = Math.min(-lo, cut[1] - w.size), q = (u, v) => add(at, add(mul(m.u, u), mul(m.up, v))), lines = [[q(tw / 2, a), q(tw / 2, b)], [q(-tw / 2, a), q(-tw / 2, b)]];
    const F = add(down, mul(m.away, N)); weldRows(C, { ...w, known: b > a, sides: 1, lines }, 'weld-beam', { F, P: add(at, mul(m.up, (a + b) / 2)) }, m.away);
    const bw = steel(C, c.beam, 'beam-web'); if (bw && V > TINY) { C.R.add('baseShear', 'beam-web', EL.netShear({ A: (b - a) * tw, fu: bw.fu }), V); }
    if (bw && Math.abs(N) > TINY) C.R.add('baseTension', 'beam-web', EL.netTension({ A: (b - a) * tw, fu: bw.fu }), Math.abs(N)); if (bw && V > TINY && Math.abs(N) > TINY) baseMetal(C, 'beam-web', 'weld-beam', w, tw, bw); if (moment) C.R.open('weld', 'weld-flange', 'J2-4', 'force-m');
  }
  const span = plateSpan(pl.part, m, at), lc = span[1] - span[0]; beamWeb(C, m, null, [0, 0, 0], at, { lc }); if (!moment) memberPull(C, m, N, { held: (m.prof.d - 2 * m.prof.tf) * m.prof.tw });
  // a plate welded to the web alone bends and lets the beam's end turn; one that reaches the flanges holds the end, so a moment comes with the shear (Manual, Parts 9 and 10)
  if (!moment) { if (lc > m.prof.d - 2 * m.prof.tf) C.R.open('endTurn', 'plate', 'M 10', 'ep-rigid'); else C.R.limit('angleThickMax', 'plate', 'M 10', pl.prof.t, 0.625 * IN, { unit: 'mm' }); }
});
const len2Of = (pl) => pl.part.length;
const across1 = (part, h, u) => { const d = onFace(part, 'plate', u), mid = [part.length / 2, 0], q = h ? [h.x, h.y] : mid; return q[0] * d[0] + q[1] * d[1]; };
/** From where to where a plate reaches along a member's v axis, from the member's own line. */
function plateSpan(part, m, at) { const c = chord(part, 'plate', atFace(part, 'plate', at), onFace(part, 'plate', m.up)); return c ? [c.a, c.b] : [-Infinity, Infinity]; }

// ---------------------------------------------------------------------------------------------------------------- moment connection with flange plates

defineCheck('moment', (C, D) => {
  const c = D.conn, p = D.params, m = endOfMember(D, c.beam, c.end), sup = D.parts.get(c.column), top = C.own('top'), bot = C.own('bottom');
  if (!m || !sup || !top || !bot) return C.R.open('joint', 'joint', '', 'not-built'); uses(C, ['V', 'N', 'M']);
  const k = m.prof, d = k.d, gs = [top, bot].map((q) => groupOf(D, q.id, c.beam)[0]).filter(Boolean), Uf = k.kind === 'I' && gs.every((g) => new Set(g.bolts.map((b) => Math.round(dot(b.at, m.away)))).size >= 3) ? (k.bf >= 2 / 3 * k.d ? 0.9 : 0.85) : 0; let most = 0; C.say('fr-flanges');
  const pull = memberPull(C, m, C.F.N, { out: gs.reduce((s, g) => s + holesOut(m.p.part, faceOf(g, c.beam), holesOf(g, c.beam), m.away), 0), held: 2 * k.bf * k.tf, U: Uf });   // the pull goes by the flanges alone: Table D3.1, case 7
  for (const [pl, sg, name] of [[top, 1, 'top'], [bot, -1, 'bottom']]) {
    const place = 'plate-' + name, g = groupOf(D, pl.id, c.beam)[0], Fb = sg * C.F.M / d + C.F.N / 2, Fp = sg * C.F.M / (d + pl.prof.t) + C.F.N / 2; if (Math.abs(Fb) < TINY) { if (g) C.used.add(g); continue; } most = Math.max(most, Math.abs(Fp));
    const F = mul(m.away, Fb); if (!g) { C.R.open('boltShear', 'bolts-' + name, 'J3-1', 'no-bolts'); continue; }
    slipRow(C, g, boltsInPlane(C, g, { F, P: g.c }, { from: new Set([c.beam]), place: 'bolts-' + name, at: (id) => (id === pl.id ? place : 'beam-flange') }), 0, 'bolts-' + name);
    const w = weldsOf(D, pl.id, c.column)[0], wc = w?.lines.length ? lineMiddle(w.lines) : null, L = wc ? Math.min(...g.bolts.map((b) => Math.abs(dot(sub(b.at, wc), m.away)))) : 0;
    const hs = holesOf(g, pl.id); plateTension(C, { id: pl.id, place, face: 'plate', holes: hs, u: mul(m.away, Math.sign(Fp)), force: Fp, Lc: 0.65 * L, limitWidth: spread(g, m.away) });
    if (!w) C.R.open('weld', 'weld-' + name, 'J2-4', 'not-built'); else weldRows(C, w, 'weld-' + name, { F: mul(m.away, Fp), P: wc || g.c }, m.away);
    if (Fb > 0) beamFlange(C, D, m, g, Fb, sg, pull);
    // the column, where the plate meets it
    if (!wc) continue;
    const y = Math.abs(atFace(sup.part, 'web', wc)[1]), onFlange = sup.prof.kind === 'I' && y > sup.prof.d / 2 - 1.5 * sup.prof.tf;
    if (!onFlange) { C.R.open('support', 'support', 'J10', 'support-web'); continue; }
    webForces(C, c.column, 'support', { P: Fp, lb: pl.prof.t + (w.kind === 'fillet' ? 2 * w.size : 0), at: wc, wide: pl.prof.b, pair: true, thick: pl.prof.t });
  }
  panel(C, D, { sup, m, most });
  shearTab(C, D, { concentric: true });
});
/** The column's web between the two flange forces. most: the greater of them. */
export function panel(C, D, { sup, m, most }) {
  const c = D.conn, st = steel(C, c.column, 'support'), q = sup.prof;
  if (st && q.kind === 'I' && D.info.face !== 'web' && most > TINY) {
    const db = doublers(C, D, sup), Py = st.fy * q.area, zone = (Pr) => { const z = FF.panelZone({ fy: st.fy, dc: q.d, tw: q.tw + (db?.t || 0), Py, Pr, method: C.method }); return db?.t ? { ...z, eq: z.eq + ', J10.9', inputs: [...z.inputs, ['t_{db}', db.t, 'mm']] } : z; }, over = (s) => most > available(C.method, s), most1 = zone(C.method === 'ASD' ? Py / 1.6 : Py), none = zone(0);
    if (C.o.pr !== null) C.R.add('panelZone', 'support', zone(C.o.pr), most);
    else if (over(none)) C.R.add('panelZone', 'support', none, most);
    else if (!over(most1)) { C.say('panel-full'); C.R.add('panelZone', 'support', most1, most); }   // it holds even with the column at its yield
    else { C.R.add('panelZone', 'support', none, most); C.R.open('panelZone', 'support', 'J10-10', 'panel-axial'); }
    db?.rows(most);
    if (beside(D, c, m, sup)) C.R.open('panelZone', 'support', 'J10-9', 'panel-other');
  }
}
/** Does another beam bring a moment to the same piece of the column? */
export function beside(D, c, m, sup) {
  const x = sup.part.frame.x, at = (q) => dot(q, x), z = at(m.on(0));
  return D.state.connections.some((o) => {
    if (o === c || o.id === c.id || o.column !== c.column || !kindHas(o, 'beamEnd') || kindAsk(o, 'analysis', o) === 'pinned') return false;
    const part = D.built.byId.get(o.beam); if (!part) return true;
    return Math.abs(at(toWorld(part.frame, o.end === 'end' ? part.length : 0, 0, 0, part.voff || 0)) - z) < (m.prof.d + part.profile.depth) / 2 + 100;
  });
}
/** Whitmore's width at the last row of a bolt group, along `dir`. */
export function spread(g, dir) { const u = norm(sub(dir, mul(g.n, dot(dir, g.n)))), a = [dot(u, g.e1), dot(u, g.e2)], s = g.pts.map((q) => q[0] * a[0] + q[1] * a[1]), w = g.pts.map((q) => -q[0] * a[1] + q[1] * a[0]); return Math.max(...w) - Math.min(...w) + 2 * (Math.max(...s) - Math.min(...s)) * Math.tan(Math.PI / 6); }
/** The beam's flange at its bolts when it is pulled: block shear, and the bending strength its holes leave (F13.1). */
export function beamFlange(C, D, m, g, F, sg, pull = null) {
  const st = steel(C, m.p.id, 'beam-flange'), k = m.prof; if (!st) return; const hs = holesOf(g, m.p.id), face = faceOf(g, m.p.id), sh = shapeOf(m.p.part, face), d2 = onFace(m.p.part, face, mul(m.away, -1));
  const b = EL.blockPaths(sh, hs, d2, { t: k.tf, fy: st.fy, fu: st.fu }).find((x) => x.path === 'LL'); if (!b) C.R.open('blockShear', 'beam-flange', 'J4-5', 'shape'); else C.R.add('blockShear', 'beam-flange', b, F, { note: 'path-' + b.path.toLowerCase() });   // the web holds what is between the two lines
  if (Math.abs(C.F.M) < 1000 || sg * C.F.M < 0) return;
  const A = EL.across(sh, hs, d2), Afg = k.bf * k.tf, Afn = EL.netWidth(A, k.bf).net * k.tf, Y = st.fy / st.fu <= 0.8 ? 1 : 1.1, Sx = 2 * inertia(k) / k.d, inputs = [['A_{fg}', Afg, 'mm2'], ['A_{fn}', Afn, 'mm2'], ['F_u', st.fu, 'MPa'], ['S_x', Sx, 'mm3']];
  // pulled and bent at once: the flange's rupture (H4-1)
  if (pull && C.F.N > TINY) { const Mc = Math.min(0.9 * k_Z(k) * st.fy, st.fu * Afn < Y * st.fy * Afg ? 0.9 * st.fu * Afn / Afg * Sx : Infinity) / (C.method === 'ASD' ? 0.9 * 1.67 : 1), Pc = available(C.method, pull); C.R.limit('flangeTogether', 'beam-flange', 'H4-1', C.F.N / Pc + Math.abs(C.F.M) / Mc, 1, { inputs: [['P_r', C.F.N, 'N'], ['P_c', Pc, 'N'], ['M_r', Math.abs(C.F.M), 'Nmm'], ['M_c', Mc, 'Nmm']] }); }
  if (st.fu * Afn < Y * st.fy * Afg) C.R.add('flangeHoles', 'beam-flange', S('F13-1', st.fu * Afn / Afg * Sx, ...YIELD, inputs), Math.abs(C.F.M), { unit: 'Nmm' });
}
export const k_Z = (k) => k.bf * k.tf * (k.d - k.tf) + k.tw * (k.d - 2 * k.tf) ** 2 / 4;   // without the fillets
const inertia = (k) => (k.bf * k.d ** 3 - (k.bf - k.tw) * (k.d - 2 * k.tf) ** 3) / 12;   // without the fillets: a little under the section's

// ---------------------------------------------------------------------------------------------------------------- splice

defineCheck('splice', (C, D) => {
  if (D.params.spWay === 1 && ['RHS', 'CHS'].includes(D.parts.get(D.conn.a)?.prof.kind)) return weldedTube(C, D);
  if (D.params.spWay === 3 && (D.parts.get(D.conn.a)?.prof.kind !== 'I' || D.params.spWeb === 1)) return C.R.open('weld', 'weld-member', 'J2.4', 'cjp-all');
  if (D.params.spWay === 3 && D.params.spStep === 1) C.R.open('weld', 'weld-flange', 'J2.4', 'sp-step');
  const through = D.params.spWay === 3, flanges = D.params.spWay === 1 || through ? D.welds.filter((w) => w.kind === (through ? 'cjp' : 'pjp') && !w.hand) : [], c = D.conn, a = endOfMember(D, c.a, c.aEnd), bEnd = a && D.parts.get(c.b), ft = C.own('ft'), fb = C.own('fb'), w1 = C.own('w1'), w2 = C.own('w2'); if (!a || !bEnd || !(w1 || ft)) return C.R.open('joint', 'joint', '', 'not-built'); if (a.prof.kind !== 'I') return C.R.open('joint', 'joint', '', 'shape');
  uses(C, ['V', 'N', 'M']); const k = a.prof, Af = k.bf * k.tf, two = [k, bEnd.prof], d = Math.min(...two.map((q) => q.d)), lever = Math.min(...two.map((q) => q.d - q.tf)), part1 = two.map((q) => q.bf * q.tf / q.area); C.say(ft || flanges.length ? 'splice-share' : 'splice-web');
  const joint = lineOfSplice(D, a, bEnd), nf = (ft && fb) || flanges.length === 2 ? C.F.N * Math.max(...part1) : 0, nw = nf ? C.F.N * (1 - 2 * Math.min(...part1)) : C.F.N;   // of two sizes, each part with the most it can have
  // each piece pulled: what the holes of its flanges and its web leave of it
  const pulled = [[c.a, a], [c.b, endOfMember(D, c.b, dot(bEnd.part.frame.x, a.away) < 0 ? 'start' : 'end')]].map(([id, m]) => {
    const at = [ft, fb, w1].filter(Boolean).map((q) => groupOf(D, q.id, id)[0]).filter(Boolean), out = at.reduce((s, g) => s + holesOut(m.p.part, faceOf(g, id), holesOf(g, id), m.away), 0), web = w1 && groupOf(D, w1.id, id)[0];
    return [id, memberPull(C, m, C.F.N, ((ft && fb) || flanges.length === 2) && w1 ? { out, all: true } : w1 && web ? { out, l: extentAlong(web, m.away) } : { out, held: 2 * m.prof.bf * m.prof.tf })];
  });
  for (const [pl, sg, name] of [[ft, 1, 'top'], [fb, -1, 'bottom']]) {
    if (!pl) continue; const Fb = sg * C.F.M / d + nf, Fp = sg * C.F.M / (d + pl.prof.t) + nf; if (Math.abs(Fb) < TINY) { for (const g of D.groups) if (g.ids.includes(pl.id)) C.used.add(g); continue; } const place = 'plate-' + name;
    for (const [id, dir] of [[c.a, a.away], [c.b, mul(a.away, -1)]]) {
      const g = groupOf(D, pl.id, id)[0]; if (!g) { C.R.open('boltShear', 'bolts-' + name, 'J3-1', 'no-bolts'); continue; }
      slipRow(C, g, boltsInPlane(C, g, { F: mul(dir, Fb), P: g.c }, { from: new Set([id]), place: 'bolts-' + name, at: (x) => (x === pl.id ? place : 'beam-flange') }), 0, 'bolts-' + name);
      const near = Math.min(...g.bolts.map((b) => Math.abs(dot(sub(b.at, joint), dir)))); plateTension(C, { id: pl.id, place, face: 'plate', holes: holesOf(g, pl.id), u: mul(dir, Math.sign(Fp)), force: Fp, Lc: 0.65 * 2 * near, limitWidth: spread(g, dir) });
      if (Fb > 0) { const m = id === c.a ? a : endOfMember(D, id, dot(D.parts.get(id).part.frame.x, dir) > 0 ? 'start' : 'end'); beamFlange(C, D, m, g, Fb, sg, pulled.find((q) => q[0] === id)[1]); }
    }
  }
  if (flanges.length === 1 || ((through || D.params.spWay === 1) && !flanges.length)) C.R.open('weld', 'weld-flange', 'J2-4', 'not-built');
  if (through && flanges.length === 2) {   // welded through: the thinner flange governs, and the web between its access holes takes the shear
    C.say('cjp'); const kb = bEnd.prof, at = [[c.a, k], [c.b, kb]].sort((q, r) => q[1].bf * q[1].tf - r[1].bf * r[1].tf)[0], fl = steel(C, at[0], 'beam-flange'), F = Math.max(...[1, -1].map((up) => up * C.F.M / lever + nf)), G = Math.min(...[1, -1].map((up) => up * C.F.M / lever + nf)), A = at[1].bf * at[1].tf;
    if (fl && Math.max(F, -G) > TINY) { C.R.add('tensionYield', 'beam-flange', EL.grossTension({ A, fy: fl.fy }), Math.max(F, -G)); if (F > TINY) C.R.add('tensionRupture', 'beam-flange', EL.netTension({ A, fu: fl.fu }), F); }
    const V = Math.abs(C.F.V); for (const p of [a.p, bEnd]) { const cut = (p.part.cuts || []).filter((q) => q.kind === 'access'), st = steel(C, p.id, 'beam-web'), q = p.prof; if (!cut.length) C.R.open('shearYield', 'beam-web', 'J4-3', 'not-built'); else if (st && V > TINY) C.R.add('shearYield', 'beam-web', EL.grossShear({ A: (q.d - 2 * q.tf - 2 * cut[0].h) * q.tw, fy: st.fy }), V); }
  }
  for (const w of through ? [] : flanges) {   // partial penetration welds of the flanges: all that a flange has, pulled or pushed, goes through the throat
    const up = dot(w.weld.open, a.up) > 0 ? 1 : -1, F = up * C.F.M / lever + nf, at = w.weld.tip, half = w.weld.length / 2, fl = steel(C, c.a, 'beam-flange'); C.say('pjp-press');
    weldRows(C, { ...w, known: true, sides: 1, lines: [[add(at, mul(a.u, -half)), add(at, mul(a.u, half))]] }, 'weld-flange', { F: mul(a.away, F), P: at }, a.away);
    if (fl && w.size > 0 && Math.abs(F) > TINY) C.R.add('baseTension', 'beam-flange', EL.netTension({ A: w.size * w.weld.length, fu: fl.fu }), Math.abs(F));
  }
  if (!w1) { if (Math.abs(C.F.V) > TINY) C.R.open('plateShear', 'plate-web', '', 'splice-no-web'); return; }
  const V = Math.abs(C.F.V), Mw = ft || flanges.length === 2 ? 0 : C.F.M;
  for (const [id, dir] of [[c.a, a.away], [c.b, mul(a.away, -1)]]) {
    const g = groupOf(D, w1.id, id)[0]; if (!g) { C.R.open('boltShear', 'bolts-web', 'J3-1', 'no-bolts'); continue; }
    const sg = id === c.a ? 1 : -1, F = add(mul(a.up, -C.F.V * sg), mul(dir, nw)), M = mul(cross(a.up, a.away), Mw * sg), hs = holesOf(g, w1.id), n = w2 ? 2 : 1, e = Math.abs(dot(sub(g.c, joint), dir));
    slipRow(C, g, boltsInPlane(C, g, { F, P: joint2(joint, g, a), M }, { from: new Set([id]), place: 'bolts-web', at: (x) => (x === id ? 'beam-web' : 'plate-web') }), 0, 'bolts-web');
    if (V > TINY) plateShear(C, { id: w1.id, place: 'plate-web', face: 'plate', holes: hs, u: mul(a.up, -Math.sign(C.F.V) * sg), force: V, share: 1 / n, nonuniform: true });
    if (Math.abs(nw) > TINY) plateTension(C, { id: w1.id, place: 'plate-web', face: 'plate', holes: hs, u: mul(dir, Math.sign(nw)), force: nw, share: 1 / n, Lc: 0.65 * 2 * e });
    // the beam's own web: the bolts tear out of its end, and the shear across its holes
    const mb = steel(C, id, 'beam-web'), { part, prof: kb } = D.parts.get(id), hb = holesOf(g, id), columns = new Map(); for (const h of hb) { const q = Math.round(h.x); columns.set(q, (columns.get(q) || 0) + EL.netHole(h)); }
    if (mb && len(F) > TINY) { const row = (q, un) => blockRow(C, { place: 'beam-web', sh: shapeOf(part, 'web', held(D, id)), holes: hb, d2: onFace(part, 'web', mul(q, -1)), t: kb.tw, mat: mb, F: len(q), nonuniform: columns.size > 1 && un }); if (!row(F, V > TINY) && nw > TINY && V > TINY) row(mul(dir, nw), false); if (V > TINY && Math.abs(nw) > TINY) C.say('block-resultant'); }
    if (mb && V > TINY) C.R.add('shearRupture', 'beam-web', EL.netShear({ A: Math.max(0, kb.d - Math.max(...columns.values())) * kb.tw, fu: mb.fu }), V);
    const st = steel(C, w1.id, 'plate-web'); if (st && V > TINY && nw > TINY) blockRow(C, { place: 'plate-web', sh: shapeOf(w1.part, 'plate', held(D, w1.id)), holes: hs, d2: onFace(w1.part, 'plate', F), t: w1.prof.t, mat: st, F: len(F) / n, nonuniform: true });
    const near = g.bolts.reduce((w, b) => (Math.abs(dot(sub(b.at, joint), dir)) > Math.abs(dot(sub(w.at, joint), dir)) ? b : w)), far = Math.abs(dot(sub(near.at, joint), dir)), ch = chord(w1.part, 'plate', atFace(w1.part, 'plate', near.at), onFace(w1.part, 'plate', a.up)), Mp = (V * far + Math.abs(Mw)) / n;
    if (st && ch && (Mp > 1000) + (V > TINY) + (Math.abs(nw) > TINY) > 1) {   // shear, pull and bending at once in each web plate
      const A = ch.width * w1.prof.t, vc = available(C.method, EL.grossShear({ A, fy: st.fy })), pc = available(C.method, nw > 0 ? EL.grossTension({ A, fy: st.fy }) : EL.compression({ A, r: w1.prof.t / Math.sqrt(12), Lc: 0.65 * 2 * e, fy: st.fy })), mc = available(C.method, EL.plateBending({ t: w1.prof.t, d: ch.width, Lb: 0, fy: st.fy })), Pr = Math.abs(nw) / n;
      C.R.limit('plateTogether', 'plate-web', 'M 9-1', Mp / mc + (Pr / pc) ** 2 + (V / n / vc) ** 4, 1, { inputs: [['V_r', V / n, 'N'], ['V_c', vc, 'N'], ['M_r', Mp, 'Nmm'], ['M_c', mc, 'Nmm'], ['P_r', Pr, 'N'], ['P_c', pc, 'N']] });
    }
    if (st && ch && Mp > 1000) { const mc = EL.plateBending({ t: w1.prof.t, d: ch.width, Lb: 0, fy: st.fy }); C.R.add('flexYield', 'plate-web', mc, Mp, { unit: 'Nmm' }); const col = holesOf({ bolts: g.bolts.filter((b) => Math.abs(Math.abs(dot(sub(b.at, joint), dir)) - far) < 1) }, w1.id), u2 = onFace(w1.part, 'plate', a.up), p0 = atFace(w1.part, 'plate', near.at); C.R.add('flexRupture', 'plate-web', EL.netBending({ Znet: EL.netModulus(w1.prof.t, ch.a, ch.b, col.map((h) => ({ y: (h.x - p0[0]) * u2[0] + (h.y - p0[1]) * u2[1], w: EL.netHole(h) }))), fu: st.fu }), Mp, { unit: 'Nmm' }); }
  }
});
/** Two tubes butt welded all round, with partial penetration. */
function weldedTube(C, D) {
  const c = D.conn, a = endOfMember(D, c.a, c.aEnd), w = D.welds.find((x) => x.kind === 'pjp' && !x.hand), st = a && steel(C, c.a, 'member-section'); if (!a || !w) return C.R.open('weld', 'weld-member', 'J2-4', 'not-built'); uses(C, ['V', 'N', 'M', 'H']);
  const at = a.on(a.away === a.f.x ? 0 : a.p.part.length), lines = endLines(a, at), f = { F: add(add(mul(a.away, C.F.N), mul(a.up, -C.F.V)), mul(a.u, C.F.H)), P: at, M: mul(cross(a.up, a.away), C.F.M) }; if (!lines) return C.R.open('weld', 'weld-member', 'J2-4', 'shape');
  C.say('pjp-press'); const r = weldRows(C, { ...w, known: true, sides: 1, lines }, 'weld-member', f, a.away);
  if (r?.most && st) C.R.add('baseTension', 'member-section', S('J4-2', st.fu, ...RUPTURE, [['F_u', st.fu, 'MPa'], ['E', w.size, 'mm']]), r.most, { unit: 'MPa' });
}
/** The middle of the joint, on the first piece's line. */
function lineOfSplice(D, a, b) { const f = a.p.part, tip = a.away === a.f.x ? 0 : f.length, q = a.on(tip), g = b.part, e = [0, g.length].map((s) => toWorld(g.frame, s, 0, 0, g.voff || 0)).sort((x, y) => len(sub(x, q)) - len(sub(y, q)))[0]; return add(q, mul(a.away, dot(sub(e, q), a.away) / 2)); }
const joint2 = (joint, g, a) => add(joint, mul(a.up, dot(sub(g.c, joint), a.up)));

// ---------------------------------------------------------------------------------------------------------------- gusset

defineCheck('gusset', (C, D) => {
  const c = D.conn, p = D.params, m = endOfMember(D, c.brace, c.end), sup = D.parts.get(c.support), gu = C.own('gusset'); if (!m || !sup || !gu) return C.R.open('joint', 'joint', '', 'not-built'); uses(C, ['N']);
  const N = C.F.N, d = m.away, F = mul(d, N), k = m.prof, tp = gu.prof.t, st = steel(C, gu.id, 'gusset'), bs = steel(C, c.brace, 'brace'), tube = k.kind === 'RHS' || k.kind === 'CHS'; if (Math.abs(N) < TINY) return;
  const own = C.own('plate'), main = own || D.parts.get(c.brace), g = groupOf(D, gu.id, main.id)[0], ws = weldsOf(D, gu.id, c.support)[0], P0 = m.on(0), sheetN = gu.part.frame.v; let whit = null;
  C.say('brace-self');
  const lines = ws?.lines || [];
  if (g) {
    const r = boltsInPlane(C, g, { F, P: g.c }, { from: new Set([main.id]), at: (id) => (id === gu.id ? 'gusset' : own ? 'tube-plate' : 'brace') }); slipRow(C, g, r);
    const hs = holesOf(g, main.id), f = faceOf(g, main.id), s = g.bolts.map((b) => dot(sub(b.at, P0), d)), l = Math.max(...s) - Math.min(...s), w = g.pts.map((q) => q[0] * -dot(d, g.e2) + q[1] * dot(d, g.e1));
    if (own) { C.say('lap'); plateTension(C, { id: own.id, place: 'tube-plate', face: 'plate', holes: hs, u: mul(F, -1), force: N, Lc: 1.2 * Math.max(0, p.tubeEnd || 0), limitWidth: spread(g, d) }); if (N < 0) C.R.open('compression', 'tube-plate', 'E3', 'lap-bending'); }
    else if (k.kind === 'L') { C.say('angle-line'); const x = legCentre(k, f); if (N > 0) { if (g.bolts.length > 1) plateTension(C, { id: c.brace, place: 'brace', face: f, holes: hs, u: mul(F, -1), force: N, area: { g: k.area }, U: Math.max(0, 1 - x / l) }); else { C.R.open('tensionRupture', 'brace', 'J4-2', 'one-bolt'); if (bs) C.R.add('tensionYield', 'brace', EL.grossTension({ A: k.area, fy: bs.fy }), N); } } }
    else if (k.kind === 'PL') { if (N > 0) plateTension(C, { id: c.brace, place: 'brace', face: f, holes: hs, u: mul(F, -1), force: N }); }
    else C.R.open('tensionRupture', 'brace', 'J4-2', 'shape');
    const back = g.bolts[s.indexOf(Math.max(...s))].at, front = g.bolts[s.indexOf(Math.min(...s))].at;
    whit = { back, front, half: (Math.max(...w) - Math.min(...w)) / 2, holes: holesOf(g, gu.id) };
  }
  if (tube) {
    const w = tubeOnPlate(C, D, { id: c.brace, end: c.end, m, kn: weldsOf(D, main === own ? own.id : gu.id, c.brace)[0], pl: own || gu, place: own ? 'tube-plate' : 'gusset', N, sheetN }); if (w && !own) whit = w;
  }
  whitmoreRows(C, D, { gu, whit, N, d, g, lines, K: 1.2 });
  // at the support: the weld, the plate beside it, and what holds it
  if (!ws) return C.R.open('weld', 'weld-support', 'J2-4', 'not-built');
  if (!lines.length) return C.R.open('weld', 'weld-support', 'J2-4', 'weld-lines');
  const along = norm(sub(lines[0][1], lines[0][0])), out = norm(cross(along, sheetN)), oriented = dot(out, d) < 0 ? mul(out, -1) : out, wc = lineMiddle(lines), q = lines.every((l) => Math.abs(dot(norm(sub(l[1], l[0])), along)) > 0.999) ? oriented : null;
  if (!q) return C.R.open('weld', 'weld-support', 'J2-4', 'weld-plane');
  // the force runs in the gusset's own plane; how far the brace is to one side of it is left out, as in the Manual's method
  const P = sub(P0, mul(sheetN, dot(sub(P0, wc), sheetN))), pl = weldPlane(lines, q); weldRows(C, ws, 'weld-support', { F, P }, q, { ductile: 1.25 }); if (!pl) return; const load = loadAt(pl, { F, P }), Lg = lines.reduce((s, [a, b]) => s + len(sub(b, a)), 0), Va = Math.hypot(load.Fx, load.Fy), Na = load.Fz, Ma = Math.hypot(load.Mx, load.My);
  if (st) edgePlate(C, { st, tp, Lg, Va, Na, Ma });
  if (st && ws.size > 0) baseMetal(C, 'gusset-edge', 'weld-support', ws, tp, st);
  C.say('gusset-moment');
  edgeOnSupport(C, { sup, sheetN, along, wc, Lg, Va, Neq: Math.sign(Na || 1) * (Math.abs(Na) + 4 * Ma / Lg), tp, size: ws.size });
});
/** The slotted end of a tube on a plate: its four fillets, the tube with its slot, and the plate beside them. Gives back where the force is in the plate (whitmoreRows). */
export function tubeOnPlate(C, D, { id, end, m, kn, pl, place, N, sheetN }) {
  const k = m.prof, d = m.away, bs = steel(C, id, 'brace'), pst = steel(C, pl.id, place), tPl = pl.prof.t, dw = H.designWall(m.p.part.material, k), t = dw.t, l = kn ? kn.weld.length / 4 : 0; if (dw.factor < 1) C.say('design-wall');
  if (!kn) { C.R.open('weld', 'weld-tube', 'J2-4', 'not-built'); return null; }
  if (!(kn.size > 0)) C.R.open('weld', 'weld-tube', 'J2-4', 'weld-size'); else { C.R.limit('weldMin', 'weld-tube', 'J2.4', kn.size, W.minFillet(Math.min(k.t, tPl)), { unit: 'mm', least: true, inputs: [['t', Math.min(k.t, tPl), 'mm']] }); C.R.add('weld', 'weld-tube', W.line({ length: l, w: kn.size, n: 4, fexx: C.o.fexx }), Math.abs(N)); }
  const Ag = k.area * (t / k.t), D0 = k.kind === 'CHS' ? k.depth : 0, across = tubeAcross(m, sheetN);
  if (bs) {
    const real = (m.p.part.cuts || []).find((q) => q.kind === 'endslot' && q.end === end), slot = Math.max(real?.width || 0, tPl + (real ? 0 : IN / 8)), An = Ag - 2 * slot * t, lag = H.slotLag({ round: k.kind === 'CHS', D: D0, t, B: across.out, H: across.along, l, tp: tPl }); if (!real) C.say('slot-gap');
    if (N > 0) { C.R.add('tensionYield', 'brace', EL.grossTension({ A: Ag, fy: bs.fy }), N); C.R.add('tensionRupture', 'brace', { ...EL.netTension({ A: An, fu: bs.fu, U: lag.U }), inputs: [['F_u', bs.fu, 'MPa'], ['A_n', An, 'mm2'], ['\\bar{x}', lag.xbar, 'mm'], ['l', l, 'mm'], ['U', lag.U, '']] }, N); }
    C.R.add('baseShear', 'brace', EL.netShear({ A: 4 * l * t, fu: bs.fu }), Math.abs(N));
  }
  if (pst) { C.R.add('baseShear', place, EL.netShear({ A: 2 * l * tPl, fu: pst.fu }), Math.abs(N)); if (N > 0) { const Agv = 2 * l * tPl, Ant = across.along * tPl; C.R.add('blockShear', place, S('J4-5', Math.min(0.6 * pst.fu, 0.6 * pst.fy) * Agv + pst.fu * Ant, ...RUPTURE, [['A_{gv}', Agv, 'mm2'], ['A_{nv}', Agv, 'mm2'], ['A_{nt}', Ant, 'mm2'], ['U_{bs}', 1, '']], {}), N); } }
  const tip = m.on(d === m.f.x ? 0 : m.p.part.length), on = (q) => sub(q, mul(sheetN, dot(sub(q, pl.part.frame.o), sheetN)));
  return { back: on(add(tip, mul(d, l))), front: on(tip), half: across.along / 2, holes: [] };
}
/** What a brace's force does to the gusset in front of it: Whitmore's width (Manual, Part 9), the net section, the block that tears out, and buckling. lines: the edges that are held (world); K: 1.2 with one of them, 0.5 with two. */
export function whitmoreRows(C, D, { gu, whit, N, d, g, lines, K }) {
  const st = steel(C, gu.id, 'gusset'), tp = gu.prof.t; if (!st) return; if (!whit) return C.R.open('whitmore', 'gusset', 'M 9', 'shape');
  const u = onFace(gu.part, 'plate', mul(d, -1)), L = Math.hypot(...u), u1 = [u[0] / L, u[1] / L], wh = GU.whitmore({ outline: D.outline(gu.part), back: atFace(gu.part, 'plate', whit.back), front: atFace(gu.part, 'plate', whit.front), half: whit.half, u: u1 });
  if (!wh) return C.R.open('whitmore', 'gusset', 'M 9', 'shape');
  const extra = [['L_w', wh.width, 'mm'], ['L_{w,cut}', wh.cut, 'mm']];
  if (N > 0) {
    const s = EL.grossTension({ A: wh.width * tp, fy: st.fy }); C.R.add('whitmore', 'gusset', { ...s, inputs: [...s.inputs, ...extra] }, N);
    if (g) { const A = EL.across({ edges: [], holes: [] }, whit.holes, u1.map((v) => -v)), net = EL.netWidth(A, wh.width).net; C.R.add('tensionRupture', 'gusset', EL.netTension({ A: net * tp, fu: st.fu }), N); blockRow(C, { place: 'gusset', sh: shapeOf(gu.part, 'plate', held(D, gu.id)), holes: whit.holes, d2: onFace(gu.part, 'plate', d), t: tp, mat: st, F: N }); }
    return;
  }
  const edges = lines.map((l) => l.map((q) => atFace(gu.part, 'plate', q))), le = edges.length ? GU.lengths({ edges, w: wh, u: u1 }) : { avg: null };
  if (le.avg === null) C.R.open('buckling', 'gusset', 'E3', 'gusset-length'); else { C.say(K < 1 ? 'gusset-k2' : 'gusset-k'); if (le.beyond) C.say('gusset-beyond'); C.R.add('buckling', 'gusset', GU.buckling({ t: tp, width: wh.width, L: le.avg, K, fy: st.fy }), -N); }
  if (g) C.R.add('compression', 'gusset', EL.compression({ A: wh.width * tp, r: tp / Math.sqrt(12), Lc: 0, fy: st.fy }), -N);
}
/** A gusset's edge with shear, pull and bending at once. */
export function edgePlate(C, { st, tp, Lg, Va, Na, Ma, place = 'gusset-edge' }) {
  const vc = available(C.method, EL.grossShear({ A: Lg * tp, fy: st.fy })), pc = available(C.method, EL.grossTension({ A: Lg * tp, fy: st.fy })), mc = available(C.method, EL.plateBending({ t: tp, d: Lg, Lb: 0, fy: st.fy }));
  C.R.limit('plateTogether', place, 'M 9-1', Ma / mc + (Na / pc) ** 2 + (Va / vc) ** 4, 1, { inputs: [['l', Lg, 'mm'], ['V_r', Va, 'N'], ['P_r', Math.abs(Na), 'N'], ['M_r', Ma, 'Nmm'], ['V_c', vc, 'N'], ['P_c', pc, 'N'], ['M_c', mc, 'Nmm']] });
}
/** What a gusset's edge does to the member it stands on: Neq square to it (over 0 pulls), Va along it, Lg long, about wc. along: the way it runs; sheetN: square to the gusset; size: of its fillets. */
export function edgeOnSupport(C, { sup, sheetN, along, wc, Lg, Va, Neq, tp, size, place = 'support' }) {
  const sk = sup.prof, webPlane = Math.abs(dot(sheetN, sup.part.frame.u)) > 0.99, atWeb = sk.kind === 'I' && webPlane && Math.abs(atFace(sup.part, 'web', wc)[1]) > sk.d / 2 - 1.5 * sk.tf;
  if (atWeb) { webForces(C, sup.id, place, { P: Neq, lb: Lg, at: wc, wide: tp <= sk.tw + 2 * (sk.r || 0) ? 0 : tp + 2 * size });   // over the web and its fillets a pull goes straight into the web: J10.1 is for one that is brought across the flange
   const ss = steel(C, sup.id, place); if (ss) C.R.add('webShear', place, EL.grossShear({ A: Lg * sk.tw, fy: ss.fy }), Va); }
  else if (sk.kind === 'RHS' || sk.kind === 'CHS') { const dw = H.designWall(sup.part.material, sk), ss = steel(C, sup.id, place); if (ss) { if (Math.abs(dot(along, sup.part.frame.x)) > 0.99) { wallPull(C, sup, dw, ss, { N: Neq, l: Lg, tp, at: wc }); const [y, x] = H.wallShear({ t: dw.t, l: Lg, n: 2, fy: ss.fy, fu: ss.fu }); C.R.add('wallShearYield', place, y, Va); C.R.add('wallShearRupture', place, x, Va); } else C.R.open('support', place, 'K2-1a', 'support-shape'); } }
  else C.R.open('support', place, 'J10', 'support-web');
}
/** From the back of an angle's bolted leg to its center of gravity. */
export function legCentre(k, face) { const on = face === 'web' ? k.h ?? k.b : k.b, o = face === 'web' ? k.b : k.h ?? k.b, t = k.t, A = on * t + (o - t) * t; return (on * t * t / 2 + (o - t) * t * (t + (o - t) / 2)) / A; }
/** A tube's size along the plate that goes through it, and square to that. */
export function tubeAcross(m, n) { const k = m.prof; if (k.kind === 'CHS') return { along: k.depth, out: k.depth }; const onU = Math.abs(dot(m.f.u, n)) > 0.7, b = k.b ?? k.width, h = k.h ?? k.depth; return onU ? { along: h, out: b } : { along: b, out: h }; }

// ---------------------------------------------------------------------------------------------------------------- base plate

defineCheck('baseplate', (C, D) => {
  const c = D.conn, col = D.parts.get(c.column), pl = C.own('plate'); if (!col || !pl) return C.R.open('joint', 'joint', '', 'not-built');
  const f0 = col.part.frame, up = Math.abs(f0.x[2]) > 0.7 ? f0.x[2] > 0 : dot(sub(toWorld(f0, col.part.length / 2, 0, 0), pl.part.frame.o), f0.x) > 0, m = endOfMember(D, c.column, up ? 'start' : 'end'), k = m.prof; uses(C, ['V', 'N', 'M', 'H']);
  if (!['I', 'RHS', 'CHS'].includes(k.kind)) return C.R.open('joint', 'joint', '', 'shape');
  const x2 = Math.abs(dot(pl.part.frame.x, m.up)), y2 = Math.abs(dot(pl.part.frame.u, m.up)), st = steel(C, pl.id, 'plate'), g = D.groups.find((q) => q.anchor), P = -C.F.N, M = Math.abs(C.F.M), V = Math.hypot(C.F.V, C.F.H);
  const A = D.design.anc ? baseHost(C, D) : null, done = (more) => A?.finish({ r: null, P, M: Mp, V: C.F.V, H: C.F.H, N: x2 > 0.9 ? pl.part.length : pl.prof.b, B: x2 > 0.9 ? pl.prof.b : pl.part.length, d: k.kind === 'I' ? k.d : k.depth, bf: k.kind === 'I' ? k.bf : k.depth, tp: pl.prof.t, fy: st?.fy, uneven: false, ...more }), Mp = M + (A?.lugM || 0);   // its rods in the concrete: anchor/base.js
  if (!A) { C.R.open('anchorConcrete', 'anchors', '', 'aci'); if (V > TINY) C.R.open('anchorShear', 'anchors', '', 'base-shear'); }
  if ((x2 < 0.999 && y2 < 0.999) || (pl.part.outline && !D.plain(pl.part))) { C.R.open('concreteBearing', 'concrete', 'J8-1', 'shape'); C.R.open('plateBending', 'plate', 'DG1 4', 'shape'); if (P < -TINY || M > 1000) C.R.open('boltTension', 'anchors', 'J3-1', 'shape'); done(); }
  else if (!st) done(); else {
    const N = x2 > 0.9 ? pl.part.length : pl.prof.b, B = x2 > 0.9 ? pl.prof.b : pl.part.length, d = k.kind === 'I' ? k.d : k.depth, bf = k.kind === 'I' ? k.bf : k.kind === 'RHS' ? k.b ?? k.width : k.depth, pos = g ? g.bolts.map((b) => dot(sub(b.at, m.on(m.s(g.c))), m.up)) : [], f = pos.length ? Math.max(...pos) : 0, nt = pos.filter((q) => Math.abs(q - f) < 1).length;
    const wide = g ? g.bolts.map((b) => dot(sub(b.at, m.on(m.s(g.c))), m.u)) : [], total = (l) => l.reduce((q, v) => q + v, 0), uneven = [pos, wide].some((l) => l.length && (Math.abs(total(l)) > l.length || Math.abs(Math.max(...l) + Math.min(...l)) > 1));   // rods as typed may stand any way
    if (A && !(C.o.fc > 0 || (P <= 0 && Mp < 1000))) done({ uneven });
    if (!(C.o.fc > 0)) { if (P > TINY || Mp > 1000) { C.R.open('concreteBearing', 'concrete', 'J8-1', 'concrete'); C.R.open('plateBending', 'plate', 'DG1 4', 'concrete'); } }
    if (C.own('st1') || D.params.stiffeners) C.say('base-stiff');
    if (C.o.fc > 0 || (P <= 0 && Mp < 1000)) {
      const r = BP.basePlate({ P, M: Mp, N, B, d, bf, tf: k.tf || 0, hss: k.kind === 'RHS' ? 'rect' : k.kind === 'CHS' ? 'round' : null, f, fc: C.o.fc || 1e-6, A2: C.o.a2, method: C.method }); if (!C.o.a2 && C.o.fc) C.say('a2');
      done({ r, N, B, d, bf, uneven });
      if (r.why) C.R.open(r.why === 'base-size' ? 'concreteBearing' : 'boltTension', r.why === 'base-size' ? 'concrete' : 'anchors', 'DG1 4', r.why);
      else {
        if (r.fp > 0) { const q = r.bearing, area = q.inputs.find((i) => i[0] === 'A_1')[1]; if (Mp < 1000) C.R.add('concreteBearing', 'concrete', q, P); else C.R.add('concreteBearing', 'concrete', S(q.eq, q.Rn / area, q.phi, q.omega, [...q.inputs, ['e', r.e, 'mm'], ['e_{crit}', r.ecrit, 'mm'], ['Y', r.Y, 'mm']]), r.fp, { unit: 'MPa', note: r.small ? null : 'base-full' }); }
        const strip = BP.plateStrip({ t: pl.prof.t, fy: st.fy }); if (r.T > TINY && uneven) C.R.open('plateBending', 'plate', 'DG1 4', 'base-uneven'); else if (r.mpl > 0) C.R.add('plateBending', 'plate', { ...strip, inputs: [...strip.inputs, ['m', r.m, 'mm'], ['n', r.n, 'mm'], ['l', r.l, 'mm'], ...(r.fp ? [['f_p', r.fp, 'MPa']] : [])] }, r.mpl, { unit: 'Nmm/mm' });
        if (r.T > TINY && uneven) C.R.open('boltTension', 'anchors', 'J3-1', 'base-uneven');
        else if (r.T > TINY) {
          if (!nt) C.R.open('plateBending', 'plate', 'DG1 4', 'base-inside');
          else if (r.x <= 0) {   // rods between the flanges: the plate is bent about the web
            const spots = g.bolts.map((b, i) => [pos[i], wide[i]]).filter(([x]) => r.up || Math.abs(x - f) < 1), one = r.up ? -P / pos.length + (Mp > 1000 ? Mp * f / total(pos.map((q) => q * q)) : 0) : r.T / nt, w = k.kind === 'I' && spots.every(([x]) => Math.abs(x) < d / 2 - k.tf) ? webStrip({ pts: spots, one, tw: k.tw, N }) : null;
            if (w) C.R.add('plateBending', 'plate', { ...strip, inputs: [...strip.inputs, ['l', w.l, 'mm'], ['b_{eff}', w.L, 'mm']] }, w.mpl, { unit: 'Nmm/mm', note: 'base-web' }); else C.R.open('plateBending', 'plate', 'DG1 4', 'base-inside');
          }
          // pulled up, every rod takes its share, and more with the moment the farther it is; else the outer row takes all of the pull
          const as = g && boltSteel(C, g), all = r.up, one = all ? -P / pos.length + (Mp > 1000 ? Mp * f / total(pos.map((q) => q * q)) : 0) : r.T / nt;
          if (as && nt) C.R.add('boltTension', 'anchors', BO.boltTension({ d: g.d, stress: as }), one, { note: 'worst-bolt' }); if (!all && new Set(pos.map((q) => Math.round(q))).size > 2) C.say('base-rows');
          if (V > TINY && !A) C.R.open('boltTension', 'anchors', 'J3-3a', 'base-shear');
        }
      }
    }
  }
  // the column's weld: the load that presses goes through the contact, the rest through the weld
  const ws = weldsOf(D, pl.id, c.column).filter((w) => !w.hand), w = ws.length === 1 && ws[0].weld.allRound ? ws[0] : null, at = m.on(up ? 0 : m.p.part.length), lines = w && endLines(m, at);
  if (!lines) C.R.open('weld', 'weld-column', 'J2-4', ws.length ? 'weld-lines' : 'not-built');
  else { if (P > TINY) C.say('base-contact'); weldRows(C, { ...w, known: true, sides: 1, lines }, 'weld-column', { F: add(add(mul(m.away, Math.max(0, -P)), mul(m.up, -C.F.V)), mul(m.u, C.F.H)), P: at, M: mul(cross(m.up, m.away), C.F.M) }, m.away); }
});

// ---------------------------------------------------------------------------------------------------------------- purlin cleat, mitre

defineCheck('purlin', (C, D) => {
  const c = D.conn, pl = C.own('plate'), pu = D.parts.get(c.purlin), sup = D.parts.get(c.support); if (!pl || !pu || !sup) return C.R.open('joint', 'joint', '', 'not-built'); uses(C, ['V', 'N']);
  const m = endOfMember(D, c.purlin, 'start'), g = groupOf(D, pl.id, c.purlin)[0], F = add(mul(m.f.x, C.F.N), mul(m.up, -C.F.V)); if (len(F) < TINY) return; if (!g) return C.R.open('boltShear', 'bolts', 'J3-1', 'no-bolts');
  slipRow(C, g, boltsInPlane(C, g, { F, P: g.c }, { from: new Set([c.purlin]), at: (id) => (id === pl.id ? 'plate' : 'purlin') }));
  if (pu.prof.kind === 'LC' || pu.prof.kind === 'Z') C.R.open('boltBearing', 'purlin', '', 'cold-formed');
  plateShear(C, { id: pl.id, place: 'plate', face: 'plate', holes: holesOf(g, pl.id), u: F, force: len(F) });
  const w = weldsOf(D, pl.id, c.support)[0]; if (!w || !w.lines.length) C.R.open('weld', 'weld-support', 'J2-4', 'weld-lines'); else weldRows(C, w, 'weld-support', { F, P: g.c }, sup.part.frame.v);
  C.R.open('plateBending', 'plate', '', 'cleat-bending'); C.R.open('support', 'support', 'J10', 'not-coded');
});
defineCheck('mitre', (C, D) => {
  const c = D.conn, m = endOfMember(D, c.a, c.aEnd); if (!m) return C.R.open('joint', 'joint', '', 'not-built'); uses(C, ['V', 'N', 'M', 'H']);
  const ws = D.welds.filter((w) => w.a === c.a || w.b === c.a); if (!ws.length) C.R.open('weld', 'weld-beam', 'J2-4', 'weld-lines');
  for (const w of ws.slice(0, 1)) weldSizes(C, w, 'weld-beam');
  C.R.open('weld', 'weld-beam', 'J2-4', 'mitre'); C.R.open('support', 'joint', 'K3', 'mitre');
});
