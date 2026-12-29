#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-nc-more.mjs — the NC files of the pieces that had none (nc-file.js): slots in tubes, round tubes unrolled with their holes, saddles and
 * slanted ends, weld access holes, ends at an angle on every section, cold-formed Cs and Zs, and the machine's choices.
 *
 *   1. Random members of every kind, cut and drilled at both ends, turned and mirrored in the model: each file is made into steel again by a reader of the
 *      test's own (lib/nc-solid.mjs, from the standard's text) and asked at random points whether there is steel, against the model.
 *   2. The same steel turned round gives the same part, and every refusal says why.
 *   3. With the plain choices a part that had a file keeps it byte for byte (all golden models).
 *   4. Bevels, bends, marks for where pieces go, names, files per piece; what is read back (nc-view.js), also of hostile text.
 * Invented examples only.   node bin/test-detailcraft-nc-more.mjs [--n 400] [--seed 1]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { solid, turn } from '../lib/nc-solid.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : Number(process.argv[i + 1]); };
const i18n = await load('i18n.js'), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8')); i18n.init({ strings: words('en') });
const L = Object.assign({}, ...await Promise.all(['geom.js', 'part-cuts.js', 'access-hole.js', 'model.js', 'build.js', 'marks.js', 'profiles.js', 'cope.js', 'transform.js', 'curve.js', 'nc1.js', 'nc-file.js', 'nc-shape.js', 'nc-tube.js', 'nc-machine.js', 'nc-set.js', 'nc-view.js', 'nc-places.js', 'cutfile.js', 'sample.js', 'ifc.js', 'shop.js', 'drawings.js', 'rebar.js', 'connections.js'].map(load)));
let pass = 0, fail = 0;
const ok = (c, what, extra = '') => { if (c) pass++; else { fail++; if (fail < 40) console.log('  FAIL ' + what + (extra !== '' ? ': ' + String(extra).slice(0, arg("--long", 700)) : '')); } return !!c; };
const flat = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((q) => [q, x[q]])) : x)), eq = (a, b, what) => ok(flat(a) === flat(b), what, flat(a) + ' is not ' + flat(b));
let seed = arg('--seed', 7); const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }, R = (a, b) => a + (b - a) * rnd(), pick = (l) => l[Math.floor(rnd() * l.length)], int = (a, b) => Math.floor(R(a, b + 1));
const info = { order: 'TEST', mark: 'p1', count: 2, phase: '1' }, FULL = { ...L.NC_DEFAULTS, bends: true, bevels: true };
const model = (make) => { const m = new L.Model(L.starterState('x')), out = m.change('make', make); return { m, out, b: L.build(m.state) }; };

