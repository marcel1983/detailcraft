/* SPDX-License-Identifier: Apache-2.0 */
/**
 * prod-state.js — where each piece is in the shop and on site, read from the log of the model (prod-rec.js), and what may be said next. No DOM.
 *
 *   piecesOf(state, built, marks) → [piece] in the order of the lists: { id (its main part), mark, pos (its own mark, as B5/2, or its mark), print, type, profile, name (what it is), phase, length, kg, place, parts: [id], at: [x, y, z] its middle }
 *   pickedPieces(built, marks, pieces, refs) → those of the pieces that are picked: of a connection or a stair, the ones its parts are in
 *   revsOf(state) → Map(drawing number → { rev, n }): the last revision issued, and how many times; `sent` in it: Map(piece → the same, of the drawings it was sent to production with)
 *   progress(state, pieces, revs) → { by: Map(piece id → { st: Map(stage id → { d, by, note, bad: [why] }), log: [event] }), gone: [{ id, m, why, st: [stage ids] }], check: [{ p, why: [why], st: [stage ids] }] }
 *       why: { k: 'changed' | 'mark' | 'rev', was, now, no? } a stage with one is "to check": it is counted apart and never as done. gone: 'deleted' or { on: mark } when it is welded to another now
 *   replay(log) → that `by`, of a log alone (without what is in doubt)
 *   lastOf(stages, entry) → the stage farthest on of a piece, in their order, or null
 *   totals(stages, pieces, prog, keyOf) → rows { key, n, kg, st: { id: { n, kg, check } } }
 *   nextFor(pieces, prog, stage, n) → the first n of these pieces without the stage, by position or place
 *   mark(tx, ctx, ids, stages, { d, by, note }) → how many got something new · takeBack(…) · stillGood(…) · giveTo(tx, ctx, from, to, …)      ctx: { state, pieces, prog, revs }
 */
import { t } from './i18n.js';
import { plateText } from './dim-style.js';
import { placeOf } from './site-places.js';
import { shopStuds } from './studs.js';
import { boxesOf, middleOf } from './erection.js';
import { newId, putList, isDay, word, MAX } from './prod-rec.js';

const NUM = new Intl.Collator('en', { numeric: true }), KEPT = new WeakMap();
export const compare = (a, b) => NUM.compare(a, b);
export const sayPiece = (type, profile) => [t('rep.type.' + type), plateText(profile)].filter(Boolean).join(' ');

/** Which parts are in each assembly: Map(main part's id → [parts]), the main one first. */
export function assembliesOf(built, marks) {
  const by = new Map(marks.assemblies.flatMap((a) => a.ids.map((id) => [id, []])));
  for (const p of built.parts) { const l = by.get(marks.asmOf.get(p.id)); if (l) { if (p.id === marks.asmOf.get(p.id)) l.unshift(p); else l.push(p); } }
  return by;
}
export function piecesOf(state, built, marks) {
  const had = KEPT.get(marks); if (had && had.built === built && had.state === state && had.names === state.levels) return had.list;
  const members = new Map(state.members.map((m) => [m.id, m])), out = [], asm = assembliesOf(built, marks);
  for (const a of marks.assemblies) for (const id of a.ids) {
    const parts = asm.get(id), p = parts[0]; if (!p) continue;
    const m = members.get(p.member ?? p.id) || p, st = shopStuds(built, id), kg = parts.reduce((s, q) => s + q.weight, 0) + (st ? st.at.length * st.weight : 0), piece = {
      id, mark: a.mark, pos: marks.byRule?.posOf(id) || a.mark, type: p.type, profile: p.profileName, phase: p.phase || 1, length: p.curve ? p.curve.dev : p.length, kg, place: placeOf(state, m.start, m.end),
      parts: parts.map((q) => q.id), conn: p.conn || null,
      get print() { return marks.print('assembly', id); }, get at() { return middleOf(boxesOf(p)); }, get name() { return sayPiece(this.type, this.profile); },
    };
    out.push(piece);
  }
  KEPT.set(marks, { built, state, names: state.levels, list: out });
  return out;
}

export function pickedPieces(built, marks, pieces, refs) {
  const ids = new Set(), want = { member: new Set(), conn: new Set(), stair: new Set() }; for (const r of refs) want[r.kind]?.add(r.id); if (!refs.length) return [];
  for (const p of built.parts) if (want.member.has(p.member) || want.conn.has(p.conn) || want.stair.has(p.stair)) ids.add(marks.asmOf.get(p.id));
  return pieces.filter((p) => ids.has(p.id));
}

