/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-portal.js — portal frames and their roof from a few numbers. No DOM. Millimeters.
 *
 * x goes across the spans, y along the building, z up; the origin is the first frame's left column line at the underside of its base plate.
 * The eave height is the top of the steel at the outside face of the left column. Each span is framed between its columns.
 *   build 'rolled'   I sections. Without a haunch the program's own connections hold them: 'endplate' at the columns, 'mitre' at the ridge (and at the
 *                    outside eaves when asked), 'baseplate' at the feet. With a haunch the end plates are plates of the piece itself (gen-portal-joints.js)
 *   build 'tapered'  every member is a web and two flange plates; inside columns stay rolled
 *   build 'truss'    a truss from column to column in place of each rafter (gen-portal-truss.js)
 *   build 'joist'    a beam of rolled section over the columns, and joists on it in place of the purlins (gen-portal-joist.js, gen-portal-cross.js)
 * What stands on the frames is in gen-portal-roof.js: purlins, girts, doors and windows, sag rods, fly braces, eave struts, bracing. The end walls are in gen-portal-ends.js; struts on the slopes, moment frames along the walls and canopies in gen-portal-long.js.
 * No size is worked out here: they are the user's or the engineer's.
 *
 *   PORTAL_DEFAULTS, cleanPortal(raw) → record or null, buildPortal(rec, { profileOf }) → what gen-kit.js done() gives, with `lines` { x, y } for a grid
 */
import { cleanPortalCheck } from './portal-check-rec.js';
import { Kit, r3, mm, spacings, places, txt, num, pick, place } from './gen-kit.js';
import { joint, taperedColumn, taperedRafter, haunch, stiffeners, footPlate, meet } from './gen-portal-joints.js';
import { ON } from './gen-grid.js';
import { roofAndWalls, readDoors, bayList } from './gen-portal-roof.js';
import { rodName } from './rod-section.js';
import { TRUSS_FRAME, cleanTrussFrame, trussTop, trusses } from './gen-portal-truss.js';
import { JOIST_FRAME, cleanJoistFrame, joistPlan, joistSteel } from './gen-portal-joist.js';
import { crossPlan, crossSteel } from './gen-portal-cross.js';
import { LONG_DEFAULTS, cleanLong } from './gen-portal-long.js';
import { END_DEFAULTS, cleanEnds, splitDoors, endWalls } from './gen-portal-ends.js';

export const BUILDS = ['rolled', 'tapered', 'truss', 'joist'];
export const ROOFS = ['duo', 'gable', 'mono'], PURLIN_RUNS = ['gap', 'lap', 'through'], GIRT_WALLS = ['both', 'left', 'right', 'none'], CLIPS = ['weld', 'bolt'], HOLDS = ['bolt', 'weld'];
export const PORTAL_DEFAULTS = Object.freeze({
  kind: 'portal', origin: [0, 0, 0], angle: 0, grid: false, level: true, on: '', spans: '18000', bays: '4x6000', roof: 'duo', h: 6000, slope: 10, ref: 'center', build: 'rolled',
  col: 'W14x48', raf: 'W14x38', mid: 'W14x48', material: 'A992', cd0: 300, cd1: 600, rd0: 600, rd1: 350, bf: 200, tf: 12, tw: 8,
  eave: 'plate', haunchD: 0, haunchL: 1500, htw: 0, htf: 0, tp: 20, boltD: 20, rows: 4, gauge: 0, weld: 6, stiff: true,
  base: true, bt: 25, bl: 500, bw: 350, rod: 20, sx: 400, sy: 230, embed: 400,
  purlin: '8ZS2.75x070', girt: '8ZS2.75x070', coldMat: 'A653 Gr 50', pstep: '1500', pe: 500, pr: 300, run: 'gap', pgap: 10, lap: 650, over: 0, clip: 'weld', clipSec: 'L6x4x3/8', hold: 'bolt', ct: 6, cb: 12,
  sag: 0, sagW: 0, sagRidge: false, sagDiag: false, sagD: 16, girts: '1500 2x1500', walls: 'both', strut: '', fly: '', flySec: 'L2x2x3/16',
  rb: '', rbn: 2, wb: '', wbn: 1, brace: 'L3x3x1/4', brt: 10, brb: 2, brd: 16, doors: '', jamb: 'C8x11.5', ...END_DEFAULTS, ...TRUSS_FRAME, ...JOIST_FRAME, ...LONG_DEFAULTS,
});
const D = PORTAL_DEFAULTS, BLANK = new Set(['purlin', 'girt', 'girts', 'strut', 'fly', 'rb', 'wb', 'doors', 'mid']);