// ---------------------------------------------------------------------------
// 1. random members
const inLoops = (loops, u, v) => { let k = false; for (const l of loops) for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > v) !== (l[j][1] > v) && u < l[i][0] + (v - l[i][1]) * (l[j][0] - l[i][0]) / (l[j][1] - l[i][1])) k = !k; return k; };
/** Is this place in one of the part's copes? */
function coped(p, x, v) {
  const d = p.profile.depth / 2;
  for (const c of p.cuts) if (c.kind === 'cope') {
    const s = c.end === 'start' ? x : p.length - x, deep = c.side === 'top' ? d - v : v + d; if (s >= c.length) continue;
    const e = L.copeDepthAt(c, s); if (deep < e) { const r = c.r || 0; if (!(r && s > c.length - r && deep > e - r && Math.hypot(c.length - r - s, e - r - deep) > r)) return true; }
  }
  return false;
}
/** Is there steel of the model's part here? From the model's own numbers: section, ends, copes, slots, holes. */
function there(p, x, u, v) {
  const q = p.profile, d = q.depth / 2;
  if (!inLoops(q.loops, u, v) || x < L.endX(p, 'start', u, v) || x > L.endX(p, 'end', u, v)) return false;
  if (coped(p, x, v)) return false;
  if (L.inSlot(p, x, u, v)) return false;
  return !p.holes.some((h) => {
    const along = h.slot ? h.slot.run / 2 : 0, a = h.slot ? h.slot.a * Math.PI / 180 : 0, y = h.face === 'web' ? v : u, dx = x - h.x, dy = y - h.y, t = Math.max(-along, Math.min(along, dx * Math.cos(a) + dy * Math.sin(a)));
    if (h.face === 'top' && v < (q.kind === 'CHS' ? 0 : d - q.tf - 0.01 || 0)) return false; if (h.face === 'bottom' && v > (q.kind === 'CHS' ? 0 : -d + (q.tf || q.t) + 0.01)) return false; if (h.wall && u * h.wall < 0) return false;
    if (h.face === 'web' && !['RHS', 'CHS'].includes(q.kind) && Math.abs(v) > d - (q.kind === 'L' ? 0 : q.tf)) return false;
    return Math.hypot(dx - t * Math.cos(a), dy - t * Math.sin(a)) < h.d / 2;
  });
}
/** Where a point of the section is in the standard's Y, Z (its figure on p. 7). */
const YZ = { I: (q, u, v) => [v + q.d / 2, q.bf / 2 - u], RHS: (q, u, v) => [v + q.h / 2, q.b / 2 - u], CHS: (q, u, v) => [v + q.D / 2, q.D / 2 - u], C: (q, u, v) => [q.d / 2 - v, u + q.bf / 2], LC: (q, u, v) => [q.depth / 2 - v, u + q.width / 2], Z: (q, u, v) => [q.depth / 2 - v, u + q.width / 2], L: (q, u, v) => [u + q.b / 2, v + (q.h ?? q.b) / 2], T: (q, u, v) => [q.bf / 2 - u, q.d / 2 - v], PL: (q, u, v) => [u + q.b / 2, v + q.t / 2] };
/** A point just under the outside of a wall (where the outlines are), away from a tube's round corners. */
function spot(q) {
  const e = 0.2, s = pick([-1, 1]);
  if (q.kind === 'I') return pick([0, 1]) ? [0, R(-1, 1) * (q.d / 2 - q.tf)] : [R(-0.998, 0.998) * q.bf / 2, s * (q.d / 2 - e)];
  if (q.kind === 'RHS') { const f = (w) => R(-1, 1) * (w / 2 - (q.ro || q.t)); return pick([0, 1]) ? [s * (q.b / 2 - e), f(q.h)] : [f(q.b), s * (q.h / 2 - e)]; }
  if (q.kind === 'CHS') { const a = R(0, 2 * Math.PI); return [(q.D / 2 - e) * Math.cos(a), (q.D / 2 - e) * Math.sin(a)]; }
  if (q.kind === 'C') return pick([0, 1]) ? [-q.bf / 2 + e, R(-1, 1) * (q.d / 2 - q.tf)] : [R(-0.998, 0.998) * q.bf / 2, s * (q.d / 2 - e)];
  if (q.kind === 'L') { const h = q.h ?? q.b; return pick([0, 1]) ? [R(-0.998, 0.998) * q.b / 2, -h / 2 + e] : [-q.b / 2 + e, R(q.t - h / 2, h / 2)]; }
  if (q.kind === 'T') return pick([0, 1]) ? [R(-0.998, 0.998) * q.bf / 2, q.d / 2 - e] : [0, R(-q.d / 2, q.d / 2 - q.tf)];
  if (q.kind === 'PL') return [R(-0.998, 0.998) * q.b / 2, R(-0.4, 0.4) * q.t];
  for (;;) { const u = R(-1, 1) * q.width / 2, v = R(-1, 1) * q.depth / 2; if (inLoops(q.loops, u, v)) return [u, v]; }
}
const JOG = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].map(([a, b]) => [a * 0.6, b * 0.6]);
/** The first x with steel: the file's zero. Along the outside of the section. */
const firstX = (p) => { if (!p.endCuts || (p.profile.kind === 'I' && L.ncRefusal(p) === null)) return 0; const q = p.profile, at = q.kind === 'CHS' ? Array.from({ length: 720 }, (_, i) => [q.D / 2 * Math.cos(i * Math.PI / 360), q.D / 2 * Math.sin(i * Math.PI / 360)]) : ['PL', 'RHS'].includes(q.kind) ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * q.width / 2, b * q.depth / 2]) : q.loops[0]; if (!p.cuts.some((c) => c.kind === 'cope')) return Math.min(...at.map((c) => L.endX(p, 'start', ...c)));
  let best = Infinity;   // a cope can take the corner that would reach farthest: the first steel left, looked for all round the section
  at.forEach((a, i) => { const b = at[(i + 1) % at.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.25); for (let k = 0; k < n; k++) { const c = [0, 1].map((j) => (a[j] + (b[j] - a[j]) * k / n) * 0.9999); for (let x = L.endX(p, 'start', ...c) + 0.01; x < best; x += 0.25) if (!coped(p, x, c[1])) { best = x; break; } } });
  return best; };
