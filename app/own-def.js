/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-def.js — a connection the user makes ("my connection"): what one is, and how one that comes from outside is read. No DOM. Millimeters.
 *
 * state.ownConns holds them; joints made with one name it in extra.own (conn-own.js). A definition is data, never a program: pieces are boxes in the
 * joint's axes (own-frame.js), each side tied to a plane of a member or of an earlier piece, and formulas are read by own-num.js.
 *
 *   { id 'd3', uid (16 letters, the same one wherever it goes), rev, name, place, face?, slope?, adds?, made?, nums, ends?, copes?, pieces, bolts, welds }
 *     place   'column' (a beam's end at a column; face 'flange' | 'web': what it was made on) | 'girder' | 'pair' | 'foot' | 'top'
 *     slope   the steepest beam it may go on, degrees; absent: level only.   adds: it only adds steel: the beam's end, or the column's foot or top, stays free for a connection
 *     made    { role: section }: what it was made on, for the list and for a picture of it where no joint has it. Nothing is worked out from it
 *     when    on a piece, a group of bolts or a weld: [N, '>' | '>=' | '<' | '<=' | '=' | '!=', N]: it is made only where that is so. What is welded to a piece that is
 *             not made is not made either, nor a weld to it, nor bolts that would be left with one thing to hold
 *     nums    [{ key, name, v, min?, max?, whole?, hide? }]      v and every N below: a number or "=formula"
 *     T       a tie: [plane, N], N mm past the plane: ['beam.zm', 0], ['joint.x', 12], ['p1.x1', '=-edge']
 *     span    { lo: T, hi: T } | { lo: T, size: N } | { hi: T, size: N } | { mid: T, size: N }
 *     ends    { beam | a | b | column: T on x }                  where that member stops
 *     copes   [{ side: 'top' | 'bottom', x: T, z: T }]           of the beam: out to x, down (or up) to z
 *     pieces  [{ key 'p1', name, on?, steel, thick '+y', long '-z', x, y, z: spans, pts?, inner?, profile? }]
 *             on: what it is welded to in the shop (a role or an earlier piece; absent: it goes loose). pts [[T along long's axis, T across, bulge?]]: absent, a rectangle.
 *             profile: a length of that section, thick the way its depth points; its two spans across need one tie each, the section says the rest
 *     bolts   [{ key 'b1', axis 'y', dir 1 | -1, a, b, d, hole, grade, over | length, slot?, field?, open?, rod?, through }]
 *             a, b: the rows along the two other axes in the order x y z: { lo | hi | mid: T, n, step } or { at: [T …] }; skip: [[i, j] …] places without one
 *             through: [{ on, wall? 0 | 1 | 2 }]: of two walls or flanges the lower one, the higher or both. over: length past the grip, rounded up to 5
 *             open: holes only. rod: { proj, embed }: an anchor rod, at a foot. slot: { run, way 'x' }
 *     welds   [{ on: [carrier, part], kind, size, field?, both?, all?, groove?, line: [[T, T, T] …] | along: true | around: true | long: N }]
 *             along: the length of the piece, as a part welded on by hand has it. around: all round a rolled piece's section. long: so many mm of it in all, where they touch
 *
 *   cleanOwn(raw) → { own } or { error: { code, at } }: read as strictly as a file from anybody. Nothing is trimmed into something else
 *   sameOwn(a, b)   the same but for its id, uid and rev?      ownText(d)   the text that says so
 */
import { isNum, isFormula, formulaFault, SIZE_NAMES } from './own-num.js';
import { namesIn } from './lencalc.js';

export const OWN_MOST = Object.freeze({ list: 200, nums: 60, name: 60, pieces: 40, pts: 200, inner: 20, groups: 40, bolts: 200, holes: 400, welds: 80, line: 60, ties: 60, text: 200000 });
export const PLACES = Object.freeze(['column', 'girder', 'pair', 'foot', 'top']);
/** The members a joint of each place has, main first. */
export const ROLES = Object.freeze({ column: ['beam', 'support'], girder: ['beam', 'support'], pair: ['a', 'b'], foot: ['column'], top: ['column'] });
export const CODES = Object.freeze(['0', '1', 'm', 'i0', 'i1', 'w0', 'w1', 'f0', 'f1']);
const AX = ['x', 'y', 'z'];
export const COMPARE = Object.freeze(['>', '>=', '<', '<=', '=', '!=']);
const RESERVED = new Set(['abs', 'round', 'ceil', 'floor', 'mm', 'cm', 'm', 'in', 'ft', 'inch', 'inches', 'feet', 'foot', '__proto__', 'constructor', 'prototype']);

class Bad extends Error { constructor(code, at, text) { super(code); this.own = { code, at, ...(text ? { text } : {}) }; } }
const bad = (code, at, text = '') => { throw new Bad(code, at, text); };
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const word = (s, most, at, needed = true) => {
  if (s === undefined || s === null) s = '';
  if (typeof s !== 'string') bad('text', at);
  const v = s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').trim();
  if (v.length > most) bad('long', at);
  if (needed && !v) bad('empty', at);
  return v;
};
const list = (x, most, at) => { if (x === undefined) return []; if (!Array.isArray(x)) bad('shape', at); if (x.length > most) bad('many', at); return x; };
const pick = (v, of, at) => { if (!of.includes(v)) bad('choice', at); return v; };
const plain = (v, lo, hi, at) => { if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) bad('number', at); return v; };

function read(raw) {
  if (!isObj(raw)) bad('shape', '');
  const place = pick(raw.place, PLACES, 'place'), roles = ROLES[place], beam = place === 'column' || place === 'girder', out = { name: word(raw.name, OWN_MOST.name, 'name'), place };
  if (typeof raw.uid === 'string' && /^[a-p]{16}$/.test(raw.uid)) out.uid = raw.uid;
  if (Number.isInteger(raw.rev) && raw.rev > 0 && raw.rev < 1e6) out.rev = raw.rev;
  if (place === 'column') out.face = pick(raw.face, ['flange', 'web'], 'face');
  if (beam && raw.slope !== undefined) { const s = plain(raw.slope, 0, 30, 'slope'); if (s) out.slope = s; }
  if (place !== 'pair' && raw.adds === true) out.adds = true;
  if (raw.made !== undefined) { if (!isObj(raw.made)) bad('shape', 'made'); const m = {}; for (const r of roles) if (raw.made[r] !== undefined) m[r] = word(raw.made[r], 40, 'made'); if (Object.keys(m).length) out.made = m; }

  // the numbers first: the names a formula may use
  const keys = new Set(roles.flatMap((r) => SIZE_NAMES.map((s) => r + '_' + s))), nums = list(raw.nums, OWN_MOST.nums, 'nums'), own = new Set();
  for (const n of nums) {
    const k = isObj(n) ? n.key : null;
    if (typeof k !== 'string' || !/^[a-z][a-z0-9_]{0,23}$/.test(k) || /^m\d+$/.test(k) || RESERVED.has(k) || keys.has(k) || own.has(k)) bad('key', 'nums.' + (typeof k === 'string' ? k.slice(0, 24) : ''));
    own.add(k);
  }
  const has = (n) => keys.has(n) || own.has(n);
  const num = (v, at) => { if (!isNum(v)) bad('number', at); const f = formulaFault(v, has); if (f) bad('formula-' + f.code, at, f.text); return v; };
  const when = (o, r, at) => { if (o.when === undefined) return; if (!Array.isArray(o.when) || o.when.length !== 3) bad('when', at); r.when = [num(o.when[0], at), pick(o.when[1], COMPARE, at), num(o.when[2], at)]; };
  out.nums = nums.map((n) => {
    const at = 'nums.' + n.key, r = { key: n.key, name: word(n.name, OWN_MOST.name, at), v: num(n.v, at) };
    for (const k of ['min', 'max']) if (n[k] !== undefined) r[k] = plain(n[k], -20000, 20000, at + '.' + k);
    if (r.min > r.max) bad('least-most', at);
    if (n.whole === true) r.whole = true;
    if (n.hide === true) r.hide = true;
    return r;
  });
  const deps = new Map(out.nums.map((n) => [n.key, isFormula(n.v) ? namesIn(n.v).filter((x) => own.has(x)) : []])), seen = new Map();
  const visit = (k) => { if (seen.get(k) === 1) bad('circle', 'nums.' + k); if (seen.has(k)) return; seen.set(k, 1); deps.get(k).forEach(visit); seen.set(k, 2); };
  own.forEach(visit);

  const pieces = list(raw.pieces, OWN_MOST.pieces, 'pieces'), groups = list(raw.bolts, OWN_MOST.groups, 'bolts'), pk = new Set(), bk = new Set();
  for (const [l, re, set, at] of [[pieces, /^p[1-9]\d?$/, pk, 'pieces'], [groups, /^b[1-9]\d?$/, bk, 'bolts']]) for (const p of l) { if (!isObj(p) || typeof p.key !== 'string' || !re.test(p.key) || set.has(p.key)) bad('key', at); set.add(p.key); }
  const plane = (s, axis, at) => {
    const m = typeof s === 'string' && /^([a-z]+\d*)\.([xyz])([a-z0-9]*)$/.exec(s);
    if (!m || m[2] !== axis) bad('plane', at);
    if (m[1] === 'joint' ? axis !== 'x' || m[3] : !(roles.includes(m[1]) || pk.has(m[1]) ? CODES.includes(m[3]) : bk.has(m[1]) && (m[3] === '0' || m[3] === '1' || m[3] === 'm'))) bad('plane', at);
    if (pk.has(m[1]) && !['0', '1', 'm'].includes(m[3])) bad('plane', at);
    return s;
  };
  const tie = (x, axis, at) => { if (!Array.isArray(x) || x.length !== 2) bad('tie', at); return [plane(x[0], axis, at), num(x[1], at)]; };
  const span = (x, axis, at, across = false) => {
    if (!isObj(x)) bad('span', at);
    const r = {}; for (const k of ['lo', 'hi', 'mid']) if (x[k] !== undefined) r[k] = tie(x[k], axis, at);
    if (!across && x.size !== undefined) r.size = num(x.size, at);
    const is = Object.keys(r).join();
    if (!(across ? ['lo', 'hi', 'mid'] : ['lo,hi', 'lo,size', 'hi,size', 'mid,size']).includes(is)) bad('span', at);
    return r;
  };
  if (raw.ends !== undefined) {
    if (!isObj(raw.ends)) bad('shape', 'ends');
    const may = place === 'pair' ? ['a', 'b'] : [roles[0]], e = {};
    for (const k of Object.keys(raw.ends)) { if (!may.includes(k)) bad('choice', 'ends'); e[k] = tie(raw.ends[k], 'x', 'ends.' + k); }
    if (Object.keys(e).length) out.ends = e;
  }
  const copes = list(raw.copes, 2, 'copes');
  if (copes.length) {
    if (!beam || out.slope) bad('cope', 'copes');
    out.copes = copes.map((c) => (isObj(c) ? { side: pick(c.side, ['top', 'bottom'], 'copes'), x: tie(c.x, 'x', 'copes'), z: tie(c.z, 'z', 'copes') } : bad('shape', 'copes')));
    if (out.copes.length === 2 && out.copes[0].side === out.copes[1].side) bad('choice', 'copes');
  }

  const signed = (v, at) => pick(v, ['+x', '-x', '+y', '-y', '+z', '-z'], at), before = new Set(roles);
  out.pieces = pieces.map((p) => {
    const at = 'pieces.' + p.key, r = { key: p.key, name: word(p.name, OWN_MOST.name, at) };
    if (p.on !== undefined) { if (!before.has(p.on)) bad('on', at); r.on = p.on; }
    before.add(p.key);
    when(p, r, at);
    r.steel = word(p.steel, 30, at); r.thick = signed(p.thick, at); r.long = signed(p.long, at);
    if (r.thick[1] === r.long[1]) bad('choice', at);
    const la = r.long[1], wa = AX.find((a) => a !== la && a !== r.thick[1]);
    if (p.profile !== undefined) r.profile = word(p.profile, 40, at);
    for (const a of AX) r[a] = span(p[a], a, at + '.' + a, !!r.profile && a !== la);
    const loop = (l) => { if (!Array.isArray(l) || l.length < 2 || l.length > OWN_MOST.pts) bad('outline', at); return l.map((q) => { if (!Array.isArray(q) || q.length < 2 || q.length > 3) bad('outline', at); const v = [tie(q[0], la, at), tie(q[1], wa, at)]; if (q[2]) v.push(plain(q[2], -1, 1, at)); return v; }); };
    if (p.pts !== undefined || p.inner !== undefined) {
      if (r.profile) bad('outline', at);
      if (p.pts !== undefined) r.pts = loop(p.pts);
      const inner = list(p.inner, OWN_MOST.inner, at); if (inner.length) r.inner = inner.map(loop);
      if ((r.pts?.length || 0) + (r.inner || []).reduce((n, l) => n + l.length, 0) > OWN_MOST.pts) bad('many', at);
    }
    return r;
  });
  const body = (k, at) => { if (!roles.includes(k) && !pk.has(k)) bad('on', at); return k; };
  out.bolts = groups.map((g) => {
    const at = 'bolts.' + g.key, r = { key: g.key, axis: pick(g.axis, AX, at) }, [aa, ba] = AX.filter((a) => a !== r.axis);
    if (g.name !== undefined) r.name = word(g.name, OWN_MOST.name, at);
    when(g, r, at);
    if (g.dir === -1) r.dir = -1; else if (g.dir !== undefined && g.dir !== 1) bad('choice', at);
    for (const [k, axis] of [['a', aa], ['b', ba]]) {
      const x = g[k]; if (!isObj(x)) bad('span', at);
      if (x.at !== undefined) { const l = list(x.at, OWN_MOST.ties, at); if (!l.length) bad('empty', at); r[k] = { at: l.map((q) => tie(q, axis, at)) }; continue; }
      const from = ['lo', 'hi', 'mid'].filter((q) => x[q] !== undefined); if (from.length !== 1) bad('span', at);
      r[k] = { [from[0]]: tie(x[from[0]], axis, at), n: num(x.n, at), step: num(x.step, at) };
    }
    const skip = list(g.skip, OWN_MOST.bolts, at); if (skip.length) r.skip = skip.map((q) => (Array.isArray(q) && q.length === 2 && q.every((i) => Number.isInteger(i) && i >= 0 && i < OWN_MOST.bolts) ? [q[0], q[1]] : bad('shape', at)));
    r.d = num(g.d, at); r.hole = num(g.hole, at);
    if (g.open === true) r.open = true;
    if (g.rod !== undefined) { if (place !== 'foot' || !isObj(g.rod) || r.axis !== 'x' || r.open) bad('rod', at); r.rod = { proj: num(g.rod.proj, at), embed: num(g.rod.embed, at) }; }
    if (!r.open) { r.grade = word(g.grade, 20, at); if (!r.rod) { if ((g.over === undefined) === (g.length === undefined)) bad('length', at); if (g.over !== undefined) r.over = num(g.over, at); else r.length = num(g.length, at); } if (g.shop === true) r.shop = true; }
    if (g.slot !== undefined) { if (!isObj(g.slot)) bad('shape', at); r.slot = { run: num(g.slot.run, at), way: pick(g.slot.way, [aa, ba], at) }; }
    const th = list(g.through, 10, at); if (!th.length) bad('empty', at);
    r.through = th.map((q) => { if (!isObj(q)) bad('shape', at); const x = { on: body(q.on, at) }; if (q.wall !== undefined) x.wall = pick(q.wall, [0, 1, 2], at); if (q.hole !== undefined) x.hole = num(q.hole, at); if (q.slot !== undefined) { if (!isObj(q.slot)) bad('shape', at); x.slot = { run: num(q.slot.run, at), way: pick(q.slot.way, [aa, ba], at) }; } return x; });
    if (new Set(r.through.map((q) => q.on + (q.wall ?? ''))).size < r.through.length) bad('on', at);
    return r;
  });
  out.welds = list(raw.welds, OWN_MOST.welds, 'welds').map((w, i) => {
    const at = 'welds.' + (i + 1); if (!isObj(w) || !Array.isArray(w.on) || w.on.length !== 2 || w.on[0] === w.on[1]) bad('on', at);
    const r = { on: w.on.map((k) => body(k, at)), kind: pick(w.kind, ['fillet', 'cjp', 'pjp'], at) };
    if (w.size !== undefined) r.size = num(w.size, at);
    if (r.kind === 'fillet' && r.size === undefined) bad('number', at);
    for (const k of ['field', 'both', 'all']) if (w[k] === true) r[k] = true;
    if (w.groove !== undefined) {
      if (!isObj(w.groove)) bad('shape', at); const g = {};
      for (const [k, hi] of [['angle', 90], ['root', 100], ['depth', 300], ['throat', 300]]) if (w.groove[k] !== undefined) g[k] = plain(w.groove[k], 0, hi, at);
      for (const k of ['bar', 'double']) if (w.groove[k] === true) g[k] = true;
      if (Object.keys(g).length) r.groove = g;
    }
    when(w, r, at);
    const how = ['line', 'along', 'around', 'long'].filter((k) => w[k] !== undefined); if (how.length !== 1) bad('line', at);
    if (how[0] === 'line') { const l = list(w.line, OWN_MOST.line, at); if (l.length < 2) bad('line', at); r.line = l.map((q) => (Array.isArray(q) && q.length === 3 ? q.map((x, k) => tie(x, AX[k], at)) : bad('tie', at))); }
    else if (how[0] === 'long') r.long = num(w.long, at);
    else { if (w[how[0]] !== true || (how[0] === 'along' && !pk.has(r.on[1]))) bad('line', at); r[how[0]] = true; }
    return r;
  });
  if (out.bolts.filter((g) => g.rod).length > 1) bad('rod', 'bolts');
  if (!out.pieces.length && !out.bolts.length && !out.welds.length && !out.ends && !out.copes) bad('nothing', '');
  if (JSON.stringify(out).length > OWN_MOST.text) bad('long', '');
  return out;
}

export function cleanOwn(raw) {
  try { return { own: read(raw) }; } catch (e) { if (e instanceof Bad) return { error: e.own }; throw e; }
}
/** What a definition is, whatever it is called where it is kept. */
export const ownText = ({ id, uid, rev, ...d }) => JSON.stringify(d);
export const sameOwn = (a, b) => ownText(a) === ownText(b);
/** A new one's own letters. Letters only: nothing of it can read like the id of a member. */
export const newUid = () => Array.from({ length: 16 }, () => 'abcdefghijklmnop'[Math.floor(Math.random() * 16)]).join('');
export const placeType = (place) => (place === 'pair' ? 'ownpair' : place === 'foot' || place === 'top' ? 'ownfoot' : 'ownend');
