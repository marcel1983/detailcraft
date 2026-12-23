/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-edit.js — changes of a connection of the user's (own-def.js) as the editor makes them. No DOM. Millimeters. Every one gives a new definition and leaves
 * the one it was given as it is; what others in it depend on is never dropped or moved in silence.
 *
 *   walk(own, { num, plane })        a copy with every number (v or "=formula") and every plane name passed through the two functions
 *   leaning(own, key)                [names]: what follows a piece or a group of bolts, or is welded to it as part of it
 *   dropPiece(own, key)              { own, welds, bolts: how many went with it } or { why }
 *   dropBolts(own, key), dropWeld(own, i)       { own } or { why }
 *   addNum(own, name, v)             { own, key }
 *   dropNum(own, key)                { own, n } its value is put in the n places that used it, or { why }
 *   renameNum(own, key, to)          { own } or { why }; only for one that no joint has a value of its own for
 *   copyPiece(own, key, name)        { own, key }: beside nothing: it lies where the first one does until its sides are changed
 *   addPlate(own, has), addBolts(own, piece, other), addWeld(own, piece, other)     { own, key? }; has(plane): is there such a face at the joint it is tried on?
 *   putOn(own, key, to), weldGoes(own, i, 'along' | 'around')       what a piece is welded to; where a weld goes: { own } or { why }
 *   heldAs(own, tried, key, axis, how)          the span of a piece's side held another way ('lo' | 'hi' | 'mid' | 'both') where it is now, so nothing moves
 *   follow(tried, T, plane)          the tie T held to another plane, at the distance that leaves it where it is (a formula stays as it is)
 *   setAt(own, list, key, patch)     one piece ('pieces') or group ('bolts') changed; a field given as undefined is taken out
 *   layAlong(own, tried, key, axis)  a plain plate with its thickness along another axis: { own } or { why }
 *   readFormula(text, own)           what a person typed: { v } a number or "=formula", or { why } what to change
 *   unused(own)                      the keys of the numbers nothing uses
 *   withoutSpare(own, keys)          without those of `keys` that nothing uses
 */
import { ROLES, OWN_MOST } from './own-def.js';
import { isFormula, formulaFault, SIZE_NAMES } from './own-num.js';
import { namesIn } from './lencalc.js';
import { readNum } from './numtext.js';
import { nameAt } from './own-solve.js';
import { formulaWords } from './own-state.js';
import { sizeKey } from './own-propose.js';
import { t } from './i18n.js';