function compare(p, text, what, n = 160) {
  let s; try { s = solid(text); } catch (e) { ok(false, what + ': the file reads by the standard', e.message + '\n' + text.slice(0, 200)); return null; }
  const q = p.profile, x0 = firstX(p), bad = []; let seen = 0, steel = 0;
  for (let i = 0; i < n; i++) {
    const near = pick([0, 0, 1, 2, 3]), [u, v] = spot(q), things = [...p.holes.map((h) => h.x), ...L.slotsOf(p).map((c) => c.x ?? (c.end === 'start' ? c.length : p.length - c.length)), 0, p.length];
    const x = near === 1 ? R(0, 60) : near === 2 ? p.length - R(0, 60) : near === 3 ? pick(things) + R(-40, 40) : R(-10, p.length + 10), all = JOG.map(([dx, da]) => { const [uu, vv] = q.kind === 'CHS' ? (() => { const a = Math.atan2(v, u) + da / (q.D / 2), r = Math.hypot(u, v); return [r * Math.cos(a), r * Math.sin(a)]; })() : [u, v]; const w = there(p, x + dx, uu, vv); return w; });
    // beside an edge a rounding decides: only points whose surroundings are alike
    const beside = q.kind === 'CHS' || ['LC', 'Z'].includes(q.kind) ? [] : [[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]].filter(([a, b]) => inLoops(q.loops, u + a, v + b)).map(([a, b]) => there(p, x, u + a, v + b));
    if (new Set([...all, ...beside]).size > 1) continue;
    if (['LC', 'Z'].includes(q.kind) && [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].some(([a, b]) => there(p, x, u + a, v + b) !== all[0])) continue;
    seen++; if (all[0]) steel++;
    const got = s.steel(x - x0, ...YZ[q.kind](q, u, v)); if (got !== all[0]) bad.push([x, u, v].map((z) => z.toFixed(1)).join(',') + (all[0] ? ' has steel' : ' has none'));
  }
  ok(!bad.length && seen > n / 3 && steel > 10, what + ': the file is the model (' + seen + ' points)', bad.length + ' wrong: ' + bad.slice(0, 4).join(' | ') + '\n' + JSON.stringify({ cuts: p.cuts, holes: p.holes, ends: p.endCuts, len: p.length }).slice(0, 500));
  return s;
}
const NAMES = { I: ['W12x26', 'W8x31', 'IPE300'], C: ['C8x11.5', 'UPN200'], L: ['L4x4x3/8', 'L6x4x1/2'], T: ['WT6x20', 'WT8x25'], RHS: ['HSS6x4x1/4', 'HSS8x8x3/8'], CHS: ['HSS6.625x0.280', 'HSS4.000x0.250'], LC: ['1000S250-97', '800T200-54'], Z: ['8ZS2.25x105'], PL: ['PL12x200', 'PL20x160'] };
for (const k of Object.keys(NAMES)) { NAMES[k] = NAMES[k].filter((n) => L.getProfile(n)?.kind === k); if (!NAMES[k].length) { const c = [...L.CATALOG.values()].filter((p) => p.kind === k); NAMES[k] = [c[0].name, c[c.length >> 1].name]; } }
function cutUp(tx, id, q, len) {
  const k = q.kind, two = ['start', 'end'];
  const slots = [], coped = {};
  if (k === 'RHS' || k === 'CHS') for (const end of two) if (rnd() < 0.5) {
    const plane = pick(['u', 'v']), room = k === 'CHS' ? q.D * 0.32 : ((plane === 'u' ? q.h : q.b) / 2 - q.ro - 1), w = R(8, Math.min(26, room)), offset = R(-1, 1) * (room - w / 2) * pick([0, 1]);
    slots.push({ kind: 'endslot', end, plane, offset, width: w, length: R(90, 220), round: pick([0, 1]), ...(k === 'CHS' && rnd() < 0.5 ? { turn: R(5, 170) } : {}) });
  }
  if ((k === 'RHS' || k === 'CHS') && rnd() < 0.5) { const wall = pick(['u', 'v']), room = k === 'CHS' ? q.D * 0.3 : ((wall === 'u' ? q.h : q.b) / 2 - q.ro - 1), w = R(8, Math.min(26, room)); slots.push({ kind: 'wallslot', walls: wall + pick(['', '+', '-']), x: len / 2 + R(-100, 100), y: R(-1, 1) * (room - w / 2), length: R(40, 200), width: w }); }
  if (['I', 'C', 'T', 'RHS'].includes(k)) for (const end of two) if (rnd() < 0.35 && !slots.some((s) => s.end === end)) { const side = k === 'T' ? pick(['top', 'bottom']) : pick(['top', 'bottom']); coped[end] = side; tx.addCut(id, { kind: 'cope', end, side, length: R(50, 110), depth: R((q.tf || q.t) + 2, q.depth * 0.3), r: pick([0, 0, 8]) }); }
  if (k === 'I') for (const end of two) for (const flange of ['top', 'bottom']) if (rnd() < 0.5 && coped[end] !== flange) slots.push({ kind: 'access', end, flange, h: R(20, 32), length: R(130, 150), r: 10, slope: R(25, 45) });
  for (const s of slots) tx.addCut(id, s);
  for (const end of two) if (rnd() < 0.6) {
    const steep = slots.some((s) => s.end === end) || k === 'I' ? 6 : 35;
    if (k === 'CHS' && rnd() < 0.6 && !slots.some((s) => s.end === end)) tx.addCut(id, { kind: 'saddle', end, d: q.D * R(1.05, 2), angle: R(50, 130), turn: R(0, 179), offset: R(-5, 5), shift: q.D, gap: 2 });
    else tx.addCut(id, { kind: 'skew', end, web: R(-steep, steep), flange: R(-steep, steep) * (k === 'PL' ? 1 : 1), back: 0 });
  }
  const spots = [260, 330, 400, len - 260, len - 330, len - 400].filter(() => rnd() < 0.5);
  for (const x of spots) {
    const face = pick(L.holeFaces(q)), slot = rnd() < 0.3 ? { run: R(6, 24), a: pick([0, 90, 30, 150]) } : undefined;
    const half = { I: { web: q.d / 2 - q.tf - 30, top: q.bf / 2 - 20 }, C: { web: q.d / 2 - q.tf - 30, top: q.bf / 2 - 20 }, LC: { web: q.d / 2 - 40, top: 10 }, Z: { web: q.d / 2 - 40, top: 5 }, T: { web: q.d / 2 - 40, top: q.bf / 2 - 25 }, RHS: { web: q.h / 2 - 32, top: q.b / 2 - 32 }, CHS: { web: q.D * 0.2, top: q.D * 0.2 }, L: { web: 12, bottom: 12 }, PL: { plate: q.b / 2 - 35 } }[k], r = half[face] ?? half.top ?? 0;
    const y = k === 'Z' && face !== 'web' ? (face === 'top' ? -1 : 1) * (q.width / 4) : pick([0, R(-1, 1)]) * Math.max(0, r);
    tx.addHole(id, { face, x, y, d: pick([14, 18, 22]), ...(slot ? { slot } : {}), ...(k === 'RHS' && face === 'web' && rnd() < 0.3 ? { wall: pick([1, -1]) } : {}) });
  }
}
const N = arg('--n', 500), tally = {}, whys = new Map();
for (let n = 0; n < N; n++) {
  const kind = pick(Object.keys(NAMES)), profile = pick(NAMES[kind]), len = R(1100, 1700), a = R(0, 6.28), t = R(-1, 1), dir = [Math.cos(a) * Math.cos(t), Math.sin(a) * Math.cos(t), Math.sin(t)], start = [R(0, 5000), R(0, 5000), R(0, 5000)], q = L.getProfile(profile);
  const { m, out: id } = model((tx) => { const id = tx.addMember({ type: 'beam', profile, start, end: start.map((v, i) => v + dir[i] * len), rotation: pick([0, 0, 90, R(0, 360)]), position: pick(['top', 'middle']) }); cutUp(tx, id, q, len); return id; });
  const all = [['', m]];
  if (n % 3 === 0) { const back = new L.Model(structuredClone(m.state)); back.change('x', (tx) => L.transformRefs(tx, back.state, [{ kind: 'member', id }], pick([L.mirrorXf([0, 0, 0], [0, 1000, 0]), L.mirrorXf([0, 0, 0], [1000, 300, 0]), L.rotateXf([10, 20, 0], 77)]))); all.push([', turned or mirrored', back]); }
  const said = [];
  for (const [how, mm] of all) {
    const p = L.build(mm.state).byId.get(id), f = L.ncFile(p, info, L.NC_DEFAULTS), what = '#' + n + ' ' + profile + how;
    said.push(f.why || '');
    if (f.why) { whys.set(f.why.replace(/^\S+/, ''), (whys.get(f.why.replace(/^\S+/, '')) || 0) + 1); ok(f.why.length > 30 && !/nc\.why/.test(f.why), what + ': a reason in words', f.why); continue; }
    tally[kind] = (tally[kind] || 0) + 1;
    if (L.ncRefusal(p) === null) { ok(f.text === L.writeNc1(p, info), what + ': a file it always had stays as it was'); }
    const s = compare(p, f.text, what); if (!s) continue;
    // the angles in the header are those of the outlines, seen from the front and from below (p. 9)
    const v = s.walls.get('v')?.ak[0];
    if (v && p.endCuts && !['CHS', 'I'].includes(kind) && !p.cuts.length) { const top = Math.max(...v.map((c) => c[1])), at = (y, f2) => f2(...v.filter((c) => Math.abs(c[1] - y) < 0.02).map((c) => c[0])); ok(Math.abs(s.angles[0] + Math.atan((at(top, Math.min) - at(0, Math.min)) / top) * 180 / Math.PI) < 0.01 && Math.abs(s.angles[1] + Math.atan((at(top, Math.max) - at(0, Math.max)) / top) * 180 / Math.PI) < 0.01, what + ': the header has the angles of the cut', s.angles.join()); }
    const w = L.viewOf(f.text); const plainI = kind === 'I' && L.ncRefusal(p) === null; ok(!w.problems.filter((x) => !plainI || !/header/.test(x)).length && !L.against(w, p, f.has).length, what + ': read back with nothing to say', [...w.problems, ...L.against(w, p, f.has)].join(' ')); ok(!w.notes.length, what + ': and nothing left out of the picture', w.notes.join());
    ok(f.text.split('\r\n').every((l) => l.length < 110 && /^[\x20-\x7e]*$/.test(l)), what + ': plain text');
  }
  if (said.length === 2) ok(!said[0] === !said[1], '#' + n + ' ' + profile + ': turned round, a file or none as before', JSON.stringify([said, all.map(([, mm]) => [mm.state.members[0].cuts, L.build(mm.state).parts[0].endCuts])]));
}
console.log('  files compared: ' + Object.entries(tally).map((x) => x.join(' ')).join(', ') + '; refused: ' + [...whys].map(([w, n]) => n + ' ×' + w.slice(0, 60)).join(' | '));
ok(Object.keys(NAMES).every((k) => tally[k] >= N / 40), 'every kind of section has its files', JSON.stringify(tally));

