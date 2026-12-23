/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-truss.js — a whole truss from a few numbers: its panel points, chords, webs, joints, splices, camber and bearing plates. No DOM. Millimeters.
 *
 * The truss stands in its own x–z plane; its bottom chord's line runs level (or tilted) from the origin. Every chord and web has the middle of its area on the
 * line between two work points. What holds a web depends on the two sections (jointOf):
 *   'cut'     a tube, wide flange on a flat chord (I, C, rectangular tube), cut to its face and welded; a round tube on a round one, cut as a saddle
 *   'lap'     angles welded on a tee's stem, or on a plate: butted to the stem where it is too short, or between the two angles of the chord
 *   'gusset'  the program's own bracing gusset (conn-bracing.js, layout 'mid') on a chord with a flat side, bolted or welded
 * No size is worked out here: the sections, plates and welds are the user's or the engineer's.
 *
 *   TRUSS_DEFAULTS, cleanTruss(raw) → record or null, buildTruss(rec, { profileOf }) → what gen-kit.js done() gives
 *   webLayout(web, xs) → [{ k, top, bot }]   which panel points each web joins
 */
import { realPlate, Kit, add, sub, mul, dot, norm, len, r3, mm, spacings, places, middleOfArea, txt, num, pick, place, turn360 } from './gen-kit.js';
import { frame } from './geom.js';
import { saddleFit } from './saddle.js';
import { convex, roundOut, tidy } from './gusset-outline.js';
import { doubleName } from './double-angle.js';
import { endPlan, joinEnds, chordEnd } from './gen-truss-ends.js';

export const SHAPES = ['parallel', 'mono', 'pitched', 'bow'], WEBS = ['pratt', 'howe', 'warren', 'warrenv', 'fan'];
export const TRUSS_DEFAULTS = Object.freeze({
  kind: 'truss', origin: [0, 0, 0], angle: 0, shape: 'parallel', web: 'pratt', span: 12000, h0: 1500, h1: 2500, tilt: 0, panels: '8', rows: '',
  top: 'HSS5x5x1/4', bottom: 'HSS5x5x1/4', vert: 'HSS2x2x1/4', diag: 'HSS2x2x1/4', post: 'HSS2x2x1/4', material: 'A500 Gr B',
  joint: 'weld', t: 10, weld: 5, gap: 20, eccAuto: true, ecc: 0, lap: 100, bolted: true, boltD: 16, bolts: 2,
  splitTop: '', splitBottom: '', camber: 0, ext: 150, bear: 'none', seatT: 12, seatL: 200, seatW: 240, seatD: 16, seatG: 180, seatX: 90, seatSlot: 0, ends: 'free', endD: 20, endN: 2, endT: 10,
});
const D = TRUSS_DEFAULTS;

export function cleanTruss(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const f = (k, lo, hi) => num(raw[k], lo, hi, D[k]), s = (k, n) => txt(raw[k], typeof raw[k] === 'string' && (k === 'rows' || k.startsWith('split')) ? '' : D[k], n);
  return {
    kind: 'truss', ...place(raw), shape: pick(raw.shape, SHAPES, D.shape), web: pick(raw.web, WEBS, D.web), span: f('span', 500, 120000), h0: f('h0', 0, 15000), h1: f('h1', 0, 15000), tilt: f('tilt', -30000, 30000),
    panels: s('panels', 200), rows: s('rows', 200), top: s('top'), bottom: s('bottom'), vert: s('vert'), diag: s('diag'), post: s('post'), material: s('material', 30),
    joint: pick(raw.joint, ['weld', 'gusset'], D.joint), t: f('t', 3, 60), weld: f('weld', 2, 30), gap: f('gap', 0, 200), eccAuto: raw.eccAuto === undefined ? D.eccAuto : raw.eccAuto === true, ecc: f('ecc', -500, 500), lap: f('lap', 20, 1000),
    bolted: raw.bolted === undefined ? D.bolted : raw.bolted === true, boltD: f('boltD', 6, 40), bolts: Math.round(f('bolts', 1, 12)), splitTop: s('splitTop', 80), splitBottom: s('splitBottom', 80), camber: f('camber', 0, 500), ext: f('ext', 0, 3000),
    bear: pick(raw.bear, ['none', 'bottom', 'top'], D.bear), seatT: f('seatT', 5, 80), seatL: f('seatL', 50, 1000), seatW: f('seatW', 50, 1000), seatD: f('seatD', 6, 40), seatG: f('seatG', 20, 900), seatX: f('seatX', 0, 900), seatSlot: f('seatSlot', 0, 200), ends: pick(raw.ends, ['free', 'auto'], D.ends), endD: f('endD', 12, 36), endN: Math.round(f('endN', 1, 8)), endT: f('endT', 6, 40),
  };
}

/** The panel points along the span: a number of equal panels, or their lengths. { xs } or { code, fills }. */
export function panelPoints(text, span) {
  const one = /^\s*(\d{1,2})\s*$/.exec(text);
  if (one) { const n = Number(one[1]); return n >= 2 && n <= 60 ? { xs: Array.from({ length: n + 1 }, (_, i) => r3(span * i / n)) } : { code: 'panels', fills: {} }; }
  const l = spacings(text); if (!l || l.length < 2) return { code: 'panels', fills: {} };
  const xs = places(l), sum = xs[xs.length - 1];
  return Math.abs(sum - span) > 1 ? { code: 'panels-sum', fills: { sum: mm(sum), span: mm(span) } } : { xs: [...xs.slice(0, -1), span] };
}

export function webLayout(web, xs) {
  const n = xs.length - 1, L = xs[n], out = [];
  for (let i = 1; i < n; i++) if (web === 'pratt' || web === 'howe' || web === 'warrenv') out.push({ k: 'V' + i, top: i, bot: i });
  if (web === 'fan') { for (let c = 2; c < n; c += 4) for (let i = c - 2; i <= c + 2; i++) out.push({ k: (i === c ? 'V' : 'D') + c + '.' + (i - c + 3), top: i, bot: c }); return out; }
  for (let i = 0; i < n; i++) {
    const left = (xs[i] + xs[i + 1]) / 2 < L / 2 + 1e-6, down = web === 'pratt' ? left : web === 'howe' ? !left : i % 2 === 1;   // down: from the top chord on the left to the bottom one on the right
    out.push(down ? { k: 'D' + (i + 1), top: i, bot: i + 1 } : { k: 'D' + (i + 1), top: i + 1, bot: i });
  }
  return out;
}

