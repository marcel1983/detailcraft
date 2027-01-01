/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cmp-renumber.js — two copies of one model that gave the same number to different new things: which ones, and a copy with other numbers for its own, everywhere it names them. No DOM.
 *
 * The number is the model's own (m12, j13, pe-14), which nobody sees; marks and names people gave are left as they are.
 *
 *   sameNumbers(base, mine, theirs, { skip, older }) → { other: [{ id, list, x, y }], unsure: [{ … }] }     things new in both with one number and not the same: x of mine, y of theirs
 *        other: two different things, so both stay and one needs another number      unsure: at the same place (or the same joint of the same pieces): one thing that both made, or two; parts: its holes and cuts, which go with it
 *        skip: lists the base says nothing of (cmp-merge.js, a start that is a kept version)      older: the base is older than the day the copies went apart: only what is clearly another thing
 *   renumber(state, map, { build }) → the state with those ids changed (Map old → new): the things, and every joint, weld, welded part, form, note, cut, changed drawing or dimension, kept mark, issue, entry of
 *        the shop, lot, bundle, load, nesting, clash and issue with others that names them. The state given stays as it is. build: for the IFC numbers in issues with others
 *   apart(base, mine, theirs, ids, fresh, options) → { state, map }     mine, with those and what hangs on them renumbered
 *   numbersOf(state) → Set of all its ids      isNumber(id)
 */
import { membersOf } from './conn-kinds.js';
import { memberCost } from './cmp-match.js';
import { clashId } from './clash-book.js';
import { guidFor, guidSeed } from './ifc.js';

const NUM = /^[a-z]{1,4}-?\d{1,16}$/, TOKEN = /(?<![A-Za-z0-9_.-])[a-z]{1,4}-?\d{1,16}(?![A-Za-z0-9_])/g;
export const isNumber = (id) => typeof id === 'string' && NUM.test(id);
/** What people wrote, and marks: a note that says "see m12" is not the piece m12. */
const SAID = new Set(['name', 'text', 'label', 'title', 'note', 'notes', 'by', 'mark', 'was', 'names', 'number', 'covers', 'an', 'bn', 'material', 'profile', 'bar', 'grade', 'driver', 'truck', 'hash', 'copy', 'file', 'why', 'no', 'sig', 'lang', 'uid']);
/** The same where a record keeps its marks under one letter. */
const SHORT = new Set(['m', 'n', 's', 'd']), MARKED = new Set(['prodLog', 'lots', 'bundles', 'loads', 'plateNests', 'keptMarks', 'issues', 'sendings']);
const SHEET = new Set(['sheet', 'on']), BY_SHEET = new Set(['annots', 'sheetEdits', 'sheetOpts', 'userViews', 'dimEdits', 'issues', 'sendings']);
/** What has no numbers of the model's in it. Own connections and templates have numbers of their own inside; what a list of bars says is on paper. */
const PLAIN = new Set(['grids', 'levels', 'gridLevels', 'phases', 'profiles', 'numbering', 'sheetSetup', 'prodStages', 'topics', 'clashBook']), OUTER = new Set(['ownConns', 'reportFormats', 'barLists', 'connTemplates', 'versions', 'pictures', 'backgrounds', 'refModels', 'pointClouds']), RULES = 'connRules';   // of the rules only the numbers they have and those of the templates and own connections they name: the rest is words
/** Of grids, generic walls, walls of block or brick, surfaces of sheets, planes, views, notes, hand welds and welds along an edge: nothing in a piece or a joint names them, and there the same word may be a part of a connection. */
const LOOSE = /^[aceilpvnyq]\d/, STEEL = new Set(['members', 'connections', 'footings', 'stairs', 'plant', 'gens', 'bolts', 'rc']);

/** Every thing with a number: id → { list, x }; a list inside a thing is said with it ('members/#m1/holes'). */
function things(state) {
  const out = new Map(), put = (l, at) => { if (Array.isArray(l)) for (const x of l) if (isNumber(x?.id) && !out.has(x.id)) out.set(x.id, { list: at, x }); };
  for (const k of Object.keys(state)) if (!PLAIN.has(k)) put(state[k], k);
  put(state.connRules?.rules, 'connRules/rules'); put(state.rc?.elements, 'rc/elements'); put(state.rc?.loose, 'rc/loose'); put(state.rc?.placed, 'rc/placed');
  for (const m of state.members || []) for (const k of ['holes', 'cuts', 'preps']) put(m[k], 'members/#' + m.id + '/' + k);
  for (const n of state.plateNests || []) put(n.sheets, 'plateNests/#' + n.id + '/sheets'); return out;
}
export const numbersOf = (state) => new Set(things(state).keys());