export function revsOf(state) {
  const out = new Map();
  for (const x of state.issues || []) for (const no of new Set([x.number, ...(x.covers || [])])) if (no) out.set(no, { rev: x.rev, n: (out.get(no)?.n || 0) + 1 });
  if (state.sendings?.length) {   // a piece that was sent is made by the drawings of its sending, whatever was issued later for others with its mark
    const covers = new Map((state.issues || []).map((x) => [x.sheet + '|' + x.rev, x.covers || []])); out.sent = new Map();
    for (const x of state.sendings) if (!x.void) { const by = new Map(); for (const s of x.sheets) for (const no of [s.no, ...(covers.get(s.id + '|' + s.rev) || [])]) by.set(no, { rev: s.rev, n: 1 }); for (const r of x.asm) for (const id of r.ids) out.sent.set(id, by); }
  }
  return out;
}
const revOf = (revs, p, no) => revs.sent?.get(p.id)?.get(no) || revs.get(no);
/** The drawings a piece is made by: its assembly's and those of its parts. */
export const drawingsOf = (p, marks) => ['A-' + p.mark, ...new Set(p.parts.map((id) => marks.partMark.get(id)))].filter((no) => no && no !== 'A-');

/** What is on a piece now, for an entry of the log. */
const nowOf = (p, revs, marks) => ({ m: p.mark, s: p.print, r: drawingsOf(p, marks).filter((no) => revOf(revs, p, no)).map((no) => [no, revOf(revs, p, no).rev]) });
/** What changed since `ref` was said of the piece. */
function whyNot(ref, p, revs, marks) {
  const out = [];
  if (ref.s !== p.print) out.push({ k: 'changed', was: ref.m, now: p.mark });
  if (ref.m && ref.m !== p.mark) { if (!out.length) out.push({ k: 'mark', was: ref.m, now: p.mark }); return out; }   // under another mark its drawing is another one
  const had = new Map(ref.r);
  for (const no of drawingsOf(p, marks)) { const q = revOf(revs, p, no); if (!q) continue; if (had.has(no) ? had.get(no) !== q.rev : q.n > 1) out.push({ k: 'rev', no, was: had.get(no) || '', now: q.rev }); }
  return out;
}

/** What a log says of each piece, one entry after the other: Map(piece id → { st: Map(stage → { d, by, note, ref: the entry }), log }). */
export function replay(log) {
  const by = new Map(), of = (id) => by.get(id) || by.set(id, { st: new Map(), log: [] }).get(id);
  for (const e of log || []) {
    e.ids.forEach((id, i) => {
      const q = of(id); q.log.push(e);
      if (e.k === 'on') for (const s of e.st) q.st.set(s, { d: e.d || '', by: e.by || '', note: e.note || '', ref: e });
      else if (e.k === 'off') for (const s of e.st) q.st.delete(s);
      else if (e.k === 'ok') { for (const [s, v] of q.st) q.st.set(s, { ...v, ref: e }); }
      else { const to = of(e.to[i]); to.log.push(e); for (const [s, v] of q.st) to.st.set(s, { ...v, ref: e }); q.st = new Map(); }
    });
  }
  return by;
}
export function progress(state, list, revs, marks) {
  const by = replay(state.prodLog);
  const gone = [], check = [], here = new Map(list.map((p) => [p.id, p])), onto = new Map();
  for (const p of list) for (const id of p.parts) onto.set(id, p);
  for (const [id, q] of by) {
    const p = here.get(id);
    if (!p) { if (q.st.size) { const e = [...q.st.values()].at(-1).ref, on = onto.get(id); gone.push({ id, m: e.m, s: e.s, st: [...q.st.keys()], why: on ? { on: on.pos } : 'deleted' }); } continue; }
    const why = new Map(), bad = [], seen = new Map();
    for (const [s, v] of q.st) { if (!seen.has(v.ref)) seen.set(v.ref, whyNot(v.ref, p, revs, marks)); v.bad = seen.get(v.ref); if (v.bad.length) { bad.push(s); for (const w of v.bad) why.set(JSON.stringify(w), w); } }
    if (bad.length) check.push({ p, st: bad, why: [...why.values()] });
  }
  return { by, gone, check };
}

const NONE = Object.freeze({ st: new Map(), log: [] });
export const entryOf = (prog, id) => prog.by.get(id) || NONE;
export const has = (prog, id, stage) => { const v = entryOf(prog, id).st.get(stage); return !!v && !v.bad?.length; };
export function lastOf(stages, entry) { for (let i = stages.length - 1; i >= 0; i--) if (entry.st.has(stages[i].id)) return stages[i]; return null; }

