/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-portal-joist.js — a building whose roof is carried by joists on beams that run over the columns (gen-portal.js, build 'joist'). No DOM. Millimeters.
 *   jrun     along: the joists go along the building, on a beam across it at each frame, as told here      across: the beams go along it, and the joists across (gen-portal-cross.js)
 *
 * Across: a beam of each frame goes over its columns with the slope of the roof, bolted to the plate that closes each (conn-capplate.js), and out past the outside ones as far as `can` says. It is
 * spliced beside the inside columns, `jsp` down the slope from them, and joined with end plates at the ridge; where the ridge is over a column, the two beams are bolted to its sides.
 * The joists go from frame to frame on seats (conn-joistseat.js), square to the slope, one on each line of columns, in place of the purlins.
 *   jby      shop: every angle, bar and weld of a joist is the shop's     bought: one piece by its name (joist-shape.js), its seats with it
 *   jstab    beside each column a plate that holds the bottom chord of its joist, with a hole for the cables that plumb it (OSHA 1926.757(a)(1))
 *   jbr      rows of bridging in each bay: an angle under the top chords and one over the bottom ones
 * No strength is worked out, neither the beams' nor the joists'.
 *
 *   JOIST_FRAME, cleanJoistFrame(raw)      joistPlan(B) → what the columns need of it, or null      joistSteel(B, plan)
 */
import { frame } from './geom.js';
import { add, mul, r3, mm, num, txt, pick, ceil5, realPlate } from './gen-kit.js';
import { capSizes } from './conn-capplate.js';
import { SPLICE_DEFAULTS } from './connections.js';
import { rodName } from './rod-section.js';
import { readJoist, joistLines, pairName } from './joist-shape.js';

export const RUNS = ['along', 'across'], MAKERS = ['shop', 'bought'], SEATS = ['bolt', 'weld'];
export const JOIST_FRAME = Object.freeze({ jrun: 'along', jby: 'bought', jname: '18K4', jkg: 0, jd: 450, jseat: 64, jtop: 'L2x2x3/16', jbot: 'L2x2x3/16', jmat: 'A572 Gr 50', jw: 19, jp: 600, jstep: 1500, jfix: 'bolt', jstab: true, jbr: 2, jbs: 'L2x2x1/8', jct: 20, jsp: 1500 });
const D = JOIST_FRAME, BRIDGE = 6000, sp = SPLICE_DEFAULTS;
export const FAR = 12190, LONGEST = 12200, PLUMB = 21, TORCH = 45, BELOW = 80, PLATE = 153, SPLICE_HALF = Math.max(2 * sp.flangeEdge + (sp.flangeRows - 1) * sp.flangePitch, 2 * sp.webEdge + (sp.webCols - 1) * sp.webPitchX) + sp.jointGap / 2;   // FAR: 40 ft, from there on every joist is bolted (OSHA 1926.757(a)(8)); PLUMB: 13/16 in; BELOW, PLATE: 3 in and 6 in, how far a plate beside a column goes on under the chord it holds and its least size (OSHA 1926.757(a)(1)(i)); TORCH: the room under a cap plate for the weld of the column to it
const add2 = (a, b) => [a[0] + b[0], a[1] + b[1]], mul2 = (a, k) => [a[0] * k, a[1] * k];

export function cleanJoistFrame(raw) {
  if (raw.build !== 'joist') return {};
  const f = (k, lo, hi) => num(raw[k], lo, hi, D[k]), s = (k, n = 40) => txt(raw[k], D[k], n);
  return { jrun: pick(raw.jrun, RUNS, D.jrun), jby: pick(raw.jby, MAKERS, D.jby), jname: s('jname', 24), jkg: f('jkg', 0, 500), jd: f('jd', 200, 3000), jseat: f('jseat', 40, 250), jtop: s('jtop'), jbot: s('jbot'), jmat: s('jmat', 30), jw: f('jw', 8, 50), jp: f('jp', 200, 3000), jstep: f('jstep', 400, 4000), jfix: pick(raw.jfix, SEATS, D.jfix), jstab: raw.jstab === undefined ? true : raw.jstab === true, jbr: Math.round(f('jbr', 0, 8)), jbs: s('jbs'), jct: f('jct', 8, 60), jsp: f('jsp', 0, 6000) };
}