export function cleanPortal(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const f = (k, lo, hi) => num(raw[k], lo, hi, D[k]), w = (k, lo, hi) => Math.round(f(k, lo, hi)), b = (k) => (raw[k] === undefined ? D[k] : raw[k] === true), s = (k, n) => txt(raw[k], typeof raw[k] === 'string' && BLANK.has(k) ? '' : D[k], n);
  return {
    kind: 'portal', ...place(raw), grid: b('grid'), level: b('level'), on: ON.test(raw.on || '') ? raw.on : '', spans: s('spans', 120), bays: s('bays', 200), roof: pick(raw.roof, ROOFS, D.roof), h: f('h', 1500, 40000), slope: f('slope', 0, 57), ref: pick(raw.ref, ['center', 'outer'], D.ref), build: pick(raw.build, BUILDS, D.build),
    col: s('col'), raf: s('raf'), mid: s('mid'), material: s('material', 30), cd0: f('cd0', 100, 3000), cd1: f('cd1', 100, 3000), rd0: f('rd0', 100, 3000), rd1: f('rd1', 100, 3000), bf: f('bf', 80, 800), tf: f('tf', 4, 80), tw: f('tw', 3, 60),
    eave: pick(raw.eave, ['plate', 'mitre'], D.eave), haunchD: f('haunchD', 0, 2000), haunchL: f('haunchL', 200, 10000), htw: f('htw', 0, 60), htf: f('htf', 0, 80), tp: f('tp', 5, 80), boltD: f('boltD', 8, 40), rows: w('rows', 1, 12), gauge: f('gauge', 0, 500), weld: f('weld', 3, 30), stiff: b('stiff'),
    base: b('base'), bt: f('bt', 6, 120), bl: f('bl', 100, 3000), bw: f('bw', 80, 2000), rod: f('rod', 8, 80), sx: f('sx', 0, 2900), sy: f('sy', 0, 1900), embed: f('embed', 50, 3000),
    purlin: s('purlin'), girt: s('girt'), coldMat: s('coldMat', 30), pstep: s('pstep', 200), pe: f('pe', 0, 5000), pr: f('pr', 0, 5000), run: pick(raw.run, PURLIN_RUNS, D.run), pgap: f('pgap', 0, 100), lap: f('lap', 200, 4000), over: f('over', 0, 2000), clip: pick(raw.clip, CLIPS, D.clip), clipSec: s('clipSec'), hold: pick(raw.hold, HOLDS, D.hold), ct: f('ct', 3, 30), cb: f('cb', 6, 24),
    sag: w('sag', 0, 3), sagW: w('sagW', 0, 3), sagRidge: b('sagRidge'), sagDiag: b('sagDiag'), sagD: f('sagD', 8, 40), girts: s('girts', 200), walls: pick(raw.walls, GIRT_WALLS, D.walls), strut: s('strut'), fly: s('fly', 80), flySec: s('flySec'),
    rb: s('rb', 80), rbn: w('rbn', 1, 6), wb: s('wb', 80), wbn: w('wbn', 1, 6), brace: s('brace'), brt: f('brt', 4, 40), brb: w('brb', 1, 6), brd: f('brd', 8, 30), doors: s('doors', 1200), jamb: s('jamb'), ...cleanEnds(raw), ...cleanTrussFrame(raw), ...cleanJoistFrame(raw), ...cleanLong(raw), ...(raw.check && typeof raw.check === 'object' ? { check: cleanPortalCheck(raw.check) } : {}),   // only where strength is asked for
  };
}

