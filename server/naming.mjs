/* SPDX-License-Identifier: Apache-2.0 */
/**
 * naming.mjs — which piece a change is about, for the pages of the server (server/web/project.js): by its mark and its place on the grids, not by the model's own numbers. Nothing here is in a
 * language: the page puts the words.
 *
 *   const N = new Names(state, { marks })       marks (true, false, or a Map that somebody has made already) and places as they are in this state; what it does not have any more is said by its profile and place
 *   N.of(list, id, x) → { list, id, type?, mark?, profile?, name?, word?, place?, n?, stages? }      x: the thing as it was, when the state has it no longer. word: a key of the language files
 *   N.called(word) → Set of 'list/#id'          every thing that goes by that mark, or by that name or number: in this state, as `of` says it
 *   describe(ops, before, N, { most, fields, left, deep }) → { list: [{ what, how: 'add' | 'del' | 'set', fields: [{ field, from, to, word? }], more? }], n }     what these ops do to a state; n: to how many things in all. most, fields, left: things, settings of one, steps looked at.
 *        deep: each setting by itself (values.mjs), and `more`: how many of them are not here.   before null: the state is not known. Then a field has `lost: true` instead of what it was
 *   between(a, b) → [{ field, from, to }]      what is other in one thing
 */
import { build } from '../app/build.js';
import { markParts } from '../app/marks.js';
import { markOpts } from '../app/mark-rules.js';
import { placeOf } from '../app/site-places.js';
import { membersOf, connKind, kindHas, endsOf, mainOf } from '../app/conn-kinds.js';
import { valueAt } from '../app/central-join.js';
import { split, listAt } from '../app/state-lists.js';
import { rcAnchor } from '../app/rc-detail.js';
import { ownerOf } from '../app/hand-welds.js';
import { middleOf as middleOfCover } from '../app/cover/cover-rec.js';
import { settings, all } from './values.mjs';

/** The list of a piece that has a mark, by the first letter of its number. */
const PART = { m: 'members', j: 'connections', s: 'stairs', w: 'plant', f: 'footings' };
const FIELDS = 6, point = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
/** A value small enough to be read in a line, or undefined. */
const small = (v) => (v === undefined || v === null ? null : typeof v === 'string' ? v.slice(0, 80) : typeof v !== 'object' ? v : Array.isArray(v) && v.length <= 6 && v.every((x) => typeof x === 'number' || typeof x === 'string') ? v : undefined);
const fieldOf = (field, a, b) => { const from = small(a), to = small(b); return from === undefined || to === undefined ? { field } : { field, from, to }; };
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
export const between = (a, b) => [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])].filter((k) => k !== 'id' && !same(a?.[k], b?.[k])).slice(0, FIELDS).map((k) => fieldOf(k, a?.[k], b?.[k]));