const flat = (x) => JSON.stringify(x, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v)), same = (a, b) => a === b || flat(a) === flat(b);
const point = (x) => { const p = Array.isArray(x.at) ? x.at : Array.isArray(x.pos) ? x.pos : Array.isArray(x.a) ? x.a : Number.isFinite(x.x) ? [x.x, x.y, x.z ?? x.z0 ?? x.top] : null; return p && p.map((v) => Number(v) || 0); };
/** A number drawn at random when a file was opened (history/ids.js): nobody else has it, so it is one thing. The small ones, of older programs and of sessions, may be two. */
export const sure = (id) => Number(/\d+$/.exec(id)?.[0] || 0) > 1e11;
const near = (a, b) => { const p = point(a), q = point(b); return !!p && !!q && p.length === q.length && p.every((v, i) => Math.abs(v - q[i]) <= 20); };

export function sameNumbers(base, mine, theirs, { skip = null, older = false } = {}) {
  const B = things(base), M = things(mine), T = things(theirs), other = [], unsure = [], moved = new Set(), asked = new Map(), joints = [], twins = [];
  for (const [id, a] of M) {
    if (B.has(id) || !T.has(id)) continue; const b = T.get(id), top = a.list.split('/')[0]; if (skip?.has(top)) continue;
    const parent = /\/#([^/]+)\//.exec(a.list)?.[1], whole = parent && !moved.has(parent) && !asked.has(parent);   // a hole of a new piece goes with the piece
    if (whole && !B.has(parent) && T.has(parent) && a.list === b.list) continue;
    if (whole && a.list === b.list) { if (!same(a.x, b.x)) (near(a.x, b.x) ? unsure : other).push({ id, list: a.list, x: a.x, y: b.x }); continue; }
    if (whole) { other.push({ id, list: a.list, x: a.x, y: b.x }); continue; }
    if (!parent && a.list === b.list && same(a.x, b.x)) { if (a.list === 'connections') joints.push([id, a, b, true]); else twins.push([id, a, b]); continue; }
    const q = { id, list: a.list, x: a.x, y: b.x };
    if (a.list === 'connRules/rules') { other.push(q); moved.add(id); continue; }   // two people's first rules: nothing on them says that they are one
    if (parent) { if (moved.has(parent)) { other.push(q); moved.add(id); } else if (a.list !== b.list) { other.push(q); moved.add(id); } else asked.get(parent).parts.push(id); continue; }
    if (a.list !== b.list) { other.push(q); moved.add(id); continue; }
    if (a.list === 'connections') { joints.push([id, a, b, false]); continue; }
    const one = a.list === 'members' ? (older ? a.x.type === b.x.type && a.x.profile === b.x.profile : false) || memberCost(a.x, b.x)[0] < 20 : a.x.kind === b.x.kind && a.x.type === b.x.type && near(a.x, b.x);
    if (one || sure(id) || (older && a.list !== 'members')) { q.parts = []; asked.set(id, q); unsure.push(q); } else { other.push(q); moved.add(id); }
  }
  // a joint is the same one only when it holds the same pieces: two that read alike may hold two different beams with one number
  for (const [id, a, b, alike] of joints) { const p = [...new Set(membersOf(a.x))], r = new Set(membersOf(b.x)), one = p.length === r.size && p.every((m) => r.has(m) && !moved.has(m)); if (one && alike) continue; const q = { id, list: a.list, x: a.x, y: b.x }; if ((one && a.x.type === b.x.type) || (sure(id) && !p.some((m) => moved.has(m))) || (older && p.some((m) => r.has(m) && !moved.has(m)))) unsure.push(q); else { other.push(q); moved.add(id); } }
  // a note or a weld that reads alike in both is about another piece, when its piece is another one
  if (moved.size) for (const [id, a, b] of twins) if ((JSON.stringify(a.x).match(TOKEN) || []).some((q) => moved.has(q)) && (a.list !== 'members' || moved.has(a.x.attach))) other.push({ id, list: a.list, x: a.x, y: b.x });
  return { other, unsure };
}

/** The copy with other numbers for these things of it, and for whatever then turns out to be another thing too (a joint that read alike on two beams that are two now). fresh(id) → a number nobody has. */
export function apart(base, mine, theirs, ids, fresh, { build = null, skip = null, older = false } = {}) {
  const map = new Map(); let state = mine, next = ids;
  for (let i = 0; next.length && i < 4; i++) { for (const id of next) if (!map.has(id)) map.set(id, fresh(id)); state = renumber(mine, map, { build }); next = sameNumbers(base, state, theirs, { skip, older }).other.map((q) => q.id).filter((id) => !map.has(id)); }
  return { state, map };
}