// ---------------------------------------------------------------------------
// 2. worked by hand
const file = (p, opt = L.NC_DEFAULTS, more = {}) => { const f = L.ncFile(p, { ...info, ...more }, opt); return f.why ? { text: '', ...f } : f; }, block = (text, type) => text.split('\r\n').reduce((s, l) => { if (/^[A-Z][A-Z0-9]$/.test(l)) s.on = l === type && s.push([]); else if (s.on) s.at(-1).push(l.trim().replace(/\s+/g, ' ')); return s; }, []);
const one = (profile, make = () => {}, o = {}) => { const { b, out, m } = model((tx) => { const id = tx.addMember({ type: 'beam', profile, start: [0, 0, 0], end: [1000, 0, 0], position: 'middle', ...o }); make(tx, id); return id; }); return { p: b.byId.get(out), b, m, id: out }; };
{   // a knife plate's slot, 14 wide and 200 long, in the middle of the side walls of a HSS6x4x1/4 (152.4 x 101.6): 69.2 to 83.2 from the bottom
  const { p } = one('HSS6x4x1/4', (tx, id) => tx.addCut(id, { kind: 'endslot', end: 'start', plane: 'u', offset: 0, width: 14, length: 200 })), f = file(p), ak = block(f.text, 'AK');
  eq(ak[0], ['v 0.00 0.00 0.00', '1000.00 0.00 0.00', '1000.00 152.40 0.00', '0.00 152.40 0.00', '0.00 83.20 0.00', '200.00 83.20 0.00', '200.00 69.20 0.00', '0.00 69.20 0.00', '0.00 0.00 0.00'].map((l, i) => (i ? 'v ' + l : l)), 'a slot is a notch in the wall it cuts');
  eq(ak[1], ak[0].map((l) => l.replace('v', 'h')), 'and the same behind'); ok(ak[2].length === 5 && ak[3].length === 5, 'the other two walls are whole'); eq(f.has.slots, 1, 'told');
  ok(/slots/.test(L.ncRefusal(p)) && /leave those pieces out/.test(file(p, { ...L.NC_DEFAULTS, cuts: false }).why), 'a machine that takes no such cut gets no file, and it is said');
}
{   // a plate through the near wall only: an opening, clockwise
  const { p } = one('HSS6x4x1/4', (tx, id) => tx.addCut(id, { kind: 'wallslot', walls: 'u-', x: 500, y: 10, length: 120, width: 12 })), f = file(p), ik = block(f.text, 'IK');
  eq(ik.length, 1, 'one wall'); eq([...ik[0]].slice(0, 4).sort(), ['v 440.00 80.20 0.00', 'v 440.00 92.20 0.00', 'v 560.00 80.20 0.00', 'v 560.00 92.20 0.00'], 'where it is');
}
{   // a round tube, 101.6 outside: 319.19 round. A hole on top, 14: a quarter turn from the front, at (180 + 90)/360 of the way from the back
  const { p } = one('HSS4.000x0.250', (tx, id) => tx.addHole(id, { face: 'top', x: 300, y: 0, d: 14 })), f = file(p), D = p.profile.D;
  eq(block(f.text, 'BO'), [['v 300.00 ' + (Math.PI * D * 0.75).toFixed(2) + ' 14.00 0.00']], 'a hole on the unrolled tube'); eq(block(f.text, 'AK')[0].length, 5, 'square ends: a rectangle'); ok(block(f.text, 'AK')[0].some((l) => l.includes('1000.00 ' + (Math.PI * D).toFixed(2))), 'as wide as the way round', JSON.stringify(block(f.text, 'AK'))); ok(/Y=0 AT 270 DEG/.test(f.text), 'the line it is cut open along is said');
  const both = one('HSS4.000x0.250', (tx, id) => tx.addHole(id, { face: 'web', x: 300, y: 0, d: 14 })).p, g = file(both), s = solid(g.text); eq(s.walls.get('v').bo.length, 2, 'a hole through both sides is two'); ok(Math.abs(Math.abs(s.walls.get('v').bo[0].y - s.walls.get('v').bo[1].y) - Math.PI * D / 2) < 0.02 && s.seam !== 270, 'half a turn apart, and not on the line');
  const side = file(one('HSS4.000x0.250', (tx, id) => tx.addHole(id, { face: 'top', x: 300, y: 20, d: 14 })).p); eq([side.has.openings, block(side.text, 'BO').length, block(side.text, 'IK').length], [1, 0, 1], 'a hole beside the middle is an opening with its own edge: a drill square to the wall would not make it');
  ok(file(one('HSS4.000x0.250').p).text === L.writeNc1(one('HSS4.000x0.250').p, info) && /UNROLLED/.test(file(one('HSS4.000x0.250').p, { ...L.NC_DEFAULTS, round: true }).text), 'a plain tube as before, or unrolled when the machine wants it');
  ok(/past the side/.test(file(one('HSS4.000x0.250', (tx, id) => tx.addHole(id, { face: 'top', x: 300, y: 48, d: 14 })).p).why), 'a hole past the side is refused');
}
{   // a W12x26 (310 deep, flanges 9.65) with an access hole at the top of its start: along the flange's inside, down 25, back
  const { p } = one('W12x26', (tx, id) => tx.addCut(id, { kind: 'access', end: 'start', flange: 'top', h: 25, length: 120, r: 10, slope: 30 })), q = p.profile, f = file(p), v = block(f.text, 'AK')[0].map((l) => l.split(' ').slice(1).map(Number)), inn = q.d - q.tf;
  ok(v.some((a) => a[0] === 0 && Math.abs(a[1] - inn) < 0.01) && v.some((a) => a[0] === 120 && Math.abs(a[1] - inn) < 0.01) && v.some((a) => a[0] === 0 && Math.abs(a[1] - inn + 25) < 0.01) && v.some((a) => Math.abs(a[2]) === 10), 'the web goes round the hole, with its arc', JSON.stringify(v)); ok(block(f.text, 'AK')[1].length === 5, 'the flange is whole');
}
{   // a C and a Z: their own section
  for (const nm of [NAMES.LC[0], NAMES.Z[0]]) { const { p } = one(nm), f = file(p), s = solid(f.text), pr = f.text.split('\r\n').filter((l) => /^  \+/.test(l)).map((l) => l.replace('+', '').trim().split(/\s+/).map(Number)); eq([s.code, s.blocks.includes('AK')], ['SO', false], nm + ': a special section'); ok(Math.abs(Math.abs(turn(pr.slice(0, -1))) - p.profile.area) < p.profile.area * 0.004, nm + ': its section has the area of the table', Math.abs(turn(pr)) + ' ' + p.profile.area); ok(/leave those out/.test(file(p, { ...L.NC_DEFAULTS, sections: false }).why), nm + ': or none, when the machine cannot take it'); }
}
{   // a bent plate: KA beside the words, + toward the face seen
  const bent = one('PL10x200', (tx, id) => tx.updateMember(id, { bends: [{ at: 300, angle: 90, r: 15 }, { at: 700, angle: -45, r: 12 }] }), { type: 'plate' }).p, was = L.writeNc1(bent, { ...info, bends: false }), f = file(bent, FULL);
  ok(file(bent).text === was && file(bent).has.left.includes('bends'), 'left as it was unless it is asked for, and said'); eq(block(f.text, 'KA'), [['300.00 0.00 300.00 200.00 90.00 15.00', '700.00 0.00 700.00 200.00 -45.00 12.00']], 'the bend lines'); ok(/BENDS/.test(f.text), 'the words stay');
}
{   // a plate cut at 30 degrees in its plane and 20 through its thickness
  const { p } = one('PL20x160', (tx, id) => tx.addCut(id, { kind: 'skew', end: 'end', web: 20, flange: 30, back: 0 })), f = file(p), s = solid(f.text), q = s.walls.get('v').prep;
  ok(q.length === 1 && Math.abs(Math.abs(q[0].v[0]) - Math.atan(Math.tan(20 * Math.PI / 180) * Math.cos(30 * Math.PI / 180)) * 180 / Math.PI) < 0.01 && q[0].v[1] === 0, 'the slope through the thickness, square to the edge, over the whole of it', JSON.stringify(q));
}
{   // a beam's flanges beveled for groove welds: p. 14
  const { p } = one('W12x26'), T = p.profile.tf, bev = (g) => file({ ...p, endBevels: { start: g, end: null } }, FULL), edge = (f, k) => solid(f.text).walls.get(k).prep;
  const up = bev({ kind: 'cjp', angle: 30, depth: 0, up: true }), out = bev({ kind: 'pjp', angle: 45, depth: 6 }), dbl = bev({ kind: 'cjp', angle: 30, depth: 0, double: true });
  eq([edge(up, 'o').map((e) => e.v), edge(up, 'u').map((e) => e.v)], [[[30, 0]], [[-30, 0]]], 'both open upward: the outside of the top flange, the inside of the bottom one'); eq([edge(out, 'o')[0].v, edge(out, 'u')[0].v], [[45, Math.round((T - 6) * 100) / 100], [45, Math.round((T - 6) * 100) / 100]], 'both outward, and what stays square');
  eq(edge(dbl, 'o')[0].v, [30, Math.round(T / 2 * 100) / 100, -30, Math.round(T / 2 * 100) / 100], 'from both sides'); ok(edge(up, 'o')[0].a[0] === 0 && edge(up, 'o')[0].b[0] === 0, 'on the edge of that end');
  const off = L.ncFile({ ...p, endBevels: { start: { angle: 30 }, end: null } }, info); ok(off.text === L.writeNc1(p, info) && off.has.left.includes('bevels'), 'not asked for: the file as it was, and it is said');
  const plain = L.shapeOf(p, {}).contours, old = L.writeNc1(p, info); const ring = (l) => l.map((a) => a.slice(0, 2).map((v) => v.toFixed(2)).join()).sort().join(' '); eq(block(old, 'AK').map((b) => b.slice(0, -1).map((x) => x.split(' ').slice(1, 3).join()).sort().join(' ')), plain.map((c) => ring(c.pts)), 'the outlines are those the file always had');
}
{   // marks for where pieces go: a column on its base plate (a gusset's plate on a tube too), only when asked
  const { m, b, out } = model((tx) => { const c = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 20], end: [0, 0, 3000] }), p = tx.addMember({ type: 'plate', profile: 'PL20x400', start: [-200, 0, 10], end: [200, 0, 10], position: 'middle' }), h = tx.addMember({ type: 'beam', profile: 'HSS8x8x3/8', start: [0, 3000, 0], end: [2000, 3000, 0], position: 'middle' }), s = tx.addMember({ type: 'plate', profile: 'PL10x100', start: [500, 3000, 101.6 + 50], end: [700, 3000, 101.6 + 50], rotation: 90, position: 'middle' }); tx.setAttach([p], c, true); tx.setAttach([s], h, true); return { c, p, h, s }; });
  void m; const P = L.placesOf([out.p], b), Hh = L.placesOf([out.h], b), W = L.getProfile('W12x50'); eq([P.outlines.length, Hh.outlines.length], [1, 1], 'one each'); const box = L.boxOf(P.outlines[0].pts); ok(Math.abs(Math.min(box[2] - box[0], box[3] - box[1]) - W.bf) < 0.02 && Math.abs(Math.max(box[2] - box[0], box[3] - box[1]) - W.d) < 0.02 && P.outlines[0].pts.length > 11, 'the outline of the column, on the plate', JSON.stringify(box)); const hb = L.boxOf(Hh.outlines[0].pts); ok(Hh.outlines[0].face === 'o' && [500, 96.6, 700, 106.6].every((v, i) => Math.abs(hb[i] - v) < 0.02), 'the plate on top of the tube', JSON.stringify(hb));
  const marks = L.markParts(b), set = (opt) => L.ncSet({ built: b, marks, order: 'T', opt: { ...L.NC_DEFAULTS, ...opt } }); ok(!/^KO/m.test(set({}).files.map((f) => f.data).join('')), 'none unless asked'); ok(/^PU\r$/m.test(set({ marks: 'all', ink: 'PU' }).files.map((f) => f.data).join('')) && !/^SI/m.test(set({ sign: false }).files.map((f) => f.data).join('')), 'powder in place of punch, and no part mark');
  for (const f of set({ marks: 'all' }).files) { const s = solid(f.data); for (const [, w] of s.walls) for (const k of w.ko) ok(turn(k.loop) > 0, 'an outline to mark runs counter-clockwise'); }
}
{   // the names
  const taken = new Set(), nm = (p, r) => L.fileName(p, r, taken); eq([nm('{mark}', { mark: 'b1' }), nm('{mark}', { mark: 'B1' }), nm('{order}_{mark}', { mark: 'a/b', order: '..\\x' }), nm('{mark}', { mark: 'CON' }), nm('{mark}', { mark: '' }), nm('{mark}', { mark: 'a\u202egnp.exe' })], ['b1', 'B1-2', '-x_a-b', '_CON', 'part', 'a-gnp.exe'], 'no name twice, nothing a disk refuses');
  eq(['{mark}', '{x}{mark}', 'all', '{piece}', '{mark'].map(L.namePatternError), [null, 'word', 'mark', null, 'word'], 'what is wrong with a pattern'); eq(L.cleanOptions({ sign: 'x', ext: '../a', name: '', marks: 9}), { ...L.cleanOptions({}) }, 'choices from a file or an old version are checked'); eq(L.cleanOptions({}), { ...L.NC_DEFAULTS }, 'the plain ones');
  const store = { v: null, getItem() { return this.v; }, setItem(k, v) { this.v = v; } }; L.writeMachines(store, { list: [{ name: 'Line 1', opt: L.NC_FULL }], now: 'Line 1' }); eq(L.optionsNow(store), { ...L.NC_FULL }, 'kept on the computer'); store.v = '{"list":5'; eq(L.optionsNow(store), { ...L.NC_DEFAULTS }, 'or the plain ones'); eq(L.optionsNow(null), { ...L.NC_DEFAULTS }, 'with nowhere to keep them too');
  const s = L.sampleModel(), b = L.build(s.state), k = L.markParts(b), set = L.ncSet({ built: b, marks: k, order: 'T', opt: { ...L.NC_DEFAULTS, each: 'piece', name: '{order}-{mark}' } }), all = k.parts.reduce((n, r) => n + r.count, 0); eq([set.files.length, new Set(set.files.map((f) => f.name)).size], [all, all], 'a file for every piece, each with its name'); ok(set.files.every((f) => solid(f.data).head[5] === '1'), 'a quantity of one in each'); ok(set.files.some((f) => /^T-\w+-2\.nc1$/.test(f.name)), 'numbered', set.files.slice(0, 3).map((f) => f.name).join());
}
{   // read back: what is wrong with a file is said, and nothing in one is trusted
  const f = file(one('W12x26', (tx, id) => tx.addHole(id, { face: 'web', x: 300, y: 0, d: 20 })).p).text, w = L.viewOf(f); eq([w.counts.holes, w.faces.map((x) => x.face).join(''), w.problems.length], [1, 'ovu', 0], 'what it has');
  const said = (t, re, what) => { const v = L.viewOf(t); ok(v.problems.some((p) => re.test(p)), what, v.problems.join()); }; said(f.replace(/300\.00/, '9300.00'), /outside the outline/, 'a hole off the piece'); said(f.replace(/AK\r\n  v +0\.00/, 'AK\r\n  v        9.00'), /not closed/, 'an outline left open'); ok(L.viewOf(f.replace(/AK[\s\S]*?SI/, 'SI')).faces.every((x) => x.plain), 'a file with no outline is drawn from its header');
  for (const bad of ['', 'x', 'ST\r\n' + '  1\r\n'.repeat(24) + 'AK\r\n  v 1e999 5 0\r\n  v NaN 5 0\r\nBO\r\n  v 5\r\nEN', f.replace('SI\r\n', 'SI\r\n  v 1 1 0 10r <img src=x onerror=alert(1)>\r\n')]) { let v = null; try { v = L.viewOf(bad); } catch (e) { ok(/NC1/.test(e.message), 'refused in words', e.message); } if (v) ok(v.faces.every((x) => [...x.outer, ...x.inner].flat().flat().every(Number.isFinite)), 'nothing but numbers in the picture'); }
  const big = f.replace('BO\r\n', 'BO\r\n' + '  v 300 100 20 0\r\n'.repeat(30000)); ok(L.viewOf(big).notes.some((n) => /very large/.test(n)), 'a very large file: a part of it, and it is said');
  const plane = L.viewOf(f.replace('SI\r\n', 'E1\r\n  0 0 90\r\n  100 0 90\r\nB1\r\n  5 5 5\r\nSI\r\n')); ok(plane.counts.holes === 1 && plane.notes.some((n) => /E1, B1/.test(n)), 'planes of its own are named, not taken for holes', plane.notes.join());
}
{   // the unrolled tube at full size
  const t = one('HSS4.000x0.250', (tx, id) => { tx.addHole(id, { face: 'top', x: 300, y: 0, d: 14 }); tx.addCut(id, { kind: 'saddle', end: 'end', d: 152.4, angle: 60, turn: 0, offset: 0, shift: 90, gap: 0 }); }).p, d = L.flatDxf(t, 'p1'); ok(d.kind === 'tube' && /CIRCLE/.test(d.data) && (d.data.match(/VERTEX/g) || []).length > 100, 'a drawing to wrap round it'); ok(L.flatDxf(one('W12x26').p) === null && L.flatDxf(one('PL10x200').p).kind === 'plate', 'plates too, a beam has none');
}