/** The joist that is asked for: its depth, seats and chords; null after saying what is wrong with it. */
export function joistOf({ rec, K }) {
  const own = rec.jby === 'shop', named = own ? null : readJoist(rec.jname);
  if (!own && !named) { K.say('joist-name', { name: rec.jname }, true); return null; }
  const deep = own ? rec.jd : named.d, seat = own ? rec.jseat : named.seat, L = ['jtop', 'jbot'].map((k) => K.sec(rec[k])); if (!L[0] || !L[1]) return null;
  if (L.some((a) => a.kind !== 'L')) { K.say('joist-angle', {}, true); return null; }
  const top = K.sec(pairName(L[0], rec.jw)), bot = K.sec(pairName(L[1], rec.jw)); if (!top || !bot) return null;
  if (seat - top.depth < 3) { K.say('joist-seat', { seat: mm(seat), leg: mm(top.depth) }, true); return null; }
  if (deep < top.depth + bot.depth + 80) { K.say('joist-shallow', { d: mm(deep) }, true); return null; }
  return { own, named, deep, seat, top, bot };
}

export function joistPlan(B) {
  const { rec, K, P, cols, pieces, Z, xL, xR, Y } = B, m = rec.slope / 100, base = joistOf(B); if (!base) return null; const { own, named, deep, seat, top, bot } = base;
  if (rec.roof === 'duo' && cols.length > 2) { K.say('joist-duo', {}, true); return null; }
  const raf = P.raf, dip = raf.d * Math.hypot(1, m), runs = [];
  for (const q of pieces) { const r = runs[runs.length - 1]; if (r && Math.abs(r.d[1] - q.d[1]) < 1e-6) { r.x1 = q.x1; r.ends[1] = q.ends[1]; } else runs.push({ x0: q.x0, x1: q.x1, d: q.d, up: q.up, ends: [...q.ends] }); }
  const over = (C) => !C.inside || !pieces.some((q) => q.ends.includes(C) && pieces.some((p) => p !== q && p.ends.includes(C) && Math.abs(p.d[1] - q.d[1]) > 1e-6));   // over: the beam goes over it; else the ridge is there, and the beams come to its sides
  const cap = new Map(), F = frame([0, 0, 0], [0, 0, 1], 0), beam = (r) => ({ profile: raf, frame: { x: [r.d[0], 0, r.d[1]], u: [0, 1, 0] } });
  for (const C of cols) if (over(C)) { const r = runs.find((q) => C.x >= q.x0 - 1 && C.x <= q.x1 + 1), s = capSizes({ profile: C.p, frame: { ...F, v: [1, 0, 0], u: [0, 1, 0] } }, beam(r)); if (!s.cpL) { K.say('joist-cap', { name: C.p.name }, true); return null; } cap.set(C, s); }
  const side = (w) => rec.can > 0 && (rec.cans === 'both' || rec.cans === w) ? rec.can : 0, reach = (C, w) => ceil5(Math.max(side(w), cap.get(C).cpL / 2 + 10 + Math.abs(m) * raf.d - C.p.d / 2));
  runs[0].x0 = xL - reach(cols[0], 'left'); runs[runs.length - 1].x1 = xR + reach(cols[cols.length - 1], 'right');
  const J = { own, named, deep, seat, top, bot, runs, over, cap, past: { L: xL - runs[0].x0, R: runs[runs.length - 1].x1 - xR }, at: new Map(cols.map((C) => [C, C.x])) };
  J.under = (C) => Z(C.x) - dip;   // the beam's underside over the middle of the column
  J.topOf = (C) => (over(C) ? r3(J.under(C) + Math.abs(m) * C.p.d / 2 + 2) : null);
  J.chord = (C) => Z(C.x) + (seat - deep) * Math.hypot(1, m);   // the underside of the joist over it
  J.tab = (C) => {   // the plate beside it that holds the joist's bottom chord: on the beam's web where the chord is up there, else on the column's
    const z = Z(J.at.get(C)), v = 1 / Math.hypot(1, m), high = z + v * (seat - deep + bot.depth) - 5, low = Math.min(z + v * (seat - deep) - BELOW, high - PLATE), under = J.under(C) - rec.jct * 1.1 - Math.abs(m) * v * C.p.d - TORCH, up = low > z - dip + raf.tf + 10, top = Math.min(high, up ? high : under);
    return { up, high, top, foot: up ? low : Math.min(low, top - PLATE) };
  };
  J.out = (C) => Math.max(raf.bf / 2, C.p.bf / 2 + TORCH - 10, over(C) ? cap.get(C).cpW / 2 : 0);   // where the plate beside it may rise past the plate on the column, and its weld
  if (rec.jstab) for (const C of cols) if (over(C) && !plumb(B, J, C)) return null;
  J.low = (C) => Math.min(over(C) ? J.under(C) - rec.jct * 1.1 - Math.abs(m) * cap.get(C).cpL / 2 : J.under(C) - Math.abs(m) * C.p.d / 2 - 16, ...(over(C) ? [J.chord(C) - Math.abs(m) * 80] : []), ...(rec.jstab && over(C) ? [J.tab(C).foot] : [])) - 20;   // what else is on the column stays under this
  J.clear = Math.min(...cols.map((C) => Math.min(J.under(C) - (over(C) ? rec.jct : 0), J.chord(C))), Z(runs[0].x0) - dip, Z(runs[0].x0) + seat - deep);
  J.eave = (w) => { const x = w === 'L' ? runs[0].x0 : runs[runs.length - 1].x1; return Z(x) - dip - Math.abs(m) * raf.d; };   // the lowest of the beam outside the wall
  if (J.clear < 500) { K.say('low-eave', { h: mm(rec.h) }, true); return null; }
  if (Y.slice(1).some((y, i) => y - Y[i] < 4 * deep || y - Y[i] < 1500)) { K.say('joist-short', {}, true); return null; }
  return J;
}