const same = (v) => v, AX = ['x', 'y', 'z'];
export function walk(own, { num = same, plane = same } = {}) {
  const d = structuredClone(own), T = (x) => [plane(x[0]), num(x[1])], on = (o, k) => { if (o[k] !== undefined) o[k] = num(o[k]); };
  const when = (o) => { if (o.when) o.when = [num(o.when[0]), o.when[1], num(o.when[2])]; }, span = (s) => { for (const k of ['lo', 'hi', 'mid']) if (s[k]) s[k] = T(s[k]); for (const k of ['size', 'n', 'step']) on(s, k); if (s.at) s.at = s.at.map(T); };
  for (const n of d.nums) n.v = num(n.v);
  for (const k of Object.keys(d.ends || {})) d.ends[k] = T(d.ends[k]);
  for (const c of d.copes || []) { c.x = T(c.x); c.z = T(c.z); }
  const loop = (l) => l.map((q) => [T(q[0]), T(q[1]), ...q.slice(2)]);
  for (const p of d.pieces) { when(p); for (const a of AX) span(p[a]); if (p.pts) p.pts = loop(p.pts); if (p.inner) p.inner = p.inner.map(loop); }
  for (const g of d.bolts) { when(g); span(g.a); span(g.b); for (const k of ['d', 'hole', 'over', 'length']) on(g, k); if (g.slot) on(g.slot, 'run'); if (g.rod) { on(g.rod, 'proj'); on(g.rod, 'embed'); } for (const q of g.through) { on(q, 'hole'); if (q.slot) on(q.slot, 'run'); } }
  for (const w of d.welds) { when(w); on(w, 'size'); on(w, 'long'); if (w.line) w.line = w.line.map((q) => q.map(T)); }
  return d;
}
/** The names of what follows `key`. Welds of the piece itself go with it and are not among them. */
export function leaning(own, key) {
  const out = new Set(), look = (part, at) => { let hit = false; walk({ nums: [], pieces: [], bolts: [], welds: [], ...part }, { plane: (p) => { if (p.startsWith(key + '.')) hit = true; return p; } }); if (hit) out.add(nameAt(own, at)); };
  for (const p of own.pieces) if (p.key !== key) { if (p.on === key) out.add(p.name); look({ pieces: [p] }, 'pieces.' + p.key); }
  for (const g of own.bolts) if (g.key !== key) look({ bolts: [g] }, 'bolts.' + g.key);
  own.welds.forEach((w, i) => { if (!w.on.includes(key)) look({ welds: [w] }, 'welds.' + (i + 1)); });
  if (own.ends) look({ ends: own.ends }, 'ends.' + Object.keys(own.ends)[0]);
  if (own.copes) look({ copes: own.copes }, 'copes');
  return [...out];
}
const list = (l) => l.map((x) => '“' + x + '”').join(', ');
export function dropPiece(own, key) {
  // bolts that would hold one thing only go too, so what follows them has to be free of them as well
  const gone = new Set(own.bolts.filter((g) => g.through.some((q) => q.on === key) && g.through.length < 3).map((g) => g.key));
  const still = leaning(own, key).filter((n) => ![...gone].some((k) => nameAt(own, 'bolts.' + k) === n)), more = [...gone].flatMap((k) => leaning(own, k)).filter((n) => n !== nameAt(own, 'pieces.' + key));
  const why = [...new Set([...still, ...more])]; if (why.length) return { why: t('own.ed.leans', { name: nameAt(own, 'pieces.' + key), list: list(why) }) };
  const d = structuredClone(own), welds = d.welds.length; d.pieces = d.pieces.filter((p) => p.key !== key); d.welds = d.welds.filter((w) => !w.on.includes(key));
  d.bolts = d.bolts.filter((g) => !gone.has(g.key)); for (const g of d.bolts) g.through = g.through.filter((q) => q.on !== key);
  return { own: d, welds: welds - d.welds.length, bolts: gone.size };
}
export function dropBolts(own, key) {
  const why = leaning(own, key); if (why.length) return { why: t('own.ed.leans', { name: nameAt(own, 'bolts.' + key), list: list(why) }) };
  return { own: { ...structuredClone(own), bolts: structuredClone(own.bolts.filter((g) => g.key !== key)) } };
}
export const dropWeld = (own, i) => ({ own: { ...structuredClone(own), welds: structuredClone(own.welds.filter((_, k) => k !== i)) } });

const next = (used, stem, from = 1) => { let n = from; while (used.has(stem + n)) n++; return stem + n; };
const keysOf = (own) => new Set(own.nums.map((n) => n.key));
const freeText = (names, name) => { let v = name.slice(0, OWN_MOST.name), i = 2; while (names.has(v)) { const end = ' (' + i++ + ')'; v = name.slice(0, OWN_MOST.name - end.length) + end; } return v; };
export function addNum(own, name, v, stem = 'num', more = {}) {
  const key = next(keysOf(own), stem), one = { key, name: freeText(new Set(own.nums.map((n) => n.name)), name), v, ...more };
  return { own: { ...structuredClone(own), nums: [...structuredClone(own.nums), one] }, key };
}
const swap = (v, key, to) => (isFormula(v) ? v.replace(new RegExp('(?<![\\p{L}\\p{N}_.])' + key + '(?![\\p{L}\\p{N}_])', 'gu'), to) : v);
/** A number as a formula can hold it: never 1e-7. */
const plain = (v) => (/e/.test(String(v)) ? v.toFixed(12).replace(/\.?0+$/, '') : String(v));
export function dropNum(own, key) {
  const n = own.nums.find((x) => x.key === key), bare = isFormula(n.v) ? '(' + n.v.slice(1) + ')' : n.v < 0 ? '(' + plain(n.v) + ')' : plain(n.v); let used = 0, long = false;
  const d = walk({ ...own, nums: own.nums.filter((x) => x !== n) }, { num: (v) => {
    const r = swap(v, key, bare); if (r === v) return v; used++; if (r === '=' + bare) return n.v; if (r.length > 120) long = true; return r;
  } });
  return long ? { why: t('own.ed.num.long', { name: n.name }) } : { own: d, n: used };
}
export function renameNum(own, key, to) {
  if (to === key) return { own };
  if (!/^[a-z][a-z0-9_]{0,23}$/.test(to) || /^m\d+$/.test(to)) return { why: t('own.ed.key.form') };
  if (keysOf(own).has(to) || ROLES[own.place].some((r) => SIZE_NAMES.includes(to.slice(r.length + 1)) && to.startsWith(r + '_')) || ['abs', 'round', 'ceil', 'floor', 'mm', 'cm', 'm', 'in', 'ft', 'inch', 'inches', 'feet', 'foot', 'constructor', 'prototype'].includes(to)) return { why: t('own.ed.key.taken', { key: to }) };
  const d = walk(own, { num: (v) => swap(v, key, to) }); d.nums.find((n) => n.key === key).key = to; return { own: d };
}