export class Names {
  constructor(state, { marks = true } = {}) {
    this.state = state; this.marks = new Map(); this.by = new Map((state.members || []).map((m) => [m.id, m]));
    if (marks instanceof Map) this.marks = marks; else if (marks) try { this.marks = markParts(build(state), markOpts(state)).partMark; } catch { /* without marks: by profile and place */ }
  }
  called(word) {
    const want = word.toLowerCase(), out = new Set(), nth = new Map(), is = (v) => v !== undefined && v !== null && v !== '' && String(v).toLowerCase() === want;
    for (const [id, mark] of this.marks) if (is(mark)) { const own = ownerOf(id), l = PART[own?.[0]]; if (l) out.add(l + '/#' + own); }
    for (const x of listAt(this.state, 'rc/elements') || []) { const k = (nth.get(x.kind) || 0) + 1; nth.set(x.kind, k); if (is(x.name || k)) out.add('rc/elements/#' + x.id); }
    for (const l of ['rc/loose', 'rc/placed']) for (const x of listAt(this.state, l) || []) if (is(x.mark)) out.add(l + '/#' + x.id);
    for (const l of ['footings', 'stairs', 'plant', 'genericWalls', 'masonry', 'covers', 'coverShapes', 'trimShapes']) for (const x of this.state[l] || []) if (is(x.name || x.label)) out.add(l + '/#' + x.id);
    return out;
  }
  _place(a, b) { try { return point(a) && point(b) ? placeOf(this.state, a, b).slice(0, 60) : ''; } catch { return ''; } }
  _marks(ids) { return [...new Set((ids || []).slice(0, 400).map((id) => this.marks.get(id)).filter(Boolean))]; }
  of(list, id, x = valueAt(this.state, [...list.split('/'), '#' + id])) {
    const w = { list, id: String(id ?? '') }; if (!x || typeof x !== 'object') return w;
    const put = (o) => { for (const [k, v] of Object.entries(o)) if (typeof v === 'number' ? v > 0 : v) w[k] = typeof v === 'string' ? v.slice(0, 80) : v; return w; };
    if (list === 'members') return put({ type: String(x.type || ''), mark: this.marks.get(x.id), profile: String(x.profile || ''), place: this._place(x.start, x.end) });
    if (list === 'connections') {
      const ids = [...new Set(membersOf(x))].filter(Boolean), e = endsOf(x)[0], m = this.by.get(e ? e[0] : mainOf(x)), p = m && (e ? m[e[1]] : x.type === 'baseplate' && m.start[2] > m.end[2] ? m.end : m.start);
      return put({ name: this.state.ownConns?.find((d) => d.id === x.extra?.own)?.name, word: kindHas(x, 'called') || connKind(x), mark: ids.map((k) => this.marks.get(k)).filter(Boolean).join('–'), place: p && this._place(p, p) });
    }
    if (['prodLog', 'lots', 'bundles'].includes(list)) { const M = this._marks([...x.ids || [], ...x.to || []]); return put({ name: x.name, mark: M.slice(0, 4).join(', ') + (M.length > 4 ? ' …' : '') || String(x.m || ''), n: (x.ids || x.to || []).length, ...(list === 'prodLog' && Array.isArray(x.st) ? { stages: x.st.slice(0, 10).map((s) => ({ id: String(s).slice(0, 40), name: String(this.state.prodStages?.find((q) => q.id === s)?.name || '').slice(0, 40) })) } : {}) }); }
    if (list === 'barLists') return put({ name: [x.no || '?', x.at].filter(Boolean).join(', ') });
    if (list === 'sendings') return put({ name: [x.no || '?', x.name].filter(Boolean).join(', '), n: (x.asm || []).reduce((n, r) => n + (r.ids || []).length, 0) });
    if (list === 'loads') return put({ name: x.name, n: (x.items || []).length });
    if (list === 'plateNests') return put({ name: x.name, n: (x.sheets || []).length });
    if (list === 'issues') return put({ name: [x.number || x.sheet, x.rev].filter(Boolean).join(' · ') });
    if (list === 'rc/elements') { const mine = (listAt(this.state, list) || []).filter((q) => q.kind === x.kind), k = mine.findIndex((q) => q.id === x.id), p = rcAnchor({ rc: { elements: [x], loose: [] } }, { kind: 'rc', id: x.id }); return put({ word: String(x.kind || ''), name: x.name || (k >= 0 ? String(k + 1) : ''), place: p && this._place(p, p) }); }   // called as in the window (rc-detail.js rcLabels)
    if (list === 'rc/loose') return put({ name: String(x.bar || ''), mark: String(x.mark || ''), place: point(x.pts?.[0]) && this._place(x.pts[0], x.pts.at(-1)) });
    if (list === 'rc/placed') { const p = x.set?.path || [x.frame?.o]; return put({ name: String(x.bar || ''), mark: String(x.mark || ''), place: this._place(p[0], p.at(-1)) }); }
    if ((list === 'dappedEnds' || list === 'corbels') && x.host) { const e = (listAt(this.state, 'rc/elements') || []).find((q) => q.id === x.host.el), on = e && this.of('rc/elements', e.id, e); return put({ name: String(x.name || ''), place: on?.place }); }
    if (list === 'genericWalls' || list === 'masonry') { const p = [x.a, x.b].map((q) => [...(Array.isArray(q) ? q : []), x.z0]); return put({ name: String(x.name || ''), place: this._place(p[0], p[1]) }); }
    if (list === 'covers') { const p = middleOfCover(x); return put({ name: String(x.name || x.no || ''), place: p && this._place(p, p) }); }
    const at = Number.isFinite(x.x) && Number.isFinite(x.y) ? [x.x, x.y, 0] : null, on = ['welds', 'spotWelds', 'edgeWelds', 'bolts'].includes(list) && x.on ? this._marks([x.on].flat().map((k) => String(k).split('.')[0])).join('–') : '';
    return put({ name: String(x.name || x.label || x.title || x.text || x.sheet || (list === 'phases' ? x.n : '') || ''), mark: on || (typeof x.mark === 'string' ? x.mark : ''), place: at && this._place(at, at) });
  }
}

export function describe(ops, before, N, { most = 12, fields = FIELDS, left = 4000, deep = false } = {}) {
  const by = new Map(), tell = (e, l) => { for (const f of l) if (e.fields.length < fields) e.fields.push(f); else e.more = (e.more || 0) + 1; };
  for (const op of ops) {
    if (op.o === 'g' || op.o === 'ord') continue;
    const { list: at, id, rest } = split(op.path, op.o === 'add' || op.o === 'del' ? op.id : undefined), own = [...at.split('/'), '#' + id], whole = !!id && !rest.length && op.o !== 'put', key = at + '/' + id;
    let e = by.get(key); if (!e) by.set(key, e = by.size < most ? { list: at, id, how: 'set', fields: [], x: undefined } : null); if (!e || --left < 0) continue;
    if (whole) { e.how = op.o === 'add' ? (e.how === 'del' ? 'set' : 'add') : 'del'; const had = valueAt(before, own); e.x = op.o === 'add' ? op.v : had; if (deep && e.how === 'set') tell(e, all(at, had, op.v, op.v)); continue; }
    if (deep) { tell(e, settings(op, before, e.x || valueAt(before, own))); continue; }
    if (e.fields.length >= fields) continue;
    if (op.path[0] === 'loads' && op.path[2] === 'snap') continue;   // the list a sent load keeps goes with 'sent'
    const field = rest.filter((s) => s[0] !== '#').join('.'); if (e.fields.some((f) => f.field === field)) continue;
    if (op.o !== 'put') e.fields.push({ field }); else if (before) e.fields.push(fieldOf(field, valueAt(before, op.path), op.v)); else { const to = small(op.v); e.fields.push(to === undefined ? { field } : { field, to, lost: true }); }
  }
  const list = [...by.values()].filter(Boolean).map((e) => ({ what: N.of(e.list, e.id, e.x || valueAt(before, [...e.list.split('/'), '#' + e.id])), how: e.how, fields: e.how === 'set' ? e.fields : [], ...(e.how === 'set' && e.more ? { more: e.more } : {}) }));
  return { list, n: by.size };
}