/** On a steep roof the plate beside a column, which leans with its joist, would miss the column's web: the joist moves down the slope until the plate is between the flanges. */
function plumb({ rec, K, Z }, J, C) {
  const r = J.runs.find((q) => C.x >= q.x0 - 1 && C.x <= q.x1 + 1), room = C.p.d / 2 - C.p.tf - (C.p.r || 0) - 3 - stabT(rec) / 2;
  for (let i = 0; i < 6; i++) {
    const { up, top, foot } = J.tab(C), x = J.at.get(C), at = [foot, top].map((z) => x + (z - Z(x)) * r.up[0] / r.up[1] - C.x); if (up) return true;
    if (Math.max(...at.map(Math.abs)) <= room) { if (Math.abs(x - C.x) > 1) K.say('joist-shift', { l: mm(Math.abs(x - C.x)) }); return true; }
    J.at.set(C, r3(x - (at[0] + at[1]) / 2));
  }
  K.say('joist-stab-lean', { name: C.p.name }, true); return false;
}

/** Where the joists of a slope stand, along it from its lower end: one on each line of columns, the rest no farther apart than asked. */
function rowsOf(B, J, r) {
  const { rec, cols, P } = B, up = r.d[1] >= -1e-9, at = (x) => (x - r.x0) / r.d[0], L = at(r.x1), marks = [], half = J.top.width / 2 + 60;
  const low = r.ends[0] !== 'ridge' && !r.ends[0].inside ? J.past.L : 0, high = r.ends[1] !== 'ridge' && !r.ends[1].inside ? J.past.R : 0;
  const room = J.top.width + 100, first = cols[0], last = cols[cols.length - 1];   // one near the edge of a canopy, where it is clear of the one at the column
  if (low > 300 && at(J.at.get(first)) - half > room) marks.push({ s: half }); if (high > 300 && L - half - at(J.at.get(last)) > room) marks.push({ s: L - half });
  r.ends.forEach((e, i) => { if (e !== 'ridge' && !e.inside) return; const s = e === 'ridge' ? Math.max(rec.pr, rec.tp + half, (J.deep - J.seat) * Math.abs(r.d[1] / r.d[0]) + J.bot.width / 2 + 100) : Math.max(rec.pr, e.p.d / 2 / r.d[0] + P.raf.d * Math.abs(r.d[1]) + rec.tp + half); marks.push({ s: i ? L - s : s, bolt: e !== 'ridge' }); });   // at a ridge the bottoms of the two joists lean toward each other
  for (const C of cols) if (J.over(C) && C.x > r.x0 && C.x < r.x1) marks.push({ s: at(J.at.get(C)), C });
  marks.sort((a, b) => a.s - b.s); const out = [];
  marks.forEach((k, i) => { const next = marks[i + 1]; out.push(k); if (!next) return; const gap = next.s - k.s, n = Math.ceil(gap / rec.jstep - 1e-6); for (let j = 1; j < n; j++) out.push({ s: k.s + gap * j / n }); });
  const near = out.findIndex((k, i) => i && k.s - out[i - 1].s < J.top.width + 40); if (near > 0) return null;
  return (up ? out : out.reverse()).map((k) => ({ ...k, s: r3(k.s), x: r3(r.x0 + k.s * r.d[0]) }));
}