export function setAt(own, where, key, patch) {
  const d = structuredClone(own), i = d[where].findIndex((x, k) => (where === 'welds' ? k === key : x.key === key)), one = { ...d[where][i], ...structuredClone(patch) };
  for (const k of Object.keys(one)) if (one[k] === undefined) delete one[k];
  d[where][i] = one; return d;
}
export function copyPiece(own, key, name) {
  const p = own.pieces.find((x) => x.key === key), to = next(new Set(own.pieces.map((x) => x.key)), 'p'), mine = (o) => walk({ nums: [], pieces: [], bolts: [], welds: [], ...o }, { plane: (s) => (s.startsWith(key + '.') ? to + s.slice(key.length) : s) });
  const one = { ...mine({ pieces: [p] }).pieces[0], key: to, name: freeText(new Set(own.pieces.map((x) => x.name)), name || p.name) }, d = structuredClone(own);
  d.pieces.push(one); d.welds.push(...mine({ welds: own.welds.filter((w) => w.on.includes(key)) }).welds.map((w) => ({ ...w, on: w.on.map((k) => (k === key ? to : k)) })));
  return { own: d, key: to };
}
export function addPlate(own, has = () => true) {
  const beam = own.place === 'column' || own.place === 'girder', role = beam ? 'beam' : own.place === 'pair' ? 'a' : 'column', name = freeText(new Set(own.pieces.map((p) => p.name)), t('own.name.piece', { n: own.pieces.length + 1 })), key = next(new Set(own.pieces.map((x) => x.key)), 'p');
  let d = own; const num = (stem, label, v) => { const r = addNum(d, t(label, { piece: name }), v, stem, { min: 1 }); d = r.own; return '=' + r.key; };
  const thick = num('thick', 'own.num.thick', 10), side = has(role + '.yw1') ? role + '.yw1' : role + '.y1', one = { key, name, on: beam ? 'support' : role, steel: own.pieces[0]?.steel || 'A36' };
  if (beam || own.place === 'pair') Object.assign(one, { thick: '+y', long: beam ? '+z' : '+x', x: beam ? { lo: ['joint.x', 0], size: num('size', sizeKey(own.place, 'x'), 100) } : { mid: ['joint.x', 0], size: num('size', sizeKey(own.place, 'x'), 200) }, y: { lo: [side, 0], size: thick }, z: { mid: [role + '.zm', 0], size: num('size', sizeKey(own.place, 'z'), beam ? 150 : 100) } });
  else Object.assign(one, { thick: '+x', long: '+z', x: { lo: ['joint.x', 0], size: thick }, y: { mid: ['column.ym', 0], size: num('size', sizeKey(own.place, 'y'), 300) }, z: { mid: ['column.zm', 0], size: num('size', sizeKey(own.place, 'z'), 300) } });
  d = structuredClone(d); d.pieces.push(one); return { own: d, key };
}
export function addBolts(own, piece, other) {
  const p = own.pieces.find((x) => x.key === piece), key = next(new Set(own.bolts.map((x) => x.key)), 'b'), axis = p.thick[1], [a, b] = AX.filter((x) => x !== axis), like = own.bolts.find((g) => !g.open && !g.rod), what = t('own.name.bolts', { n: own.bolts.length + 1 });
  let d = own; const num = (stem, label, v, more) => { const r = addNum(d, t(label, { piece: what }), v, stem, more); d = r.own; return '=' + r.key; };
  const rows = num('rows', 'own.num.rows', 2, { whole: true, min: 1 }), step = num('step', 'own.num.step', 75, { min: 1 }), long = p.long[1] === b, one = { n: 1, step: 0 }, many = { n: rows, step };
  const g = { key, axis, a: { mid: [piece + '.' + a + 'm', 0], ...(long ? one : many) }, b: { mid: [piece + '.' + b + 'm', 0], ...(long ? many : one) }, d: like?.d ?? 20, hole: like?.hole ?? 22, grade: like?.grade || 'A325', over: 30, through: [{ on: piece }, { on: other }] };
  d = structuredClone(d); d.bolts.push(g); return { own: d, key };
}
/** Piece `key` welded to `to` (a role, another piece, or nothing): what it is on is put before it, wherever that was in the list. */
export function putOn(own, key, to) {
  const d = structuredClone(own), by = new Map(d.pieces.map((p) => [p.key, p])), p = by.get(key); if (to) p.on = to; else delete p.on;
  for (let k = to, n = 0; k && by.has(k) && n < 99; n++) { if (k === key) return { why: t('own.ed.on.circle', { a: p.name, b: by.get(to).name }) }; k = by.get(k).on; }
  const had = new Set(), out = []; for (let n = -1; out.length !== n;) { n = out.length; for (const q of d.pieces) if (!had.has(q.key) && (!q.on || !by.has(q.on) || had.has(q.on))) { had.add(q.key); out.push(q); } }
  return { own: { ...d, pieces: out } };
}
/** Where a weld goes: 'along' where its two pieces touch, or 'around': all round the one that stands on the other. */
export function weldGoes(own, i, how) {
  const d = structuredClone(own), { line, along, around, long, both, all, ...w } = d.welds[i]; if (how === 'along' && w.on.every((k) => ROLES[own.place].includes(k))) return { why: t('own.ed.weld.along.no') };
  if (how === 'along' && !d.pieces.some((p) => p.key === w.on[1])) w.on.reverse();
  d.welds[i] = { ...w, ...(how === 'around' ? { around: true } : { ...(both || around ? { both: true } : {}), along: true }) }; return { own: d };
}
export function addWeld(own, piece, other) {
  const d = structuredClone(own); d.welds.push({ on: [other, piece], kind: 'fillet', size: own.welds.find((w) => w.size)?.size ?? 6, both: true, along: true }); return { own: d };
}