export function buildPortal(rec, { profileOf: secs }) {
  const truss = rec.build === 'truss'; if (truss) rec = { ...rec, haunchD: 0, eave: 'plate' };
  const joist = rec.build === 'joist'; if (joist) rec = { ...rec, haunchD: 0, eave: 'plate', purlin: '', sag: 0, sagRidge: false, fly: '', rs: 0 }; const cross = joist && rec.jrun === 'across';   // the joists are in the place of all that; their bridging too
  const profiles = [], rod = rodName(rec.sagD), profileOf = (n) => secs(n) || (n === rod.name ? rod.p : null);
  const K = new Kit({ origin: rec.origin, angle: rec.angle, profileOf }), tapered = rec.build === 'tapered', hard = () => K.problems.some((p) => p.hard);
  const spans = spacings(rec.spans, 10), bays = spacings(rec.bays, 60);
  if (!spans) K.say('spans', {}, true); if (!bays) K.say('bays', {}, true);
  const P = { col: tapered ? null : K.sec(rec.col), raf: tapered ? null : truss ? trussTop(rec, K) : K.sec(rec.raf), mid: spans?.length > 1 ? K.sec(rec.mid || rec.col) : null, purlin: rec.purlin ? K.sec(rec.purlin) : null, girt: rec.girt && rec.walls !== 'none' && rec.girts ? K.sec(rec.girt) : null };
  for (const k of truss ? ['col', 'mid'] : ['col', 'raf', 'mid']) if (P[k] && P[k].kind !== 'I') K.say('portal-i', { name: P[k].name }, true);
  if (hard()) return { ...K.done(), lines: null };
  const wide = tapered && rec.ref !== 'outer', L = spans.reduce((a, d) => a + d, 0), Y = places(bays), G = places(spans), ns = spans.length;
  if (wide) K.say('taper-ref', {});
  const outer = tapered || rec.ref === 'outer', dc = tapered ? 0 : P.col.d, xL = outer ? 0 : -dc / 2, xR = outer ? L : L + dc / 2, m = rec.slope / 100;
  const edges = [xL, ...G.slice(1, -1), xR];
  // ---- the line of the top of the steel ----
  const ridges = rec.roof === 'mono' ? [] : rec.roof === 'gable' ? [(xL + xR) / 2] : edges.slice(0, -1).map((x, i) => (x + edges[i + 1]) / 2);
  const mids = truss ? G.map((x, i) => (outer && i === 0 ? xL + dc / 2 : outer && i === ns ? xR - dc / 2 : x)) : null;   // trusses are alike about the middle between their columns' lines
  if (truss && rec.roof === 'duo') ridges.splice(0, ns, ...spans.map((_, i) => (mids[i] + mids[i + 1]) / 2));
  const Z = truss && rec.roof === 'duo' ? (x) => { let i = 0; while (i < ns - 1 && x > mids[i + 1]) i++; return rec.h + m * (dc / 2 + Math.min(x - mids[i], mids[i + 1] - x)); } : rec.roof === 'mono' ? (x) => rec.h + m * (x - xL) : rec.roof === 'gable' ? (x) => rec.h + m * Math.min(x - xL, xR - x) : (x) => { const i = Math.max(0, Math.min(ns - 1, edges.findIndex((e, k) => k && x <= edges[k] + 1e-6) - 1)); return rec.h + m * Math.min(x - edges[i], edges[i + 1] - x); };
  if (truss && rec.fly) K.say('fly-truss', {}, true); if (truss && rec.clip === 'bolt' && P.raf.kind === 'RHS') K.say('clip-tube', { name: P.raf.name }, true); if (truss && rec.rb && P.raf.kind === 'T') K.say('truss-brace', { name: P.raf.name }, true);
  if (rec.roof !== 'mono' && rec.slope < 0.5) K.say('no-slope', {}, true); else if (rec.roof !== 'mono' && !tapered && !truss && !(rec.haunchD > 0) && rec.slope < 1.1) K.say('flat-ridge', {}, true);   // the program's own mitre wants two degrees or so between its members

  // ---- the columns' lines, and the rafters between them ----
  const cols = edges.map((e, c) => { const inside = c > 0 && c < ns, p = inside ? P.mid : P.col, x = inside ? G[c] : tapered ? null : outer ? (c ? xR - dc / 2 : xL + dc / 2) : G[c]; return { c, inside, side: c === 0 ? 1 : c === ns ? -1 : 0, tapered: tapered && !inside, p, x, key: 'C' + (c + 1), profile: inside ? rec.mid || rec.col : rec.col }; });
  const topAt = (x) => [x, Z(x)], along = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  // the inside face a rafter comes to: a point of it and its direction into the span
  const face = (C, way) => {
    if (!C.tapered) return { p: [C.x + way * C.p.d / 2, 0], n: [way, 0], t: C.p.tf };
    const base = rec.base ? rec.bt : 0, a = [C.side > 0 ? xL + rec.cd0 : xR - rec.cd0, base], b = [C.side > 0 ? xL + rec.cd1 : xR - rec.cd1, rec.h], d = along(a, b);
    return { p: a, n: C.side > 0 ? [d[1], -d[0]] : [-d[1], d[0]], t: rec.tf };
  };
  const pieces = [];
  spans.forEach((_, s) => {
    const r = ridges.find((x) => x > edges[s] + 1000 && x < edges[s + 1] - 1000), A = cols[s], B = cols[s + 1], one = (k, x0, x1, ends) => { const d = along(topAt(x0 + 1e-6), topAt(x1 - 1e-6)), up = [-d[1], d[0]], low = d[1] >= 0 ? 'a' : 'b', depth = tapered ? (low === 'a' ? [rec.rd0, rec.rd1] : [rec.rd1, rec.rd0]) : [P.raf.d, P.raf.d]; pieces.push({ key: 'R' + (s + 1) + k, s, x0, x1, d, up, depth, p: P.raf, ends, top: topAt(x0 + 1e-6) }); };
    if (r) { one('a', edges[s], r, [A, 'ridge']); one('b', r, edges[s + 1], ['ridge', B]); } else { if (ridges.some((x) => x > edges[s] + 1 && x < edges[s + 1] - 1)) K.say('ridge-near', {}, true); one('', edges[s], edges[s + 1], [A, B]); }
  });
  const own = tapered || rec.haunchD > 0;
  if (!own && rec.eave === 'mitre' && ns > 1) K.say('mitre-inside', {});
  if (own && rec.eave === 'mitre') K.say(tapered ? 'mitre-taper' : 'mitre-haunch', {}, true);
  for (const q of pieces) {
    const run = q.x1 - q.x0, want = (q.ends[0] !== 'ridge' ? 1 : 0) + (q.ends[1] !== 'ridge' ? 1 : 0); if (rec.haunchD > 0 && rec.haunchL * want > run * 0.8) K.say('haunch-long', { l: mm(rec.haunchL), run: mm(run) }, true);
    if (Math.max(...q.depth) * 2 > run) K.say('rafter-short', { run: mm(run) }, true);
  }
  const foot = joist ? 1000 : truss ? rec.h - rec.td - P.raf.d : Math.min(...pieces.map((q) => rec.h - Math.max(...q.depth) * 1.2 - rec.haunchD)); if (foot < 500) K.say('low-eave', { h: mm(rec.h) }, true);
  if (hard()) return { ...K.done(), lines: null };

  const B = { rec, K, P, cols, pieces, Y, G, xL, xR, edges, Z, tapered, face, bf: tapered ? rec.bf : P.raf.bf, side: (way) => cols[way > 0 ? 0 : ns], hosts: [], profiles, rod };
  if (joist) { B.joist = cross ? crossPlan(B) : joistPlan(B); if (!B.joist) return { ...K.done(), lines: null }; }
  Y.forEach((y, i) => { const pre = 'f' + (i + 1) + '.'; B.hosts.push(frameAt(B, pre, y)); });
  if (truss) { B.top = K.sec(rec.ttop); B.truss = trusses(B); if (!B.truss) return { ...K.done(), lines: null }; B.hostAt = B.truss.hostAt; }
  const J = joist ? (cross ? crossSteel : joistSteel)(B, B.joist) : null; if (joist && !J) return { ...K.done(), lines: null }; if (cross) rec = { ...rec, ends: '', rb: '', strut: '' }; if (joist) B.rec = { ...rec, can: 0, over: 0 };   // how far the roof goes past the walls is in the beams and the joists already
  const ends = !!rec.ends, roof = roofAndWalls(ends ? { ...B, rec: { ...rec, doors: splitDoors(rec.doors).sides, ...(joist ? { can: 0, over: 0 } : {}) } } : B), wall = ends && !hard() ? endWalls(joist ? { ...B, rec: { ...rec, over: 0 } } : B, rec.girt && rec.girts ? K.sec(rec.girt) : null) : null;
  if (J) Object.assign(roof.layout, { rows: J.rows, bridged: J.bridged, ...(J.lines ? { joists: J.lines } : {}) });
  const out = K.done({ frames: Y.length, spans: ns, ridge: r3(Math.max(...pieces.flatMap((q) => [Z(q.x0 + 1e-6), Z(q.x1 - 1e-6)]))), clear: r3(B.truss ? B.truss.clear : joist ? B.joist.clear : foot), ...(J ? { joists: J.count } : {}), purlins: roof.purlins, girts: roof.girts, layout: roof.layout, ...(wall ? { ends: wall } : {}), work: { frame: pieces.map((q) => [topAt(q.x0 + 1e-6), topAt(q.x1 - 1e-6)]), cols: edges, ...(B.truss ? { truss: B.truss.work } : {}) } });
  return { ...out, profiles: profiles.filter((p) => !secs(p.name)), lines: { x: G, y: Y } };
}
export { bayList, readDoors };