const FLAT = ['I', 'RHS', 'C'], ANG = ['L', '2L'];
/** How a web of one section is held to a chord of the other: 'cut' | 'lap' | 'gusset', or { why }. */
export function jointOf(chord, web, joint) {
  if (chord.kind === 'T') return ANG.includes(web.kind) ? 'lap' : { why: 'tee-web' };
  if (chord.kind === '2L') return !ANG.includes(web.kind) ? { why: 'double-web' } : joint === 'gusset' ? 'lap' : { why: 'double-plate' };
  if (chord.kind === 'CHS') return joint === 'gusset' ? { why: 'round-plate' } : web.kind === 'CHS' ? 'cut' : { why: 'round-web' };
  if (!FLAT.includes(chord.kind)) return { why: 'chord' };
  if (joint === 'gusset') return ['L', '2L', 'C', 'T', 'RHS', 'CHS'].includes(web.kind) ? 'gusset' : { why: 'gusset-web' };
  return ['RHS', 'CHS', 'I'].includes(web.kind) ? 'cut' : { why: 'weld-web' };
}

/** Panel numbers ('4' or '3 6') where a chord is spliced, in the middle of that panel. */
function splitPlaces(text, xs) {
  if (!text) return { at: [] };
  const ns = text.split(/[\s,;]+/).filter(Boolean).map(Number);
  if (ns.some((n) => !Number.isInteger(n) || n < 1 || n > xs.length - 1) || new Set(ns).size < ns.length || ns.length > 10) return { bad: true };
  return { at: ns.sort((a, b) => a - b).map((n) => r3((xs[n - 1] + xs[n]) / 2)) };
}