/** The nearest name to one that is not there, when it is near. */
function meant(name, names) {
  const far = (a, b) => { const r = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let was = r[0]; r[0] = i; for (let j = 1; j <= b.length; j++) { const q = r[j]; r[j] = Math.min(q + 1, r[j - 1] + 1, was + (a[i - 1] === b[j - 1] ? 0 : 1)); was = q; } } return r[b.length]; };
  const best = names.map((n) => [n, far(name.toLowerCase(), n)]).sort((x, y) => x[1] - y[1])[0]; return best && best[1] <= 2 ? best[0] : null;
}
export function readFormula(text, own) {
  const s = String(text ?? '').trim(); if (!s) return { why: t('own.fix.empty') };
  if (!s.startsWith('=') && !namesIn(s).length) { const r = readNum(s); return r.ok ? { v: Math.round(r.value * 1e4) / 1e4 + 0 } : { why: /^(char|length|extra|number)$/.test(r.code) ? t('own.fix.length', { text: s.slice(0, 40) }) : t('calc.err.' + r.code, { pos: r.pos + 1, text: r.text }) }; }
  const v = '=' + s.replace(/^=\s*/, ''), names = [...own.nums.map((n) => n.key), ...ROLES[own.place].flatMap((r) => SIZE_NAMES.map((k) => r + '_' + k))], f = formulaFault(v, (n) => names.includes(n));
  if (!f) return { v };
  const near = f.code === 'name' ? meant(f.text, names) : null; return { why: formulaWords(f) + (near ? ' ' + t('own.fix.meant', { name: near }) : '') };
}