export function joistSteel(B, J) {
  const { rec, K, P, cols, Y, hosts, Z } = B, raf = P.raf, bays = Y.slice(1).map((y, i) => y - Y[i]), hard = () => K.problems.some((p) => p.hard), d = rec.boltD, bolted = rec.jfix === 'bolt' || Math.max(...bays) >= FAR - 1;
  const topAt = (r, x) => [x, Z(Math.min(Math.max(x, r.x0 + 1e-6), r.x1 - 1e-6))], beams = [], rows = [], layout = [];
  for (const r of J.runs) { r.rows = rowsOf(B, J, r); if (!r.rows) { K.say('joist-near', {}, true); return null; } }
  // ---- the beams ----
  const half = SPLICE_HALF;
  for (const r of J.runs) {
    const inner = cols.filter((C) => C.inside && J.over(C) && C.x > r.x0 && C.x < r.x1), way = r.d[1] >= -1e-9 ? -1 : 1, cuts = [];
    if (rec.jsp > 0) for (const C of inner) {   // midway between two joists, clear of their seats and of the plate under the beam
      const want = C.x + way * rec.jsp, xs = r.rows.map((q) => q.x).sort((a, b) => a - b), mids = xs.slice(1).map((x, i) => ({ x: (x + xs[i]) / 2, room: (x - xs[i]) / 2 })).filter((q) => q.room > half + 90 && Math.abs(q.x - C.x) > J.cap.get(C).cpL / 2 + half + 30 && !cols.some((o) => o !== C && Math.abs(o.x - q.x) < o.p.d / 2 + half + 200));
      const best = mids.filter((q) => Math.sign(q.x - C.x) === way).sort((a, b) => Math.abs(a.x - want) - Math.abs(b.x - want) || Math.abs(b.x - C.x) - Math.abs(a.x - C.x))[0]; if (!best) { K.say('joist-splice', { l: mm(rec.jstep) }, true); return null; }
      cuts.push(r3(best.x)); if (Math.abs(best.x - want) > 50) K.say('joist-splice-at', { l: mm(Math.abs(best.x - C.x)) });
    }
    const marks = [r.x0, ...cuts.sort((a, b) => a - b), r.x1]; marks.slice(1).forEach((x1, i) => beams.push({ r, x0: marks[i], x1, first: !i, last: i === marks.length - 2 }));
  }
  const longest = Math.max(...beams.map((b) => (b.x1 - b.x0) / b.r.d[0])); if (longest > LONGEST) K.say('joist-beam-long', { l: mm(longest) });
  const g = rec.gauge || Math.round(Math.max(3 * d, 0.55 * raf.bf) / 5) * 5, up3 = (r) => [r.up[0], 0, r.up[1]], midAt = (r, x) => add2(topAt(r, x), mul2(r.up, -raf.d / 2));
  Y.forEach((y, f) => {
    const pre = 'f' + (f + 1) + '.', at = ([x, z]) => [x, y, z], list = [];
    beams.forEach((b, i) => {
      const key = pre + 'R' + (i + 1), r = b.r, e0 = b.first && r.ends[0] !== 'ridge' && r.ends[0].inside ? r.ends[0] : null, e1 = b.last && r.ends[1] !== 'ridge' && r.ends[1].inside ? r.ends[1] : null;
      const line = (x) => [x, Z(Math.min(Math.max(x, r.x0 + 1e-6), r.x1 - 1e-6)) - raf.d / 2 / r.d[0]];   // on the plumb line: a ridge's two beams meet there
      const a = b.first && r.ends[0] === 'ridge' ? line(b.x0) : e0 ? line(e0.x) : midAt(r, b.x0), z = b.last && r.ends[1] === 'ridge' ? line(b.x1) : e1 ? line(e1.x) : midAt(r, b.x1);
      K.bar(key, { profile: rec.raf, material: rec.material, a: at(a), b: at(z), v: up3(r), name: 'gen.name.girder' });
      list.push({ key, x0: b.x0, x1: b.x1 });
      if (!b.first) K.conn(key + '.s', { type: 'splice', a: '#' + pre + 'R' + i, aEnd: 'end', b: '#' + key, params: spliceFit(raf) });
      if (b.first && r.ends[0] === 'ridge') K.conn(key + '.ridge', { type: 'mitre', a: '#' + pre + 'R' + i, aEnd: 'end', b: '#' + key, bEnd: 'start', params: { tp: rec.tp, rows: rec.rows, boltD: d, hole: d + 2, mWidth: ceil5(raf.bf), mGauge: g, weld: rec.weld, ...pitchOf(rec, raf) } });
      for (const [C, end] of [[e0, 'start'], [e1, 'end']]) if (C) { const deep = raf.d * Math.hypot(1, r.d[1] / r.d[0]), room = deep - 2 * (raf.tf + rec.weld + 1.5 * d); K.conn(key + '.' + C.key, { type: 'endplate', beam: '#' + key, end, column: '#' + pre + C.key, params: { tp: rec.tp, width: Math.ceil(raf.bf / 5) * 5, rows: rec.rows, pitch: Math.max(1, rec.rows > 1 ? Math.floor(room / (rec.rows - 1) / 5) * 5 : 75), gauge: g, boltD: d, hole: d + 2, weld: rec.weld, ...(rec.stiff && C === e1 ? { cstSides: 3 } : {}) } }); }
      for (const C of cols) if (J.over(C) && C.x > b.x0 && C.x < b.x1) { const s = J.cap.get(C); K.conn(pre + C.key + '.cap', { type: 'capplate', column: '#' + pre + C.key, beam: '#' + key, params: { ...s, cpT: rec.jct, boltD: d, hole: d + 2, weld: rec.weld } }); }
    });
    hosts[f].beams = list; const of = (x) => list.find((q) => x >= q.x0 && x <= q.x1) || list.reduce((a, q) => (Math.min(Math.abs(q.x0 - x), Math.abs(q.x1 - x)) < Math.min(Math.abs(a.x0 - x), Math.abs(a.x1 - x)) ? q : a));
    hosts[f].beamAt = of;
  });
  B.hostAt = (f, i, x) => { const k = hosts[f].beamAt(x).key; return { key: k, main: k, web: k, top: k, bottom: k, t: raf.tf, tf: raf.tf, tw: raf.tw, bf: raf.bf, d: raf.d }; };
  if (hard()) return null;

  // ---- the joists ----
  const T = J.seat, tie = J.runs.map(() => []), g0 = Math.max(10, rec.pgap), edge = raf.bf / 2, ended = Math.max(edge, rec.over || 0), n = Y.length - 1, bridge = rec.jbr ? K.sec(rec.jbs) : null; if (rec.jbr && !bridge) return null;
  if (bridge && bridge.kind !== 'L') { K.say('joist-bridge', { name: bridge.name }, true); return null; }
  bearingOf(B, J, g0);
  J.runs.forEach((r, ri) => {
    const v = [-r.up[0], 0, -r.up[1]], up = up3(r), startOf = (b) => (b ? Y[b] + g0 / 2 : Y[0] - ended);
    const past = r.rows.flatMap(({ C }) => (C ? [...(rec.jstab ? [{ x: J.out(C) + 105, h: J.deep - J.bot.depth }] : []), { x: J.cap.get(C).cpW / 2, h: T + raf.d }, { x: C.p.bf / 2, h: T + raf.d + rec.jct }] : []));   // what stands beside the columns; the joists between them are the same, as the bridging goes from panel point to panel point
    const runs = bays.map((_, b) => { const y0 = startOf(b), out = edge + rec.jw / 2 + 20; return webRun(B, J, Y[b] + out - y0, Y[b + 1] - out - y0, past.map((q) => ({ s: Y[b] + q.x - y0, h: q.h })), past.map((q) => ({ s: Y[b + 1] - q.x - y0, h: q.h }))); }); if (runs.includes(null)) return;
    r.rows.forEach((row, i) => {
      const at = (y, h) => { const p = add2(topAt(r, row.x), mul2(r.up, T - h)); return [p[0], y, p[1]]; }; layout.push({ q: ri, s: r.d[1] >= -1e-9 ? row.s : r3((r.x1 - r.x0) / r.d[0] - row.s), x: row.x, z: r3(topAt(r, row.x)[1]) });
      for (let b = 0; b < n; b++) {
        const key = 'J' + (ri + 1) + '.' + (i + 1) + '.' + (b + 1), y0 = startOf(b), y1 = b < n - 1 ? Y[b + 1] - g0 / 2 : Y[n] + ended, len = y1 - y0, stab = row.C && rec.jstab, wide = row.C ? J.out(row.C) : 0;
        const { from, to, L } = runs[b], b0 = stab ? Y[b] + wide + 15 - y0 : L.bots[0] - 80, b1 = stab ? Y[b + 1] - wide - 15 - y0 : L.bots[L.bots.length - 1] + 80;
        oneJoist(B, J, key, { at: (v0, h) => at(y0 + v0, h), len, v, up, from, to, b0, b1, L });
        for (const [f, e] of [[b, 0], [b + 1, 1]]) K.conn(key + (e ? '.e' : '.s'), { type: 'joistseat', joist: '#' + key, support: '#' + hosts[f].beamAt(row.x).key, params: bolted || row.C || row.bolt ? { jsJoin: 0 } : { jsJoin: 1 } });
        tie[ri].push({ b, x: row.x, key, y0, L, row });
      }
      if (row.C && rec.jstab) stabs(B, J, r, row);
    });
  });
  if (bridge) J.runs.forEach((r, ri) => { for (let b = 0; b < n; b++) bridging(B, J, bridge, 'B' + (ri + 1) + '.' + (b + 1), tie[ri].filter((q) => q.b === b).sort((p, q) => p.x - q.x).map((q) => ({ key: q.key, L: q.L, no: q.row.s, at: q.x / r.d[0], p: (v, h) => { const p = add2(topAt(r, q.x), mul2(r.up, T - h)); return [p[0], q.y0 + v, p[1]]; } })), { len: bays[b], along: [r.d[0], 0, r.d[1]], up: up3(r) }); });
  if (hard()) return null; sayJoists(B, J, { bays, bolted });
  if (rec.jstab && cols.some((C) => !J.over(C))) K.say('joist-stab-ridge', {});
  return { rows: layout, count: tie.flat().length };
}
/** The panels of a joist's webs between two places, moved in from an end as far as what stands there needs: [{ s, h }], a point along it and how deep, that a bar has to pass clear of. */
export function webRun({ rec, K }, J, from, to, past0, past1) {
  const lines = () => joistLines({ d: J.deep, w: rec.jw, p: rec.jp, s0: from, s1: to }, J.top, J.bot), room = rec.jw + 4;
  for (let i = 0; i < 80 && to - from > 400; i++) {
    const L = lines(), at = ([a, b], h) => (h > b[1] + rec.jw ? null : a[0] + (b[0] - a[0]) * Math.min(1, (h - a[1]) / (b[1] - a[1]))), l = L.webs[0], z = L.webs[L.webs.length - 1];
    const a = past0.some((q) => at(l, q.h) !== null && at(l, q.h) < q.s + room), b = past1.some((q) => at(z, q.h) !== null && at(z, q.h) > q.s - room); if (!a && !b) return { from, to, L };
    if (a) from += 10; if (b) to -= 10;
  }
  K.say('joist-web-room', {}, true); return null;
}
/** One joist from its end: at(s, h) is a point s along it and h under the top of its top chord. v: down its section, up: up it. */
export function oneJoist(B, J, key, { at, len, v, up, from, to, b0, b1, L }) {
  const { rec, K } = B, rod = rodName(rec.jw), made = { type: 'beam', profile: J.top.name, material: rec.jmat, a: at(0, J.top.depth / 2), b: at(len, J.top.depth / 2), v };
  if (!J.own) { K.bar(key, { ...made, name: 'gen.name.joist', joist: { name: J.named.name, bot: rec.jbot, d: J.deep, w: rec.jw, p: rec.jp, s0: r3(from), s1: r3(to), b0: r3(b0), b1: r3(b1), ...(rec.jkg > 0 ? { kg: rec.jkg } : {}) } }); return; }
  K.bar(key, { ...made, name: 'gen.name.joist' });
  K.bar(key + 'b', { type: 'beam', profile: J.bot.name, material: rec.jmat, a: at(b0, J.deep - J.bot.depth / 2), b: at(b1, J.deep - J.bot.depth / 2), v: up, name: 'gen.name.joistbot', attach: key });
  if (!B.profiles.some((p) => p.name === rod.name)) B.profiles.push(rod.p);
  const size = Math.max(3, Math.min(6, Math.floor(rec.jw / 4))), O = at(0, 0), X = at(1, 0).map((x, i) => x - O[i]), side = [v[1] * X[2] - v[2] * X[1], v[2] * X[0] - v[0] * X[2], v[0] * X[1] - v[1] * X[0]];
  L.webs.forEach(([p, q], k) => { const w = key + 'w' + (k + 1); K.bar(w, { type: 'brace', profile: rod.name, material: 'A36', a: at(...p), b: at(...q), v: up, name: 'gen.name.joistweb', attach: key }); 
    for (const [e, host, h] of [['t', key, J.top.depth - 0.5], ['b', key + 'b', J.deep - J.bot.depth + 0.5]]) {   // along the edge of each angle, where the bar goes in between them
      const s = p[0] + (q[0] - p[0]) * (h - p[1]) / (q[1] - p[1]), l = 0.41 * rec.jw; [1, -1].forEach((g, i) => K.weld(w + e + (i + 1), host, w, { size, path: [s - l, s + l].map((x) => add(at(x, h), mul(side, g * rec.jw / 2))) }));
    } });
}
/** The rows of bridging between joists side by side, an angle under the top chords and one over the bottom ones, each beside a panel point of the other chord, where no bar is in its way.
 *  list: [{ key, L, no, at: its place across them, p(s, h) }]; along: the way across them. */