export function totals(stages, list, prog, keyOf = () => '') {
  const rows = new Map();
  for (const p of list) for (const key of [].concat(keyOf(p))) {
    const r = rows.get(key) || rows.set(key, { key, n: 0, kg: 0, st: Object.fromEntries(stages.map((s) => [s.id, { n: 0, kg: 0, check: 0 }])) }).get(key), e = entryOf(prog, p.id); r.n++; r.kg += p.kg;
    for (const s of stages) { const v = e.st.get(s.id); if (!v) continue; if (v.bad.length) r.st[s.id].check++; else { r.st[s.id].n++; r.st[s.id].kg += p.kg; } }
  }
  return [...rows.values()];
}
export const byPlace = (a, b) => compare(a.pos, b.pos) || compare(a.place, b.place) || compare(a.id, b.id);
export const nextFor = (list, prog, stage, n = Infinity) => list.filter((p) => !entryOf(prog, p.id).st.has(stage)).sort(byPlace).slice(0, n);

// ---- what is said next ----
const what = ({ d = '', by = '', note = '' } = {}) => { if (d && !isDay(d)) throw new Error(t('prod.err.day')); return { ...(d ? { d } : {}), ...(word(by, 100) ? { by: word(by, 100) } : {}), ...(word(note, 300) ? { note: word(note, 300) } : {}) }; };
/** Writes entries, pieces that are alike in one. put: [{ k, st, id, to?, now: { m, s, r } }] */
function write(tx, put, more) {
  const log = [...(tx.s.prodLog || [])], groups = new Map();
  for (const q of put) { const k = JSON.stringify([q.k, q.st, q.now]); (groups.get(k) || groups.set(k, []).get(k)).push(q); }
  for (const l of groups.values()) for (let i = 0; i < l.length; i += 5000) {
    const some = l.slice(i, i + 5000), q = some[0]; if (log.length >= MAX.log) throw new Error(t('prod.err.full', { max: MAX.log }));
    log.push({ id: newId(tx, log, 'pe'), k: q.k, st: q.st, ids: some.map((x) => x.id), ...(q.to ? { to: some.map((x) => x.to) } : {}), ...q.now, ...more });
  }
  if (put.length) tx.s.prodLog = log;
  return put.length;
}
const find = (ctx, ids) => { const by = new Map(ctx.pieces.map((p) => [p.id, p])); return ids.map((id) => by.get(id)).filter(Boolean); };
export function mark(tx, ctx, ids, stages, more) {
  const put = [];
  for (const p of find(ctx, ids)) { const e = entryOf(ctx.prog, p.id), st = stages.filter((s) => { const v = e.st.get(s); return !v || v.bad?.length; }); if (st.length) put.push({ k: 'on', st, id: p.id, now: nowOf(p, ctx.revs, ctx.marks) }); }
  return write(tx, put, what(more));
}
/** Takes stages back; also of pieces that are gone (what they were is kept as it was said). */
export function takeBack(tx, ctx, ids, stages, more) {
  const put = [], here = new Map(ctx.pieces.map((p) => [p.id, p]));
  for (const id of ids) { const e = entryOf(ctx.prog, id), st = stages.filter((s) => e.st.has(s)), p = here.get(id); if (!st.length) continue; const ref = e.st.get(st[0]).ref; put.push({ k: 'off', st, id, now: p ? nowOf(p, ctx.revs, ctx.marks) : { m: ref.m, s: ref.s, r: ref.r } }); }
  return write(tx, put, what(more));
}
export const stillGood = (tx, ctx, ids, more) => write(tx, find(ctx, ids).filter((p) => entryOf(ctx.prog, p.id).st.size).map((p) => ({ k: 'ok', st: [], id: p.id, now: nowOf(p, ctx.revs, ctx.marks) })), what(more));
/** The pieces the steel made for `from` can be: what it was then, and nothing done of them yet. */
export function heirs(ctx, from) {
  const e = entryOf(ctx.prog, from), prints = new Set([...e.st.values()].map((v) => v.ref.s)); if (prints.size !== 1) return [];
  return ctx.pieces.filter((p) => p.id !== from && prints.has(p.print) && !entryOf(ctx.prog, p.id).st.size).sort(byPlace);
}
export function giveTo(tx, ctx, pairs, more) {
  const put = [], used = new Set();
  for (const [from, to] of pairs) { const p = heirs(ctx, from).find((q) => q.id === to); if (!p || used.has(to)) throw new Error(t('prod.err.give')); used.add(to); put.push({ k: 'to', st: [], id: from, to, now: nowOf(p, ctx.revs, ctx.marks) }); }
  return write(tx, put, what(more));
}
