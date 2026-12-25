/* SPDX-License-Identifier: Apache-2.0 */
/**
 * last-word.mjs — who had the last word on each thing of a project, from one edit on (server/): for changes that are taken back (take-back.mjs). A value says nothing of who put it: somebody else may have set
 * the very same one, or have set another and then this one again. So it goes by the edits, and what another person said last is never written over without a question. Nothing here writes.
 *
 *   const W = new LastWord(edits, S, start)     edits: [{ q, u, by, undoes, ops }] one after another, `ops` with the lists that are sent whole told record by record (o: 'rec'); S: a Set of the numbers of those chosen; start: the state before
 *   W.held(op) → null or [{ by, u, q, o, key }]      an op that would take this back: the others whose word it would write over. Of a thing that is taken out: everybody who worked on it since it was made
 *   W.later() → Map key → { by, path, gone }         what of the chosen edits somebody else wrote over since. gone: it was deleted
 *   W.made        Map 'members/#m1' → { by, q, own }     what was made since `start` and is a new thing. own: by one of the edits chosen
 *   W.others(key) → names     who else said something of this thing      W.told(prefix)     did anybody else, of what begins so
 *   W.rank(key)   a number: the thing somebody else wrote last comes before one of the chosen edits, and the newer before the older
 *   W.kin(list, name) → { names: Set, line }          grid lines, levels, profiles and saved mats are known by their name, and a new name is a thing deleted and another one made. names: all that went with it in one edit;
 *        line: { now, by, own } what became of the thing that had this name first. now: the name it has, or null when it was deleted
 *
 * A change that was itself taken back counts no more, and the edit that did it is nobody's word: what was there before it is there again, and so is who said it.
 */
import { INNER, fieldOf, listAt, split } from '../app/state-lists.js';

/** Lists whose things are known by a name a person can change, and the field that says where they are. */
export const NAMED = new Map([...Object.keys(INNER).filter((k) => INNER[k] !== 'id'), 'profiles'].map((k) => [k, k === 'levels' ? 'z' : k.startsWith('grids/') ? 'at' : '']));
export const pathOf = (op) => (op.o === 'add' || op.o === 'del' || op.o === 'rec' ? [...op.path, '#' + op.id] : op.path);
const under = (a, b) => a.startsWith(b + '/'), related = (a, b) => a === b || under(a, b) || under(b, a);
/** [[1, 3], [7, 7]] ↔ the numbers 1, 2, 3 and 7. */
export const ranges = (list) => { const out = []; for (const n of [...list].sort((a, b) => a - b)) if (out.length && n === out.at(-1)[1] + 1) out.at(-1)[1] = n; else out.push([n, n]); return out; };
export const inRanges = (l) => { const out = new Set(); for (const r of Array.isArray(l) ? l : []) if (Array.isArray(r) && Number.isSafeInteger(r[0]) && Number.isSafeInteger(r[1]) && r[1] - r[0] < 200000) for (let n = r[0]; n <= r[1]; n++) out.add(n); return out; };
const NONE = Object.freeze([]), HEADS = new Set([...NAMED.keys()].map((k) => k.split('/')[0]));