export function bridging(B, J, sec, name, list, { len, along, up }) {
  const { rec, K } = B, one = list[0], near = (l, s) => l.reduce((a, c) => (Math.abs(c - s) < Math.abs(a - s) ? c : a)), inner = one.L.tops.slice(1, -1), off = J.webAt ?? 0, spots = Array.from({ length: rec.jbr }, (_, k) => { const t = near(one.L.bots, off + len * (k + 1) / (rec.jbr + 1)); return [t, near(inner.length ? inner : one.L.tops, t)]; });
  if (list.length < 2) return; if ([0, 1].some((e) => new Set(spots.map((q) => q[e])).size < spots.length)) { K.say('joist-bridges', { n: rec.jbr }, true); return; }
  const groups = [[list[0]]]; list.slice(1).forEach((q, i) => { const c = groups[groups.length - 1]; c.push(q); if (i < list.length - 2 && list[i + 2].at - c[0].at > BRIDGE) groups.push([q]); });   // one ends and the next begins on the same joist
  spots.forEach((sp, k) => groups.forEach((c, j) => { for (const low of [0, 1]) {
    const h = low ? J.deep - J.bot.depth : J.top.depth, nn = low ? up : up.map((q) => -q), end = (q, sg, open) => add(add(q.p(sp[low], h), mul(along, sg * (open ? 80 : -5))), mul(nn, sec.width / 2)), key = name + '.' + (k + 1) + (low ? 'b' : 't') + (j + 1);
    K.bar(key, { type: 'brace', profile: sec.name, material: 'A36', a: end(c[0], -1, !j), b: end(c[c.length - 1], 1, j === groups.length - 1), u: nn, name: 'gen.name.bridging' });
    if (!low || J.own) for (const q of c) K.weld(key + '.' + q.no, key, low ? q.key + 'b' : q.key, { size: 3, field: true, most: 4 });
  } }));
}
/** Is the beam wide enough for the seats of two joists that meet on it? */
export function bearingOf({ K, P }, J, gap) { const has = (P.raf.bf - gap) / 2, need = J.seat > 90 ? 101.6 : 63.5; if (has < need - 0.5) K.say('joist-bearing', { has: mm(has), need: mm(Math.round(need)) }); }
/** What is said of the joists, whichever way they run. */
export function sayJoists(B, J, { bays, bolted }) {
  const { rec, K } = B;
  if (!rec.jbr) K.say('joist-no-bridge', {}); else K.say('joist-bridge-end', {});
  if (!rec.jstab) K.say('joist-no-stab', {});
  if (rec.jfix !== 'bolt' && bolted) K.say('joist-far', {}); if (Math.max(...bays) > 18288) { K.say('joist-tandem', {}); if (rec.jbr) K.say('joist-bridge-x', {}); }
  if (!J.own) K.say(rec.jkg > 0 ? 'joist-bought' : 'joist-bought-kg', { name: J.named.name }); if (!J.own && rec.jbr) K.say('joist-bridge-low', {});
  K.say('joist-weak', {});
}
/** The splice of a beam: two rows of bolts in its web where three do not fit. */
export const spliceFit = (raf) => { const h = Math.floor((raf.d - 2 * (raf.tf + (raf.r || 0)) - 20) / 5) * 5; return (sp.webRows - 1) * sp.webPitch + 2 * 34 > h ? { webRows: 2 } : {}; };
/** How thick the plates beside the columns are: they go in between the two angles of a bottom chord. */
export const stabT = (rec) => Math.min(12, realPlate(Math.max(6, rec.jw * 0.5)));
const pitchOf = (rec, raf) => { const v = rec.rows > 1 ? Math.floor((raf.d - 2 * raf.tf - 130) / (rec.rows - 1) / 5) * 5 : 0; return v >= 3 * rec.boltD ? { mPitch: v } : {}; };