const movedRules = (rec, map) => { const to = (id) => map.get(id) || id; return { ...rec, rules: rec.rules.map((r) => ({ ...r, id: to(r.id), put: { ...r.put, ...(r.put.tpl ? { tpl: r.put.tpl.map(to) } : {}), ...(r.put.own ? { own: to(r.put.own) } : {}) } })), ...(rec.from ? { from: { ...rec.from, was: Object.fromEntries(Object.entries(rec.from.was || {}).map(([k, v]) => [to(k), v])) } } : {}) }; };
export function renumber(state, map, { build = null } = {}) {
  if (!map.size) return state;
  let steel = false; const one = (s) => (steel && LOOSE.test(s) ? s : map.get(s) || s), all = (s) => (/\s/.test(s) || s.length > 4000 ? s : s.replace(TOKEN, one)), lines = new Set([...(state.grids?.x || []), ...(state.grids?.y || [])].map((g) => String(g.label)));
  // a sheet is named by a mark ('assembly:B1', 'part:p12') or by what it shows ('elevation:a12', 'nesting:pn-3'); '~m47' is the piece it is about
  const sheet = (s) => { const i = s.indexOf('|'), head = (i < 0 ? s : s.slice(0, i)).replace(/~([a-z]{1,4}-?\d+)/g, (_, id) => '~' + one(id)).replace(/^((?:approval:)?(?:elevation|stair|nesting|shipping|gen|loose|view|plant):)([a-z]{1,4}-?\d+)/, (w, k, id) => (lines.has(id) ? w : k + one(id))); return i < 0 ? head : head + '|' + s.slice(i + 1).split('|').map(all).join('|'); };
  const walk = (v, key, top) => {
    if (typeof v === 'string') return SAID.has(key) || (SHORT.has(key) && MARKED.has(top)) ? v : SHEET.has(key) && BY_SHEET.has(top) || (key === 'id' && BY_SHEET.has(top) && /[:|]/.test(v)) ? sheet(v) : key === 'id' && top === 'keptMarks' ? v : all(v);
    if (Array.isArray(v)) return SAID.has(key) ? v : v.map((x) => walk(x, key, top));
    if (v && typeof v === 'object') { if (key === 'fields' || key === 'values') return v; const o = {}; for (const k of Object.keys(v)) o[/[a-z]\d/.test(k) || /-\d/.test(k) ? all(k) : k] = walk(v[k], k, top); return o; }
    return v;
  };
  const out = {};
  for (const k of Object.keys(state)) { const v = state[k]; steel = STEEL.has(k); out[k] = !v || typeof v !== 'object' || PLAIN.has(k) ? v : k === RULES ? movedRules(v, map) : OUTER.has(k) ? v.map((x) => (map.has(x.id) ? { ...x, id: map.get(x.id) } : x)) : walk(v, '', k); }
  steel = false; if (out.connections) out.connections = out.connections.map((c) => (c.by && map.has(c.by.r) ? { ...c, by: { ...c.by, r: map.get(c.by.r) } } : c));   // the rule that made it
  if (state.clashBook) { const piece = (s) => String(s).replace(/^(part|footing|rccorbel|rcbar|rc|hand|bar|bolt|loose|stair|gwall|masonry|host:)?([a-z]{1,4}-?\d+)(?![A-Za-z0-9_])/, (_, k = '', id) => k + one(id)); out.clashBook = state.clashBook.map((x) => { const a = piece(x.a), b = piece(x.b); return a === x.a && b === x.b ? x : { ...x, a, b, id: clashId(x.rule, a, b) }; }); }
  if (build && state.topics?.some((q) => /[0-3][0-9A-Za-z_$]{21}/.test(JSON.stringify(q.views || '')))) {   // their pieces are said by the numbers they have in an IFC file
    const seed = guidSeed(state), to = new Map(), put = (kind, id) => { const now = all(id); if (now !== id) to.set(guidFor(seed + kind + id), guidFor(seed + kind + now)); }; try { for (const p of build(state).parts) { put('part', p.id); put('asm', p.id); } } catch { /* nothing to go by */ }
    for (const f of state.footings || []) put('footing', f.id); for (const e of state.rc?.elements || []) put('rc', e.id);
    const swap = (v) => (typeof v === 'string' ? to.get(v) || v : Array.isArray(v) ? v.map(swap) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, swap(x)])) : v); if (to.size) out.topics = state.topics.map((q) => (q.views ? { ...q, views: swap(q.views) } : q));
  }
  return out;
}