export function buildTruss(rec, { profileOf, cols = null }) {
  const K = new Kit({ origin: rec.origin, angle: rec.angle, profileOf }), P = { T: K.sec(rec.top), B: K.sec(rec.bottom), V: K.sec(rec.vert), D: K.sec(rec.diag), E: K.sec(rec.post) };
  const pp = panelPoints(rec.panels, rec.span);
  if (pp.code) K.say(pp.code, pp.fills, true);
  if (K.problems.some((p) => p.hard)) return K.done();
  const xs = [...pp.xs], n = xs.length - 1, L = rec.span, sharp = rec.shape !== 'parallel' && rec.shape !== 'mono' && rec.h0 < 1;
  const curve = (x) => rec.h0 + (rec.h1 - rec.h0) * 4 * x * (L - x) / (L * L), bow = (x) => { const i = Math.max(1, pp.xs.findIndex((v) => v >= x - 1e-9)), a = pp.xs[i - 1], b = pp.xs[i]; return curve(a) + (curve(b) - curve(a)) * (x - a) / (b - a); };   // straight from panel point to panel point, also where a splice is between them
  const H = (x) => (rec.shape === 'parallel' ? rec.h0 : rec.shape === 'mono' ? rec.h0 + (rec.h1 - rec.h0) * x / L : rec.shape === 'pitched' ? rec.h0 + (rec.h1 - rec.h0) * (1 - Math.abs(2 * x / L - 1)) : bow(x));
  const tilt = (x) => rec.tilt * x / L, bot = (x) => [x, 0, tilt(x)], top = (x) => [x, 0, tilt(x) + H(x)];
  if (rec.web === 'fan' && n % 4) K.say('fan-panels', { n, next: Math.ceil(n / 4) * 4 }, true);
  if (rec.shape === 'pitched' && !xs.some((x) => Math.abs(x - L / 2) < 0.5)) K.say('ridge', {}, true);
  if ((rec.shape === 'pitched' || rec.shape === 'bow') && !(rec.h1 > rec.h0)) K.say('rise', {}, true);
  if ((rec.web === 'pratt' || rec.web === 'howe') && n % 2) K.say('odd', {});
  if (rec.web === 'warren' && n % 2) K.say('odd-warren', {});
  // what can be joined with what
  const kinds = new Map();
  for (const [ck, wk] of [['T', 'D'], ['B', 'D'], ['T', 'V'], ['B', 'V'], ['T', 'E'], ['B', 'E']]) {
    if (wk === 'V' && rec.web === 'warren') continue;
    const j = jointOf(P[ck], P[wk], rec.joint); if (j.why) K.say(j.why, { chord: P[ck].name, web: P[wk].name }, true); kinds.set(ck + wk, j);
  }
  const how = [...new Set([...kinds.values()])];
  if (how.length > 1 && how.every((h) => typeof h === 'string')) K.say('mixed', {}, true);
  if (sharp && how[0] !== 'cut' && P.B.kind !== '2L') K.say('heel-kind', {}, true);
  const least = (P.T.depth + P.B.depth) / 2 + 100, low = Math.min(rec.h0, H(L)); if (!sharp && low < least) K.say('low', { h: mm(low), min: mm(least) }, true);
  const sT = splitPlaces(rec.splitTop, xs), sB = splitPlaces(rec.splitBottom, xs);
  if (sT.bad || sB.bad) K.say('splits', { n }, true); else if (sT.at.length !== sB.at.length) K.say('splits-pair', {}, true);
  const rows = rec.rows ? spacings(rec.rows) : []; if (!rows) K.say('rows', {}, true); else if ((rows.length + 1) * (4 * n + 8) > 4000) K.say('many', { n: (rows.length + 1) * (4 * n + 8), max: 4000 }, true);
  if (K.problems.some((p) => p.hard)) return K.done();

  const mode = how[0], tp = mode === 'lap' ? (P.B.kind === 'T' ? realPlate(Math.max(P.B.tw, P.T.tw)) : P.B.gap) : rec.t, tOf = (ck) => (P[ck].kind === 'T' ? tp : P[ck].kind === '2L' ? P[ck].gap : rec.t);
  const own = (ck) => (P[ck].kind === 'T' ? P[ck].tw : tOf(ck)); if (mode === 'lap' && Math.abs(own('T') - own('B')) > 1) K.say('plates-differ', { a: mm(own('T')), b: mm(own('B')) }, true);
  if (mode === 'lap' && !(tp >= 3)) K.say('no-gap', {}, true);
  // a web of two angles is as far apart as the plate is thick
  const webSec = (k) => {
    let name = { V: rec.vert, D: rec.diag, E: rec.post }[k], p = P[k];
    if (p.kind === '2L' && Math.abs(p.gap - tp) > 0.05) { const want = doubleName(p.leg, Math.round(tp * 100) / 100, p.slbb), q = profileOf(want); if (q) { K.say('web-gap', { was: p.name, now: q.name }); name = q.name; p = q; } }
    return { name, p, cen: how[0] === 'gusset' ? [0, 0] : middleOfArea(p) };   // the program's gusset sets its bolts out from the middle of the leg
  }, W = { V: webSec('V'), D: webSec('D'), E: webSec('E') };
  // along the edge of thin steel a fillet is smaller than it is thick (AISC 360-22 J2.2b)
  const webWeld = (p) => { const e = ['L', '2L'].includes(p.kind) ? p.leg?.t || p.t : p.kind === 'T' || p.kind === 'C' ? p.tf : 0; return e ? Math.max(2, Math.min(rec.weld, Math.floor((e < 6 ? e : e - 1.6) * 2) / 2)) : rec.weld; };
  if (mode === 'lap' || (mode === 'gusset' && !rec.bolted)) for (const k of ['V', 'D', 'E']) if ((k !== 'V' || rec.web !== 'warren') && webWeld(W[k].p) < rec.weld) K.say('weld-thin', { web: W[k].p.name, w: mm(webWeld(W[k].p)), was: mm(rec.weld) });
  if (K.problems.some((p) => p.hard)) return K.done();

  // ---- joined to columns: the end panel points stand clear of them ----
  const slopeAt = (f) => Math.max(...[0, L].map((x) => Math.abs((f(x ? L - 300 : 300)[2] - f(x)[2]) / 300)));
  if (rec.ends === 'auto' && sharp) K.say('end-heel', {}, true); if (rec.ends === 'auto' && rec.bear !== 'none') K.say('end-bear', {}, true); if (K.problems.some((p) => p.hard)) return K.done();
  const plan = rec.ends === 'auto' ? endPlan({ K, rec, P, W, mode, cols, slopes: { T: slopeAt(top), B: slopeAt(bot) } }) : null;
  if (plan) { if (plan.xe[0]) xs[0] = plan.post[0]; if (plan.xe[1]) xs[n] = r3(L - plan.post[1]); const room = Math.min(xs[1] - xs[0], xs[n] - xs[n - 1]); if (room < 300) K.say('end-room', { room: mm(Math.max(0, room)) }, true); }
  if (K.problems.some((p) => p.hard)) return K.done();

  // ---- the chords: pieces between splices and kinks ----
  const breaksOf = (ck) => { const split = ck === 'T' ? sT.at : sB.at, kinks = ck === 'B' ? [] : rec.shape === 'pitched' ? [L / 2] : rec.shape === 'bow' ? xs.slice(1, -1) : []; return [...split.map((x) => ({ x, split: true })), ...kinks.map((x) => ({ x }))].sort((a, b) => a.x - b.x); };
  const line = { T: top, B: bot }, chords = { T: [], B: [] };
  for (const ck of ['T', 'B']) {
    const br = breaksOf(ck), knots = [0, ...br.map((b) => b.x), L]; let unit = 0;
    knots.slice(0, -1).forEach((x0, i) => {
      const x1 = knots[i + 1], d = norm(sub(line[ck](x1 - 1e-6), line[ck](x0 + 1e-6))), nrm = ck === 'T' ? [-d[2], 0, d[0]] : [d[2], 0, -d[0]];
      if (i && br[i - 1].split) unit++;
      chords[ck].push({ ck, i, key: ck + (i + 1), x0, x1, d, n: nrm, unit, first: i === 0, last: i === knots.length - 2, startSplit: i > 0 && !!br[i - 1].split, endSplit: i < br.length && !!br[i].split });
    });
  }
  const cenC = { T: middleOfArea(P.T), B: middleOfArea(P.B) }, vWay = (ck) => (P[ck].kind === '2L' ? -1 : 1), upV = (ck, c) => (P[ck].kind === 'T' || P[ck].kind === '2L' ? mul(c.n, vWay(ck)) : ck === 'T' ? c.n : mul(c.n, -1));   // the section's v, along the outside or against it
  const outside = (ck) => { const p = P[ck], c = cenC[ck][1]; return p.kind === 'T' ? p.depth / 2 - c : p.kind === '2L' ? p.depth / 2 + c : p.depth / 2; };   // from its line to its outer face
  const inner = (ck) => { const p = P[ck]; return p.depth - outside(ck); };   // to its inner face, a stem's edge, or the edge of the upright legs
  const flangeIn = (ck) => (P[ck].kind === 'T' ? -(outside(ck) - P[ck].tf - (P[ck].r || 0)) : inner(ck));   // how far in from its line an angle on the plate may start

  // ---- the webs: which points they join ----
  const webs = webLayout(rec.web, xs).filter((w) => !sharp || !((w.top === 0 && w.bot <= 1) || (w.bot === 0 && w.top <= 1) || (w.top === n && w.bot >= n - 1) || (w.bot === n && w.top >= n - 1))).map((w) => ({ ...w, s: w.k[0] === 'V' ? 'V' : 'D' }));
  if (!sharp && rec.web !== 'fan') webs.push({ k: 'E1', top: 0, bot: 0, s: 'E' }, { k: 'E2', top: n, bot: n, s: 'E' });
  if (!sharp && rec.web === 'fan') webs.push({ k: 'E1', top: 0, bot: 0, s: 'E' }, { k: 'E2', top: n, bot: n, s: 'E' });
  const pieceAt = (ck, x, after = false) => chords[ck].find((c) => (after ? x >= c.x0 - 1e-6 && x < c.x1 - 1e-6 : x > c.x0 + 1e-6 && x <= c.x1 + 1e-6)) || (x < L / 2 ? chords[ck][0] : chords[ck][chords[ck].length - 1]);
  const outAt = (ck, x) => { const a = pieceAt(ck, x), b = pieceAt(ck, x, true); return norm(add(a.n, b.n)); };
  const nodes = {}; for (const ck of ['T', 'B']) nodes[ck] = xs.map((x) => ({ x, p: line[ck](x), n: outAt(ck, x), e: mode === 'gusset' ? 0 : rec.eccAuto && mode === 'cut' ? 0 : rec.ecc, webs: [] }));
  for (const w of webs) { nodes.T[w.top].webs.push(w); nodes.B[w.bot].webs.push(w); }
  const setOut = () => { for (const w of webs) { const T = nodes.T[w.top], B = nodes.B[w.bot]; w.a = add(B.p, mul(B.n, B.e)); w.b = add(T.p, mul(T.n, T.e)); w.d = norm(sub(w.b, w.a)); let v = [-w.d[2], 0, w.d[0]]; if (v[2] < -1e-9 || (Math.abs(v[2]) < 1e-9 && v[0] < 0)) v = mul(v, -1); w.v = v; } };
  setOut();

  // ---- welded to the face: is there a gap between the webs? the work point goes out until there is ----
  let worst = null, moved = 0, limit = 0;
  if (mode === 'cut') {
    const feet = (N, ck, e) => N.webs.map((w) => { const d = ck === 'B' ? w.d : mul(w.d, -1), m = mul(N.n, -1), dm = dot(d, m), t = [m[2], 0, -m[0]], dt = dot(d, t), reach = P[ck].depth / 2 + e; return { w, c: reach * dt / dm, h: W[w.s].p.depth / 2 / dm, slope: dt / dm }; }).sort((a, b) => a.c - b.c);
    for (let turn = 0; turn < 4; turn++) {
      worst = null; moved = 0;
      for (const ck of ['T', 'B']) for (const N of nodes[ck]) {
        const f = feet(N, ck, N.e); let need = N.e;
        for (let i = 1; i < f.length; i++) { const a = f[i - 1], b = f[i], g = b.c - b.h - a.c - a.h, open = b.slope - a.slope; if (g < rec.gap - 0.5) { if (rec.eccAuto && open > 0.05) need = Math.max(need, (rec.gap + a.h + b.h) / open - P[ck].depth / 2); else if (!worst || g < worst.gap) worst = { gap: g, webs: a.w.k + ' / ' + b.w.k, need: open > 0.05 ? (rec.gap + a.h + b.h) / open - P[ck].depth / 2 : null }; } }
        if (rec.eccAuto) N.e = Math.ceil(need - 0.01);
        moved = Math.max(moved, N.e); if (N.e > 0.25 * P[ck].depth) limit = Math.max(limit, N.e);
      }
      setOut();
      if (!rec.eccAuto) break;
    }
    if (worst) K.say(worst.need === null ? 'gap-none' : 'gap', { gap: mm(worst.gap), want: mm(rec.gap), webs: worst.webs, e: worst.need === null ? '' : mm(Math.ceil(worst.need)) });
    if (moved > 0.5) K.say(limit ? 'ecc-far' : 'ecc', { e: mm(moved), max: mm(0.25 * P.B.depth) });
    for (const ck of ['T', 'B']) for (const s of ['V', 'D', 'E']) if (webs.some((w) => w.s === s) && W[s].p.width > (P[ck].kind === 'CHS' ? P[ck].width : P[ck].width) + 0.1) K.say('wide', { web: W[s].p.name, chord: P[ck].name }, true);
  }
  for (const w of webs) { const a = Math.min(...[w.top, w.bot].map((i, j) => { const N = nodes[j ? 'B' : 'T'][i]; return Math.asin(Math.min(1, Math.abs(dot(w.d, N.n)))) * 180 / Math.PI; })); w.angle = a; }
  const flat = webs.reduce((m, w) => (w.angle < (m?.angle ?? 30) ? w : m), null); if (flat) K.say('flat-web', { web: flat.k, a: mm(flat.angle) }, flat.angle < 12);
  if (sharp && Math.atan2(chords.T[0].d[2], chords.T[0].d[0]) * 180 / Math.PI < 15.5 && mode === 'cut') K.say('heel-flat', {}, true);
  if (K.problems.some((p) => p.hard)) return K.done();

  // ---- each truss of the row ----
  const lateral = places(rows), stats = { panels: n, webs: webs.length, height: r3(Math.max(...xs.map(H))), ordinates: rec.camber > 0 ? xs.map((x) => [x, r3(Math.round(4 * rec.camber * x * (L - x) / (L * L) * 10) / 10)]) : [], work: { nodes: Object.fromEntries(['T', 'B'].map((ck) => [ck, nodes[ck].map((N) => N.p)])), webs: webs.map((w) => [w.a, w.b]) } };
  const splitName = (i) => (lateral.length > 1 ? 't' + (i + 1) + '.' : '');
  lateral.forEach((y, ti) => one(splitName(ti), y, ti));
  return K.done(stats);

  function one(pre, y0, ti) {
    const Y = (p, y = 0) => [p[0], y0 + y, p[2]], shop = mode !== 'gusset', mainOf = (unit) => pre + chords.B.find((c) => c.unit === unit).key, chordMain = (c) => pre + chords[c.ck].find((q) => q.unit === c.unit).key;   // with bolted webs each length of chord is a piece of its own, bends and all
    // chords
    for (const ck of ['B', 'T']) for (const c of chords[ck]) {
      const p = P[ck], v = upV(ck, c), off = mul(v, -cenC[ck][1]), ext = Math.min(rec.ext, 3000), clear = sharp && ck === 'T' && mode === 'lap';
      let a = add(line[ck](c.x0 + (c.first ? 0 : 0)), off), b = add(line[ck](c.x1), off);
      if (c.first && !(sharp && ck === 'T')) a = sub(a, mul(c.d, ext)); if (c.last && !(sharp && ck === 'T')) b = add(b, mul(c.d, ext));
      const ends = [c.first && chordEnd(plan, ck, 0, line, L), c.last && chordEnd(plan, ck, 1, line, L)]; if (ends[0]) a = add(ends[0], off); if (ends[1]) b = add(ends[1], off);
      if (clear) {   // two angles that come down on the bottom chord's: stopped clear of its upright legs
        const back = (s) => { const d = mul(c.d, s), h = inner('B') + 15; return Math.max(...[outside(ck), -inner(ck)].map((q) => (h - dot(mul(c.n, q), [0, 0, 1])) / dot(d, [0, 0, 1]))); };
        if (c.first) a = add(a, mul(c.d, back(1))); if (c.last) b = sub(b, mul(c.d, back(-1)));
      }
      const frac = (c.x1 - c.x0) / L, cam = rec.camber > 0 ? Math.round(rec.camber * frac * frac * 10) / 10 : 0;
      K.bar(pre + c.key, { profile: ck === 'T' ? rec.top : rec.bottom, material: rec.material, a: Y(a), b: Y(b), v, name: 'gen.name.' + (ck === 'T' ? 'top' : 'bottom'), ...(cam >= 1 ? { camber: cam } : {}), ...(shop && !(ck === 'B' && mainOf(c.unit) === pre + c.key) ? { attach: mainOf(c.unit) } : !shop && chordMain(c) !== pre + c.key ? { attach: chordMain(c) } : {}) });
      ends.forEach((q, e) => { if (q && Math.abs(c.d[2]) > 1e-4) K.cut(pre + c.key, e ? 'end' : 'start', Y(q), [1, 0, 0]); });
      if (sharp && ck === 'T' && mode === 'cut') for (const e of ['start', 'end']) if (e === 'start' ? c.first : c.last) { ontoChord(pre + c.key, e, 'B', bot(e === 'start' ? 0 : L), [0, 0, 1], y0); K.weld(pre + c.key + '.' + e, pre + c.key, pre + (e === 'start' ? chords.B[0] : chords.B[chords.B.length - 1]).key, { size: rec.weld, whole: true }); }
      const prev = c.first ? null : chords[ck][c.i - 1];
      if (prev && !c.startSplit) {   // a kink: both cut on the plane between them
        const at = Y(add(line[ck](c.x0), off)), m = norm(add(prev.d, c.d));
        if (Math.abs(dot(prev.d, c.d)) < 0.99999) { if (p.kind === '2L') { K.cut(pre + prev.key, 'end', sub(at, mul(m, 5)), m); K.cut(pre + c.key, 'start', add(at, mul(m, 5)), m); } else { K.cut(pre + prev.key, 'end', at, m); K.cut(pre + c.key, 'start', at, m); } }
        if (p.kind !== '2L') K.weld(pre + c.key + '.kink', pre + c.key, pre + prev.key, { type: 'cjp', whole: true });
      }
      if (prev && c.startSplit) {
        if (p.kind === 'I') K.conn(pre + c.key + '.splice', { type: 'splice', a: '#' + pre + prev.key, aEnd: 'end', b: '#' + pre + c.key, params: spliceRows(p) });
        else if (p.kind === '2L') splicePlate(pre, ck, prev, c, y0);
        else K.weld(pre + c.key + '.splice', pre + c.key, pre + prev.key, { type: 'cjp', whole: true, field: true });
      }
    }
    if (chords.B.some((c) => c.startSplit) && !['I', '2L'].includes(P.B.kind)) K.say('splice-butt', {});
    // webs
    const unitOf = (ck, i) => pieceAt(ck, xs[i]).unit;
    for (const w of webs) {
      const q = W[w.s], p = q.p, key = pre + w.k, home = unitOf('B', w.bot), away = unitOf('T', w.top) !== home;
      let a = w.a, b = w.b, y = 0, dir = { v: w.v };
      if (p.kind === 'L') { a = sub(a, mul(w.v, q.cen[1])); b = sub(b, mul(w.v, q.cen[1])); y = tp / 2 + p.width / 2; if (dot(cross3([0, 1, 0], w.v), sub(b, a)) < 0) [a, b] = [b, a]; }
      else if (p.kind === '2L') { a = sub(a, mul(w.v, q.cen[1])); b = sub(b, mul(w.v, q.cen[1])); }
      else if (p.kind === 'C') { y = tp / 2 + p.width / 2; if (dot(cross3([0, 1, 0], w.v), sub(b, a)) < 0) [a, b] = [b, a]; }
      else if (p.kind === 'T') { y = tp / 2 + p.depth / 2; dir = { v: [0, -1, 0] }; }
      const flipped = dot(sub(b, a), w.d) < 0, endAt = (ck) => ((ck === 'B') !== flipped ? 'start' : 'end');
      if (mode === 'lap') {   // from its own start to where it clears the chord and its neighbors
        const sB = startOf(w, 'B'), sT = startOf(w, 'T'), a1 = add(flipped ? b : a, mul(w.d, sB)), b1 = sub(flipped ? a : b, mul(w.d, sT));
        if (dot(sub(b1, a1), w.d) < 2 * rec.lap) { K.say('web-short', { web: w.k }, true); continue; }
        [a, b] = flipped ? [b1, a1] : [a1, b1];
      }
      if (mode === 'gusset' && bent(w.top)) { const s = mul(w.d, startOf(w, 'T')); if (flipped) a = sub(a, s); else b = sub(b, s); }
      K.bar(key, { type: 'brace', profile: q.name, material: rec.material, a: Y(a, y), b: Y(b, y), ...dir, name: 'gen.name.' + { V: 'vertical', D: 'diagonal', E: 'post' }[w.s], ...(shop ? { attach: mainOf(home) } : {}) });
      if (mode === 'cut') for (const ck of ['B', 'T']) {
        // where the chord has a kink: on the piece the web lands on, or square under both when it lands on the kink itself
        const i = ck === 'B' ? w.bot : w.top, N = nodes[ck][i], m = mul(N.n, -1), t = [m[2], 0, -m[0]], d = ck === 'B' ? w.d : mul(w.d, -1), dm = dot(d, m), foot = (P[ck].depth / 2 + N.e) * dot(d, t) / dm, half = p.depth / 2 / dm, A = pieceAt(ck, xs[i]), B = pieceAt(ck, xs[i], true), kink = A !== B && Math.abs(dot(A.n, B.n)) < 0.99999, on = foot * t[0] > 0 ? B : A, over = kink && P[ck].kind !== 'CHS' && Math.abs(foot) < half;
        const gap = over ? (half + Math.abs(foot)) * Math.tan(Math.acos(Math.min(1, dot(A.n, N.n)))) : 0;
        if (!ontoChord(key, endAt(ck), ck, over ? add(N.p, mul(m, gap + P[ck].depth / 2 / dot(A.n, N.n) - P[ck].depth / 2)) : N.p, over ? m : mul(on.n, -1), y0)) K.say('web-cut', { web: w.k }, true);
        if (gap > 0.5) K.say('kink-gap', { web: w.k, gap: mm(gap) });
        K.weld(key + '.' + ck, key, pre + on.key, { size: rec.weld, whole: true, ...(gap > 0.5 ? { tol: Math.min(5, gap + 1) } : {}), ...(ck === 'T' && away ? { field: true } : {}) });
      }
    }
    if (mode === 'lap') for (const ck of ['B', 'T']) nodes[ck].forEach((N, i) => platesAt(pre, ck, N, i, y0, unitOf(ck, i), mainOf(unitOf(ck, i))));
    if (mode === 'gusset') for (const ck of ['B', 'T']) nodes[ck].forEach((N, i) => {
      if (!N.webs.length) return;
      if (ck === 'T' && bent(i)) { bendPlate(pre, N, i, y0, chordMain(pieceAt('T', N.x))); return; }
      const list = N.webs.map((w) => { const m = K.by.get(pre + w.k), at = K.W(Y(N.p)); return { id: '#' + pre + w.k, end: len(sub(m.start, at)) < len(sub(m.end, at)) ? 'start' : 'end' }; });
      if (list.length > 6) { K.say('six', {}, true); return; }
      K.conn(pre + ck + 'G' + i, { type: 'bracing', layout: 'mid', beam: '#' + pre + pieceAt(ck, xs[i]).key, braces: list, params: { tp: rec.t, brJoin: rec.bolted ? 0 : 1, bolts: rec.bolts, boltD: rec.boltD, hole: rec.boltD + 2, bracePitch: 3 * rec.boltD, braceEdge: Math.max(25, Math.ceil(1.75 * rec.boltD)), brLap: rec.lap, brWeld: Math.min(...N.webs.map((w) => webWeld(W[w.s].p))), brWb: rec.weld } });
    });
    if (rec.bear !== 'none') for (const right of [0, 1]) seat(pre, right, y0);
    if (plan) joinEnds({ K, rec, P, cols, plan, line, chords, L }, ti, pre, y0, (c) => (shop ? mainOf(c.unit) : chordMain(c)));
  }

  /** The end of a bar cut to the inner face of a chord, or on its round wall. m: into the truss from the chord. */
  function ontoChord(key, end, ck, p, m, y0) {
    const c = P[ck];
    if (c.kind !== 'CHS') return K.cut(key, end, add([p[0], y0, p[2]], mul(m, c.depth / 2)), m);
    const b = K.by.get(key), f = frame(b.start, b.end, b.rotation), piece = pieceAt(ck, p[0]);
    const s = saddleFit({ E: end === 'start' ? b.start : b.end, x: f.x, u: f.u, v: f.v, s: end === 'start' ? 1 : -1 }, { o: K.W([p[0], y0, p[2]]), x: K.D(piece.d), d: c.width });
    if (!s) return false;
    b.cuts = [...b.cuts.filter((q) => q.end !== end), s];
    return true;
  }
  /** What a web takes across its line, in the truss's plane. */
  function sides(w) { const q = W[w.s]; return [mul(w.v, q.p.depth / 2 - q.cen[1]), mul(w.v, -q.p.depth / 2 - q.cen[1])]; }
  /** How far from the work point at chord ck a lapped web starts: clear of the chord, and of the line halfway to each neighbor. */
  function startOf(w, ck) {
    const N = nodes[ck][ck === 'B' ? w.bot : w.top], way = (q) => (ck === 'B' ? q.d : mul(q.d, -1)), d = way(w), m = mul(N.n, -1), qs = sides(w), clear = (nr, h) => Math.max(...qs.map((q) => (h - dot(q, nr)) / Math.max(0.05, dot(d, nr))));
    let s = Math.max(...[pieceAt(ck, N.x), pieceAt(ck, N.x, true)].map((c) => { const nr = mul(c.n, -1); return clear(nr, flangeIn(ck) + 10 + N.e * dot(N.n, c.n)); }), clear(m, flangeIn(ck) + 10 + N.e));
    for (const o of N.webs) if (o !== w) { const nr = norm(sub(d, way(o))); s = Math.max(s, clear(nr, 5)); }
    return Math.ceil(s / 5) * 5;
  }
  /** A tee's stem or a plate for the webs at a point, and their welds. */
  function platesAt(pre, ck, N, i, y0, unit, main) {
    const m = mul(N.n, -1), t = [m[2], 0, -m[0]], tee = P[ck].kind === 'T', edge = inner(ck) + N.e, WP = add(N.p, mul(N.n, N.e)), flat = (v) => [dot(v, t), dot(v, m)], pts = [], here = pieceAt(ck, N.x), next = pieceAt(ck, N.x, true), heel = sharp && (i === 0 || i === n);
    const laps = N.webs.map((w) => { const d = ck === 'B' ? w.d : mul(w.d, -1), s = startOf(w, ck); return { w, d, s, reach: (edge - Math.min(...sides(w).map((q) => dot(q, m)))) / Math.max(0.05, dot(d, m)) - s, all: (edge - Math.max(...sides(w).map((q) => dot(q, m)))) / Math.max(0.05, dot(d, m)) - s }; });
    if (!laps.length && here === next && !heel) return;
    const onStem = tee && laps.every((l) => l.all >= rec.lap - 0.5);
    let plate = null;
    if (tee && rec.joint === 'weld' && !onStem) { const l = laps.reduce((a, b) => (b.all < a.all ? b : a)); K.say('stem-short', { web: l.w.k, lap: mm(Math.max(0, l.all)), want: mm(rec.lap), chord: P[ck].name }, l.all < 20); }
    if (!onStem && (!tee || rec.joint === 'gusset')) {
      for (const l of laps) for (const s of [l.s, l.s + rec.lap]) for (const q of sides(l.w)) pts.push(flat(add(mul(l.d, s), mul(q, 1 + 15 / len(q)))));
      if (heel && ck === 'B') { const c = i === 0 ? chords.T[0] : chords.T[chords.T.length - 1], b = K.by.get(pre + c.key), f = i === 0 ? c.d : mul(c.d, -1), s0 = Math.max(...[outside('T'), -inner('T')].map((q) => (inner('B') + 15 - dot(mul(c.n, q), [0, 0, 1])) / f[2])); if (b) for (const s of [s0, s0 + Math.max(rec.lap, 1.5 * P.T.depth)]) for (const q of [outside('T') - 10, -inner('T') - 15]) pts.push(flat(add(mul(f, s), mul(c.n, q)))); pts.push([-Math.max(rec.lap, 100), edge]); }
      if (heel && ck === 'T') return;
      if (here !== next && !here.endSplit) pts.push([-rec.lap, edge - 5], [rec.lap, edge - 5]);   // the two pieces of a kinked chord are held by it
      if (!pts.length) return;
      const base = tee ? edge : -(outside(ck) - N.e) + 10, x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0]));
      let loop = convex([...pts, [x0, base], [x1, base], ...(tee ? [] : [[x0, edge], [x1, edge]])]);
      loop = clipBelow(loop, base); const round = roundOut(loop, 5, { from: [0, base], fixed: [{ p: [0, base], n: [0, 1] }], snap: 4 }); if (round?.length > 2) loop = clipBelow(round, base);
      const at = (q) => add([WP[0], y0, WP[2]], add(mul(t, q[0]), mul(m, q[1])));
      plate = K.plate(pre + ck + 'P' + i, { loop: loop.map(at), n: [0, 1, 0], t: Math.round(tp * 100) / 100, material: 'A36', name: 'gen.name.gusset', attach: main });
      if (plate) for (const c of new Set([here, next])) K.weld(plate.key + '.' + c.key, tee ? plate.key : pre + c.key, tee ? pre + c.key : plate.key, tee ? { type: 'cjp', most: 1 } : { size: Math.min(rec.weld, 30), most: 2 });
      if (plate && heel) K.weld(plate.key + '.heel', pre + (i === 0 ? chords.T[0] : chords.T[chords.T.length - 1]).key, plate.key, { size: rec.weld, most: 2 });
    }
    for (const l of laps) {
      const away = ck === 'T' && unit !== pieceAt('B', xs[l.w.bot]).unit, o = { size: webWeld(W[l.w.s].p), most: 2, ...(away ? { field: true } : {}) };
      if (plate) K.weld(pre + l.w.k + '.' + ck, pre + l.w.k, plate.key, tee && l.all >= rec.lap * 0.6 ? { ...o, maybe: true } : o);   // one that laps the stem almost as far as asked is held by that
      if (tee && (!plate || l.reach > 30)) K.weld(pre + l.w.k + '.' + ck + 's', pre + l.w.k, pre + pieceAt(ck, N.x, l.d[0] > 0).key, { ...o, maybe: !!plate });
    }
  }
  /** Does the top chord bend at panel point i? */
  function bent(i) { const a = pieceAt('T', xs[i]), b = pieceAt('T', xs[i], true); return a !== b && Math.abs(dot(a.n, b.n)) < 0.99999; }
  /** Where the top chord bends, a plate whose edge follows both of its lengths, and the webs on it. */
  function bendPlate(pre, N, i, y0, main) {
    const m = mul(N.n, -1), t = [m[2], 0, -m[0]], flat = (v) => [dot(v, t), dot(v, m)], pair = [pieceAt('T', N.x), pieceAt('T', N.x, true)], h = inner('T'), corner = [0, h / dot(mul(pair[0].n, -1), m)], edge = Math.max(25, Math.ceil(1.75 * rec.boltD)), pts = [];
    if (N.webs.length > 6) { K.say('six', {}, true); return; }
    const laps = N.webs.map((w) => { const p = W[w.s].p, bolt = rec.bolted && ['L', 'C'].includes(p.kind); if (['RHS', 'CHS'].includes(p.kind)) K.say('bend-tube', { web: p.name }, true); else if (rec.bolted && !bolt) K.say('bend-weld', { web: p.name }); return { w, p, bolt, d: mul(w.d, -1), s: startOf(w, 'T'), lap: bolt ? 2 * edge + (rec.bolts - 1) * 3 * rec.boltD : rec.lap }; });
    for (const l of laps) for (const s of [l.s, l.s + l.lap]) for (const q of sides(l.w)) pts.push(flat(add(mul(l.d, s), mul(q, 1 + 15 / len(q)))));
    const sidesOf = [[pair[0], -1], [pair[1], 1]].map(([c, s]) => { const d = flat(mul(c.d, s)), far = Math.max(40, ...pts.map((p) => (p[0] - corner[0]) * d[0] + (p[1] - corner[1]) * d[1])); return { p: [corner[0] + d[0] * far, corner[1] + d[1] * far], n: flat(mul(c.n, -1)) }; });
    let loop = convex([...pts, corner, ...sidesOf.map((q) => q.p)]); const round = roundOut(loop, 5, { from: corner, fixed: sidesOf.map((q) => ({ p: corner, n: q.n })) }); if (round?.length > 2) loop = round;
    const plate = K.plate(pre + 'TP' + i, { loop: loop.map((q) => add([N.p[0], y0, N.p[2]], add(mul(t, q[0]), mul(m, q[1])))), n: [0, 1, 0], t: rec.t, material: 'A36', name: 'gen.name.gusset', attach: main }); if (!plate) return;
    for (const c of pair) K.weld(plate.key + '.' + c.key, pre + c.key, plate.key, { size: rec.weld, most: 2 });
    for (const l of laps) {
      const key = pre + l.w.k; if (!l.bolt) { K.weld(key + '.T', key, plate.key, { size: webWeld(l.p), most: 2, field: true }); continue; }
      for (let j = 0; j < rec.bolts; j++) { const q = add(N.p, mul(l.d, l.s + edge + j * 3 * rec.boltD)); K.through(key + '.b' + (j + 1), { at: [q[0], y0 - rec.t / 2, q[2]], axis: [0, 1, 0], grip: rec.t + (l.p.kind === 'C' ? l.p.tw : l.p.t), d: rec.boltD, hole: rec.boltD + 2, on: [plate.key, key] }); }
    }
  }
  function splicePlate(pre, ck, a, b, y0) {   // two angles: a plate between them past the joint both ways, welded on site
    const x = b.x0, p = line[ck](x), h = P[ck].depth - 20, c = add(p, mul(b.n, outside(ck) - 10 - h / 2)), l = 2 * Math.max(rec.lap, 1.5 * P[ck].depth);
    const q = K.rect(pre + b.key + '.sp', { c: [c[0], y0, c[2]], x: b.d, y: b.n, l, w: h, t: P[ck].gap, material: 'A36', name: 'gen.name.splice', attach: pre + chords.B.find((k) => k.unit === a.unit).key });
    if (q) for (const k of [a, b]) K.weld(q.key + '.' + k.key, pre + k.key, q.key, { size: rec.weld, most: 2, field: k === b });
  }
  function seat(pre, right, y0) {
    const ck = rec.bear === 'top' ? 'T' : 'B', c = right ? chords[ck][chords[ck].length - 1] : chords[ck][0], under = ck === 'B' ? mul(c.n, 1) : mul(c.n, -1), far = ck === 'B' ? outside(ck) : inner(ck), s = right ? 1 : -1;
    if (P[ck].kind === 'CHS' || (ck === 'T' && ['T', '2L'].includes(P[ck].kind))) { K.say('seat-kind', { chord: P[ck].name }, true); return; }
    if (ck === 'T' && rec.ext < rec.seatL + W.E.p.depth / 2 + 10) { K.say('seat-room', { min: mm(Math.ceil(rec.seatL + W.E.p.depth / 2 + 10)) }, true); return; }
    if (Math.abs(c.d[2]) > 0.02) { K.say('seat-slope', {}, true); return; }
    const x = ck === 'T' ? (right ? L : 0) + s * (rec.ext - rec.seatL / 2) : right ? L : 0, p = add(line[ck](x), mul(under, far + rec.seatT / 2)), at = (y, x = 0) => [p[0] + x, y0 + y, p[2]], hole = rec.seatD + 2, slot = right && rec.seatSlot > 0 ? { run: rec.seatSlot, a: 0 } : null;
    const least = Math.ceil((P[ck].width + 2 * (rec.weld + 1.1 * rec.seatD + 2)) / 5) * 5, xs2 = rec.seatX > 0 ? [-rec.seatX / 2, rec.seatX / 2] : [0], spots = xs2.flatMap((i) => [1, -1].map((j) => [i, j * rec.seatG / 2]));   // clear of the chord above, with room for the washer
    if (rec.seatG < least - 0.05) K.say('seat-chord', { chord: P[ck].name, g: mm(least), w: mm(Math.ceil((least + 3 * hole) / 5) * 5) }, true);
    else if (rec.seatG / 2 + 0.75 * hole > rec.seatW / 2 || rec.seatX / 2 + 0.75 * hole > rec.seatL / 2 || (rec.seatX > 0 && rec.seatX < 2.5 * rec.seatD)) K.say('seat-edge', {}, true);
    const q = K.rect(pre + 'S' + (right + 1), { c: at(0), x: [1, 0, 0], y: [0, 1, 0], l: rec.seatL, w: rec.seatW, t: rec.seatT, material: 'A36', name: 'gen.name.seat', holes: spots.map(([i, j]) => ({ at: at(j, i), d: hole, slot })), ...(mode !== 'gusset' || ck === 'B' ? { attach: pre + chords[mode === 'gusset' ? ck : 'B'].find((k) => k.unit === c.unit).key } : { attach: pre + chords[ck].find((k) => k.unit === c.unit).key }) });
    if (!q) return;
    K.weld(q.key, pre + c.key, q.key, { size: rec.weld, most: 2 });
    K.under(q.key, { c: at(0).map((v, i) => (i === 2 ? v - rec.seatT / 2 : v)), at: spots.map(([i, j]) => at(j, i).map((v, k) => (k === 2 ? v - rec.seatT / 2 : v))), d: rec.seatD, hole, t: rec.seatT, side: right ? 'right' : 'left' });
  }
}
/** The rows of a splice's web plate that fit between the flanges of a shallow chord (connections.js: 75 apart, 40 to the edge). */
const spliceRows = (p) => ({ webRows: Math.max(1, Math.min(3, Math.floor((p.d - 2 * p.tf - 2 * (p.r || 0) - 20 - 80) / 75) + 1)) });
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** An outline without what is under y = h. */
function clipBelow(loop, h) {
  const out = [];
  loop.forEach((a, i) => { const b = loop[(i + 1) % loop.length], ia = a[1] >= h - 1e-9, ib = b[1] >= h - 1e-9; if (ia) out.push(a); if (ia !== ib) { const k = (h - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * k, h]); } });
  return tidy(out);
}
export { turn360 };