/** The plates beside a column that hold the bottom chords of its joists: welded to its web, or to the beam's where the chord is up there. */
function stabs(B, J, r, row) {
  const { rec, K, P, Y, hosts, Z } = B, C = row.C, raf = P.raf, t = stabT(rec), n = Y.length - 1, out = J.out(C), reach = out + 15 + 90;
  if (t > rec.jw - 2) { K.say('joist-stab-gap', { w: mm(rec.jw) }, true); return; }
  const x = row.x, z0 = Z(x), { up, high, top, foot } = J.tab(C);
  for (let f = 0; f <= n; f++) for (const way of [f < n ? 1 : 0, f ? -1 : 0]) if (way) {
    const key = 'f' + (f + 1) + '.' + C.key + '.t' + (way > 0 ? 1 : 2), host = up ? hosts[f].beamAt(x).key : hosts[f].col[C.c].main, y0 = (up ? raf.tw : C.p.tw) / 2, p = (y, z) => { const h = (z - z0) / r.up[1]; return [x + r.up[0] * h, Y[f] + way * y, z]; };   // in the plane of the joist, which leans with the roof
    const loop = high <= top + 1 ? [p(y0, foot), p(reach, foot), p(reach, high), p(y0, high)] : [p(y0, foot), p(reach, foot), p(reach, high), p(out + 8, high), p(out + 8, top), p(y0, top)];
    K.plate(key, { loop, n: [r.d[0], 0, r.d[1]], t, material: 'A36', name: 'gen.name.stab', attach: host, holes: [{ at: p(reach - 35, foot + 35), d: PLUMB }] }); K.weld(key + 'w', key, host, { size: Math.min(rec.weld, 6), most: 2 });
  }
}