/** One frame at y: what stands on it is told which key to weld to. */
function frameAt(B, pre, y) {
  const { rec, K, P, cols, pieces, Z, tapered, face } = B, at = ([x, z]) => [x, y, z], own = tapered || rec.haunchD > 0, H = { y, col: [], raf: [] }, F = { ...B, pre, y, at };
  const mitred = (C) => !own && rec.eave === 'mitre' && !C.inside;
  for (const C of cols) {
    const key = pre + C.key;
    if (C.tapered) { H.col.push(taperedColumn(F, C, key)); continue; }
    const beside = pieces.filter((q) => q.ends.includes(C)), q = beside[0], same = beside.length < 2 || Math.abs(beside[0].d[1] - beside[1].d[1]) < 1e-6;
    const under = B.joist?.topOf(C) ?? null, top = under !== null ? under : mitred(C) ? meet(sub2(q.top, mul2(q.up, P.raf.d / 2)), q.d, [C.x, 0], [1, 0])[1] : Math.max(...[-1, 1].map((s) => Z(C.x + s * C.p.d / 2)));
    K.bar(key, { type: 'column', profile: C.profile, material: rec.material, a: at([C.x, 0]), b: at([C.x, top]), v: [1, 0, 0], name: 'gen.name.column' });
    if (!mitred(C) && same && under === null) K.cut(key, 'end', at(q.top), [q.up[0], 0, q.up[1]]);
    if (rec.base) K.conn(key + '.base', { type: 'baseplate', column: '#' + key, params: { tp: rec.bt, length: rec.bl, width: rec.bw, rodD: rec.rod, hole: rec.rod + 13, sx: rec.sx, sy: rec.sy, embed: rec.embed, weld: rec.weld } });
    // a mitred knee's plates: how low they come over the middle of the column, within 20 of x
    const corner = mitred(C) ? (() => { const s = C.side, b = unit2([q.d[0] * s, q.d[1] * s - 1]), slope = Math.abs(b[1] / b[0]); return () => top - 20 * slope - rec.tp / Math.abs(b[0]); })() : null;
    H.col.push({ corner, main: key, web: key, out: key, tw: C.p.tw, x: C.x, bf: C.p.bf, d: C.p.d, faces: [C.x - C.p.d / 2, C.x + C.p.d / 2], inner: () => [C.x - C.p.d / 2 + C.p.tf, C.x + C.p.d / 2 - C.p.tf], clip: 20 });
  }
  if (rec.build === 'truss' || B.joist) return H;   // what they carry: gen-portal-truss.js, gen-portal-joist.js
  const level = (C) => { const l = pieces.filter((q) => q.ends.includes(C)); return l.length === 2 && Math.abs(l[0].d[1] + l[1].d[1]) < 1e-6; };
  const g = rec.gauge || Math.round(Math.max(3 * rec.boltD, 0.55 * B.bf) / 5) * 5, plates = new Map();
  for (const q of pieces) {
    const key = pre + q.key, host = { q, main: key, web: key, top: key, bottom: key };
    if (!own) {   // the program's own connections: the line of the rafter goes on to the column's line, and they cut it
      const apart = rec.rows > 1 ? Math.floor((P.raf.d - 2 * P.raf.tf - 130) / (rec.rows - 1) / 5) * 5 : 0;   // rows far enough from the flanges for a wrench, where there is room
      const mid = sub2(q.top, mul2(q.up, P.raf.d / 2)), ends = q.ends.map((e, i) => (e === 'ridge' ? meet(mid, q.d, [i ? q.x1 : q.x0, 0], [1, 0]) : meet(mid, q.d, [e.x, 0], [1, 0])));
      K.bar(key, { profile: rec.raf, material: rec.material, a: at(ends[0]), b: at(ends[1]), v: [q.up[0], 0, q.up[1]], name: 'gen.name.rafter' });
      q.ends.forEach((e, i) => {
        if (e === 'ridge') { if (i) K.conn(key + '.ridge', { type: 'mitre', a: '#' + key, aEnd: 'end', b: '#' + key.slice(0, -1) + 'b', bEnd: 'start', params: { tp: rec.tp, rows: rec.rows, boltD: rec.boltD, hole: rec.boltD + 2, mGauge: g, weld: rec.weld, ...(apart >= 3 * rec.boltD ? { mPitch: apart } : {}) } }); return; }
        const c = pre + e.key;
        if (mitred(e)) K.conn(key + '.' + e.key, { type: 'mitre', a: '#' + c, aEnd: 'end', b: '#' + key, bEnd: i ? 'end' : 'start', params: { tp: rec.tp, rows: rec.rows, boltD: rec.boltD, hole: rec.boltD + 2, mGauge: g, weld: rec.weld } });
        else { const depth = P.raf.d * Math.hypot(1, q.d[1] / q.d[0]), room = depth - 2 * (P.raf.tf + rec.weld + 1.5 * rec.boltD), pitch = rec.rows > 1 ? Math.floor(room / (rec.rows - 1) / 5) * 5 : 75; K.conn(key + '.' + e.key, { type: 'endplate', beam: '#' + key, end: i ? 'end' : 'start', column: '#' + c, params: { tp: rec.tp, width: Math.ceil(P.raf.bf / 5) * 5, rows: rec.rows, pitch: Math.max(1, pitch), gauge: g, boltD: rec.boltD, hole: rec.boltD + 2, weld: rec.weld, ...(rec.stiff && !(e.inside && !i && cols[e.c] && level(e)) ? { cstSides: 3 } : {}) } }); }   // two rafters at one level share their stiffeners
      });
    } else {
      const planes = q.ends.map((e, i) => { const f = e === 'ridge' ? { p: [i ? q.x1 : q.x0, 0], n: [i ? -1 : 1, 0], t: 0 } : face(e, i ? -1 : 1); return { ...f, ridge: e === 'ridge', C: e, far: [f.p[0] + f.n[0] * rec.tp, f.p[1] + f.n[1] * rec.tp] }; });
      if (tapered) Object.assign(host, taperedRafter(F, q, key, planes)); else {
        const mid = sub2(q.top, mul2(q.up, P.raf.d / 2)), [f0, f1] = q.ends[0] === 'ridge' ? [planes[1], planes[0]] : planes;   // both slopes from the eave up: turned half round they are one piece
        K.bar(key, { profile: rec.raf, material: rec.material, a: at(meet(mid, q.d, f0.far, f0.n)), b: at(meet(mid, q.d, f1.far, f1.n)), v: [q.up[0], 0, q.up[1]], name: 'gen.name.rafter' });
        K.cut(key, 'start', at(f0.far), [f0.n[0], 0, f0.n[1]]); K.cut(key, 'end', at(f1.far), [f1.n[0], 0, f1.n[1]]);
      }
      planes.forEach((f, i) => {
        const h = !f.ridge && rec.haunchD > 0 ? haunch(F, q, key, f, i, host) : null, to = f.ridge ? (i ? null : plates.get(pre + q.s)) : { key: H.col[f.C.c].side?.[i ? 0 : 1] || H.col[f.C.c].main, t: f.t };
        const made = joint(F, q, key + (i ? '.e2' : '.e1'), f, { host, h, g, to });
        if (f.ridge && i) plates.set(pre + q.s, { key: key + '.e2', t: rec.tp });
        const to2 = !f.ridge && H.col[f.C.c]; if (to2 && rec.stiff && !(to2.stiff ||= []).some((z) => Math.abs(z - made.low) < 30)) { to2.stiff.push(made.low); stiffeners(F, to2, key + (i ? '.s2' : '.s1'), made.low); }   // two rafters at one level share theirs
      });
    }
    H.raf.push(host);
  }
  return H;
}
const unit2 = (a) => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l]; };
const sub2 = (a, b) => [a[0] - b[0], a[1] - b[1]], mul2 = (a, k) => [a[0] * k, a[1] * k];