export class LastWord {
  constructor(edits, S, start) {
    this.by = new Map(); this.made = new Map(); this.was = new Set(); this.own = new Map(); this.lines = new Map([...NAMED.keys()].map((k) => [k, { now: new Map(), first: new Map(), group: new Map() }])); this.at = new Map();
    for (const [list, f] of NAMED) this.at.set(list, new Map((listAt(start, list) || []).map((x) => [String(x[fieldOf(list.split('/'))]), f ? x[f] : null])));
    for (const e of edits) { const w = { q: e.q, u: e.u, by: e.by, own: S.has(e.q), undoes: !S.has(e.q) && e.undoes ? inRanges(e.undoes.qs) : null }; this._names(e.ops || [], w); for (const op of e.ops || []) if (op.path && op.o !== 'ord') this._put(op, w); }
  }
  _put(op, w) {
    const path = pathOf(op), key = path.join('/'), at = split(path), thing = at.id ? at.list + '/#' + at.id : path[0], x = { ...w, o: op.o, key };
    if (at.id && !at.rest.length) { if (op.o === 'del') { if (!this.made.delete(thing)) this.was.add(thing); } else if (op.o === 'add' && !w.undoes && !this.was.has(thing)) this.made.set(thing, { by: w.by, q: w.q, own: w.own }); }
    if (w.own && !this.own.has(key)) this.own.set(key, path);
    const l = this.by.get(thing); if (l) l.push(x); else this.by.set(thing, [x]);
  }
  /** The words that count on a thing, the newest first: without those that were taken back. `own` ones are all here, `off` says which count no more. */
  _of(thing) {
    const had = (this._real ||= new Map()).get(thing); if (had) return had;
    const quiet = [], out = []; for (const x of [...this.by.get(thing) || NONE].reverse()) { const off = quiet.some((y) => y.undoes.has(x.q) && related(x.key, y.key)); if (x.undoes) { if (!off) quiet.push(x); } else if (x.own || !off) out.push({ ...x, off }); }
    this._real.set(thing, out); return out;
  }
  /** Those said of this path, of what it lies in and of what lies in it. */
  _on(path) {
    const at = split(path), key = path.join('/'), l = this._of(at.id ? at.list + '/#' + at.id : path[0]).filter((x) => related(x.key, key)); if (!at.id) return l;
    const whole = this._of(path[0]).filter((x) => under(key, x.key)); return whole.length ? [...whole, ...l].sort((a, b) => b.q - a.q) : l;
  }
  held(op) {
    const path = pathOf(op), key = path.join('/'), l = this._on(path);
    if (op.o === 'del') {   // what the others did in a thing goes with it
      const made = l.filter((x) => x.own && x.key === key && x.o === 'add'), from = made.at(-1)?.q ?? -1, to = made[0]?.q ?? -1, out = l.filter((x) => !x.own && x.q > from && !(x.o === 'del' && x.key === key && x.q < to)); return out.length ? out : null;
    }
    const other = l.find((x) => !x.own), mine = l.find((x) => x.own); return other && (!mine || other.q > mine.q) ? [other] : null;
  }
  later() {
    const out = new Map();
    for (const [key, path] of this.own) {
      const l = this._on(path).filter((x) => !under(x.key, key)), other = l.find((x) => !x.own), mine = l.find((x) => x.own); if (!other || other.q < mine.q) continue;
      if (other.key === key || !path.some((s) => s[0] === '#')) out.set(key, { by: other.by, path, gone: other.o === 'del' }); else out.set(other.key, { by: other.by, path: path.slice(0, other.key.split('/').length), gone: other.o === 'del' });
    }
    return out;
  }
  others(key) { return [...new Set(this._of(key).filter((x) => !x.own).map((x) => x.by))]; }
  /** Did somebody else say something in it that counts? */
  told(prefix) { const top = prefix.split('/')[0]; for (const thing of this.by.keys()) if ((thing === top || thing.startsWith(prefix)) && this._of(thing).some((x) => !x.own && x.key.startsWith(prefix))) return true; return false; }
  rank(key) { const l = this._of(key), o = l.find((x) => !x.own); return o ? 1e12 + o.q : l[0]?.q || 0; }

  // ---- names ----
  _names(all, w) {
    const ops = all.filter((op) => op.path && HEADS.has(op.path[0])); if (!ops.length) return;
    for (const [list, f] of NAMED) {
      const mine = ops.filter((op) => op.path.join('/') === list && (op.o === 'add' || op.o === 'del')), L = this.lines.get(list), at = this.at.get(list);
      if (mine.length) {
        const gone = mine.filter((op) => op.o === 'del' && !mine.some((x) => x.o === 'add' && x.id === op.id)).map((op) => String(op.id)), fresh = mine.filter((op) => op.o === 'add').map((op) => [String(op.id), f ? op.v?.[f] : null]).filter(([id]) => !mine.some((x) => x.o === 'del' && x.id === id)), pair = new Map();
        for (const n of gone) { const i = f ? fresh.findIndex(([m, z]) => ![...pair.values()].includes(m) && Math.abs(z - at.get(n)) < 0.5) : -1; if (i >= 0) pair.set(n, fresh[i][0]); }
        const left = gone.filter((n) => !pair.has(n)), free = fresh.map(([m]) => m).filter((m) => ![...pair.values()].includes(m)); if (left.length === free.length) left.forEach((n, i) => pair.set(n, free[i]));
        const lines = gone.map((n) => { const x = L.now.get(n) || { was: n }; L.now.delete(n); if (!L.first.has(n)) L.first.set(n, x); return [n, x]; });
        for (const [n, x] of lines) { x.now = pair.get(n) ?? null; x.last = n; if (!w.undoes) { x.by = w.by; x.own = w.own; } if (x.now !== null) { L.now.set(x.now, x); if (!L.first.has(x.now)) L.first.set(x.now, x); } }
        for (const [m] of fresh) if (!L.now.has(m)) { const x = L.first.get(m); if (x && x.now === null && x.last === m) { x.now = m; L.now.set(m, x); } }   // the same one again
        if (gone.length && fresh.length) this._together(L.group, ops.filter((op) => { const s = split(pathOf(op)); return s.list === list && s.id; }).map((op) => split(pathOf(op)).id));
        for (const n of gone) at.delete(n); for (const [m, z] of fresh) at.set(m, z);
      }
      if (f) for (const op of ops) if (op.o === 'put' && op.path.at(-1) === f) { const s = split(op.path); if (s.list === list && s.id) at.set(s.id, op.v); }
    }
  }
  _together(group, ids) { const all = new Set(ids); for (const n of ids) for (const m of group.get(n) || NONE) all.add(m); for (const n of all) group.set(n, all); }
  kin(list, name) { const L = this.lines.get(list), names = L?.group.get(name); return names ? { names, line: L.first.get(name) || null } : null; }
}