const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
/** A side as a tie to the nearest face there is, never one of the piece itself or of what follows it. */
function nearestTie(own, tried, key, axis, v, middle) {
  const later = new Set([key]); for (let n = -1; n !== later.size;) { n = later.size; for (const k of [...later]) for (const x of [...own.pieces, ...own.bolts]) if (!later.has(x.key) && follows(x, k)) later.add(x.key); }
  const others = own.pieces.filter((p) => !later.has(p.key)).flatMap((p) => ['0', '1', 'm'].map((c) => p.key + '.' + axis + c)), l = [...tried.planes[axis], ...others].filter((p) => p.endsWith('m') === middle).map((p) => [p, tried.spot(p)]).filter((p) => p[1] !== null).sort((a, b) => Math.abs(a[1] - v) - Math.abs(b[1] - v));
  return l[0] ? [l[0][0], r3(v - l[0][1])] : middle ? nearestTie(own, tried, key, axis, v, false) : null;
}
const follows = (x, k) => { let hit = false; const part = x.thick ? { pieces: [x] } : { bolts: [x] }; walk({ nums: [], pieces: [], bolts: [], welds: [], ...part }, { plane: (p) => { if (p.startsWith(k + '.')) hit = true; return p; } }); return hit; };
export function heldAs(own, tried, key, axis, how) {
  const p = own.pieces.find((x) => x.key === key), s = p[axis], got = tried.sol?.pieces.find((x) => x.d.key === key)?.box[axis]; if (!got) return null;
  const [lo, hi] = got, size = p.profile && axis !== p.long[1] ? {} : { size: s.size ?? r3(hi - lo) }, tie = (k, v) => s[k] || nearestTie(own, tried, key, axis, v, k === 'mid');
  const out = how === 'both' ? { lo: tie('lo', lo), hi: tie('hi', hi) } : { [how]: tie(how, how === 'lo' ? lo : how === 'hi' ? hi : (lo + hi) / 2), ...size };
  return Object.values(out).some((x) => x === null) ? null : out;
}
/** A plate laid another way: its thickness along another axis, its two sizes changed about, what it follows kept. */
export function layAlong(own, tried, key, axis) {
  const p = own.pieces.find((x) => x.key === key), was = p.thick[1]; if (was === axis) return { own }; const holds = own.bolts.find((g) => g.axis !== axis && g.through.some((q) => q.on === key)); if (holds) return { why: t('own.ed.lay.bolts', { name: p.name, bolts: nameAt(own, 'bolts.' + holds.key) }) };
  const span = (a) => (p[a].size !== undefined ? p[a] : heldAs(own, tried, key, a, 'mid')), a = span(was), b = span(axis); if (!a || !b) return { why: t('own.ed.how.no') };
  return { own: setAt(own, 'pieces', key, { thick: '+' + axis, long: p.long[1] === axis ? '+' + was : p.long, [was]: { ...a, size: b.size }, [axis]: { ...b, size: a.size } }) };
}
export function follow(tried, T, plane) {
  if (isFormula(T[1])) return [plane, T[1]];
  const a = tried.spot(T[0]), b = tried.spot(plane); return a === null || b === null ? [plane, T[1]] : [plane, r3(a + T[1] - b)];
}

export function unused(own) {
  const text = (o) => { const l = []; JSON.stringify(o, (_, v) => { if (isFormula(v)) l.push(...namesIn(v.slice(1))); return v; }); return l; };
  const used = new Set(text({ ...own, nums: [] })); for (let l = -1; l !== used.size;) { l = used.size; for (const n of own.nums) if (used.has(n.key)) for (const k of text(n)) used.add(k); } return own.nums.filter((n) => !used.has(n.key)).map((n) => n.key);
}
export const withoutSpare = (own, keys) => { const no = new Set(unused(own).filter((k) => keys.has(k))); return no.size ? { ...own, nums: own.nums.filter((n) => !no.has(n.key)) } : own; };