{   // tube ends beveled for a groove weld: every wall, from outside
  for (const nm of ['HSS6x4x1/4', 'HSS4.000x0.250']) { const { p } = one(nm), g = { kind: 'cjp', angle: 30, depth: 0 }, f = file({ ...p, endBevels: { start: g, end: g } }, FULL), s = (ok(!f.why, nm + " beveled", f.why), solid(f.text)), all = [...s.walls.values()].flatMap((w) => w.prep); ok(all.length >= (p.profile.kind === 'RHS' ? 8 : 2) && all.every((e) => e.v[0] === 30 && e.v[1] === 0 && Math.abs(e.a[0] - e.b[0]) < 0.01 && (e.a[0] === 0 || e.a[0] === 1000)), nm + ': beveled all round, both ends', JSON.stringify(all.slice(0, 3))); ok(f.has.bevels > 0 && !f.has.left.includes('bevels'), nm + ': and nothing left out'); }
}
{   // rolled: straight in the file at its developed length, its holes where they are along it
  const { p } = one('HSS4.000x0.250', (tx, id) => { tx.updateMember(id, { curve: { rise: 120, axis: 'strong' } }); tx.addHole(id, { face: 'web', x: 250, y: 0, d: 14 }); }), f = file(p), st = L.straight(p); if (!ok(!f.why, 'a rolled tube', f.why)) process.exit(1); const s = solid(f.text);
  ok(Math.abs(s.L - st.length) < 0.01 && s.L > 1000 && s.walls.get('v').bo.every((q) => Math.abs(q.x - st.holes[0].x) < 0.01) && /OUTSIDE OF THE BEND AT Y \d+/.test(f.text) && f.has.left.includes('rolled'), 'a rolled tube with a hole', f.text.slice(0, 500));
  const at = one('HSS4.000x0.250', (tx, id) => { tx.updateMember(id, { curve: { rise: 120, axis: 'strong' } }); tx.addCut(id, { kind: 'saddle', end: 'end', d: 152.4, angle: 60, turn: 0, offset: 0, shift: 90, gap: 0 }); }).p; ok(/rolled to a curve/.test(file(at).why), 'cut to sit on another tube it is refused: where the cut is on the straight bar is not worked out', file(at).why);
  const lean = one('C8x11.5', (tx, id) => { tx.updateMember(id, { curve: { rise: 60, axis: 'strong' } }); tx.addCut(id, { kind: 'skew', end: 'end', web: 20, flange: 0, back: 0 }); }).p, was = L.straight(lean); compare({ ...was, curve: undefined }, file(lean).text, 'a rolled channel with a slanted end, on the straight bar');
}
{   // through the app's own export, by the machine that is set on this computer
  const { mountExports } = await load('export-ui.js'), { b, m } = one('HSS4.000x0.250', (tx, id) => tx.addHole(id, { face: 'top', x: 300, y: 0, d: 14 })), marks = L.markParts(b), said = [], saved = [], was = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const store = { v: null, getItem() { return this.v; }, setItem(k, v) { this.v = v; } }; Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true }); globalThis.window ||= {}; globalThis.window.ccAddons = undefined;
  const ex = mountExports({ built: b, marks, model: m, settings: { nest: {} }, print: (t) => said.push(t), safeName: () => 'x', nestResult: () => null, download: async (name, data) => { saved.push([name, Buffer.from(await data.arrayBuffer()).toString('latin1')]); return true; } });
  await ex.exportNc(); L.writeMachines(store, { list: [{ name: 'Line 1', opt: { ...L.NC_DEFAULTS, name: 'J7_{mark}', ext: 'nc', sign: false } }], now: 'Line 1' }); await ex.exportNc(); L.writeMachines(store, { list: [{ name: 'Old', opt: { ...L.NC_DEFAULTS, cuts: false } }], now: 'Old' }); await ex.exportNc();
  ok(/b1\.nc1/.test(saved[0][1]) && /UNROLLED/.test(saved[0][1]) && !/Made for/.test(said[0]), 'the usual files', said[0]); ok(saved[1][1].includes('J7_b1.nc') && !/\r\nSI\r\n/.test(saved[1][1]) && /Made for Line 1/.test(said[1]) && !/Without the part mark/.test(said[1]), 'the machine\'s own', said[1]); ok(saved.length === 2 && /None of the parts/.test(said[2]), 'and none it cannot take', said[2]);
  if (was) Object.defineProperty(globalThis, 'localStorage', was); else delete globalThis.localStorage;
}
{   // files damaged at random: read or refused in words, never slow, never anything but numbers in the picture
  const good = ['HSS6x4x1/4', NAMES.Z[0], 'HSS4.000x0.250'].map((n) => file(one(n, (tx, id) => tx.addHole(id, { face: 'web', x: 300, y: 0, d: 14 })).p, FULL).text), bits = ['-', '9e99', 'NaN', 'v', '\r\n', 'AK', 'BO\r\n', '0', '-1', '1e6', "'", 'EN', 'PR\r\n', '\u202e', '99999999999']; let bad = '', t0 = Date.now();
  for (let i = 0; i < 1500 && !bad; i++) { let f = pick(good); for (let k = int(1, 5); k--;) { const at = int(0, f.length); f = f.slice(0, at) + pick(bits) + f.slice(at + int(0, 9)); } try { const v = L.viewOf(f); if (![...v.faces.flatMap((x) => [...x.outer.flat(), ...x.inner.flat(), ...x.marks.flatMap((q) => q.pts), ...x.holes.map((h) => [h.x, h.y, h.d, x.w])]), ...v.section.flat()].flat().every(Number.isFinite)) bad = 'not a number: ' + f; } catch (e) { if (!/file|NC1/i.test(e.message) || /undefined|null|not a function/.test(e.message)) bad = e.stack; } }
  ok(!bad && Date.now() - t0 < 20000, 'damaged files', bad);
}

// ---------------------------------------------------------------------------
// 3. what had a file keeps it
{
  const { goldenModels } = await import(pathToFileURL(path.join(ROOT, 'tools/detailcraft-test/golden/models.mjs')).href), G = Object.assign({}, L, ...await Promise.all(['clipboard.js', 'edit-members.js', 'clash.js'].map(load)));
  let same = 0, fresh = 0, none = 0;
  for (const [name, how] of Object.entries(goldenModels(G, [ROOT, path.join(ROOT, '..')]))) {
    const m = how.make(); if (!m) continue; const b = L.build(m.state), k = L.markParts(b, { perPhase: m.state.numbering?.perPhase !== false, kept: m.state.keptMarks }), set = L.ncSet({ built: b, marks: k, order: 'golden' }), bad = [];
    for (const r of set.rows) {
      if (!r.part) continue; const was = L.ncRefusal(r.part), ko = L.markOutlines(k.parts.find((q) => q.mark === r.mark && q.ids[0] === r.part.id).ids, b);
      if (was === null) { if (r.text === L.writeNc1(r.part, { order: 'golden', mark: r.mark, count: r.count, phase: String(r.part.phase || 1), outlines: ko.outlines, under: ko.under }) && r.files[0] === r.mark.replace(/[/\\:*?"<>|]+/g, '-') + '.nc1') same++; else bad.push(r.mark); }
      else if (r.text) { fresh++; try { solid(r.text); } catch (e) { bad.push(r.mark + ' ' + e.message); } const v = L.viewOf(r.text); if (v.problems.length || L.against(v, r.part, r.has).length) bad.push(r.mark + ' ' + v.problems.concat(L.against(v, r.part, r.has)).join()); } else none++;
    }
    ok(!bad.length, name + ': the files are those of before', bad.slice(0, 5).join(' | '));
  }
  console.log('  golden models: ' + same + ' files as before, ' + fresh + ' new, ' + none + ' with a reason'); ok(same > 200, 'enough of them');
}

console.log(`nc-more: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
