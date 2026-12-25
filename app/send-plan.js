/* SPDX-License-Identifier: Apache-2.0 */
/**
 * send-plan.js — sending pieces to production (send-rec.js): all of it worked out and shown before anything is written, then written as one edit. No DOM.
 *
 *   planSend(w, o) → a promise of the plan. Nothing of the model is touched.
 *     w = { state, built, marks, pieces (prod-state.js piecesOf), issueCopies, refFiles, may(right)? (on the shop's server: central-rights.js), make: { drawings(state, marks), shop(state, marks) → sets as the windows make them, lists(part) → workbook sheets, nc(part) → { files, notes } }, stem }
 *     o = { ids: assemblies (main part ids), name, at, by, note, eq, id: the sending whose revision this is, clock: [y, m, d, h, mi, s], stage: mark them as issued to the shop }
 *     plan = { why: words, when it cannot be done, or '' · rec: the sending · already: how many of ids were sent before · waiting: how many wait in the open revision of another sending · empty: a revision with no piece left: it says to the shop that they are all cancelled · pieces, kg · asm, part: [{ m, name, n }]
 *       moves: [{ of, from, to, n, issued }] equal pieces that stay and get another mark · others: the same of any other mark (there should be none)
 *       issue: [{ number, rev }] sheets that are issued · same: how many go as they were issued · again: [{ number, rev }] sheets of others that will have to be issued again
 *       joints: [{ id, went, stay }] · notes: sheet numbers · bare: marks without a drawing · nc: how many files · ncNotes · hard: [words] · near · chars
 *       diff: of a revision (changesOf) · and what putPlan needs }
 *   putPlan(tx, plan, room) → the sending; to be called in one edit of a model that has not changed since. storePlan(model, plan) before it: its files and copies
 *   openRevision(state, id, { ids, add, at, by, why }) · closeRevision(state, id) · voidSending(state, id, { at, by, why }) → the new list of sendings
 *   changesOf(state, x, w) → { gone, added, changed: [{ id, m, now }], same }: a sending in revision against what the model has now; same: nothing differs, so it may be closed
 *   withoutSendings(state, built, marks) → for a program from before the sendings
 *   doneOf(state, prog, x) → [{ stage, n }] what the shop had done with its pieces, beyond having got the drawings
 */
import { markParts, markFootings } from './marks.js';
import { markOpts } from './mark-rules.js';
import { tried, issuedState } from './model.js';
import { keptFrom } from './kept-marks.js';
import { planIssue, sheetStatus } from './issues.js';
import { nextRev } from './issuelog/history.js';
import { makeCopies, COPIES_ROOM } from './issue-copies.js';
import { rehome, sheetOf } from './sheet-anchor.js';
import { heldMarks } from './sheet-gen-ui.js';
import { sheetRows, sameNow } from './sent-marks.js';
import { partOf, boltHomes, sheetsOfPart, asmMarkOf } from './prod-part.js';
import { piecesOf, revsOf, progress, mark as markStage, entryOf } from './prod-state.js';
import { stagesOf } from './prod-rec.js';
import { membersOf, kindAsk } from './conn-kinds.js';
import { packParcel, clockNow } from './send-files.js';
import { cleanSending, printsOf, frozenIds, putSendings, nextNo, freshId, live, roomFor, partCount, saySending } from './send-rec.js';
import { t } from './i18n.js';

/** The marks of a state whose steel is `built`. */
export function marksOf(state, built, pits = null) {
  const o = markOpts(state), marks = markParts(built, o); marks.footingPits = pits || undefined; marks.footingMark = markFootings(state.footings, { ...o, pits: marks.footingPits });
  return marks;
}
const rowsOf = (ids, map, marks, kind, order) => {
  const by = new Map(); for (const id of ids) { const m = map.get(id); if (m) (by.get(m) || by.set(m, []).get(m)).push(id); }
  const no = kind === 'assembly' && marks.byRule?.no, prints = (l) => { const o = l.map((id) => marks.print(kind, id)); return o.some((s) => s !== o[0]) ? { o } : {}; };
  return [...by].sort((a, b) => order.get(a[0]) - order.get(b[0])).map(([m, l]) => ({ m, s: marks.print(kind, l[0]), ids: l, ...(no ? { n: l.map((id) => no.get(id)) } : {}), ...(marks.byRule ? prints(l) : {}) }));
};
function body(built, marks, ids) {
  const want = new Set(ids), order = (l) => new Map(l.map((r, i) => [r.mark, i]));
  return { asm: rowsOf(ids, marks.asmMark, marks, 'assembly', order(marks.assemblies)), part: rowsOf(built.parts.filter((p) => want.has(marks.asmOf.get(p.id))).map((p) => p.id), marks.partMark, marks, 'shop', order(marks.parts)) };
}
const pick = (marks, asm, part) => ({ ...marks, assemblies: marks.assemblies.filter((r) => asm.has(r.mark)), parts: marks.parts.filter((r) => part.has(r.mark)) });
const idsOf = (x) => x.asm.flatMap((r) => r.ids), wordsOf = (e) => String(e?.message || e);

export async function planSend(w, o) {
  const { state, built, marks } = w, was = o.id ? (state.sendings || []).find((x) => x.id === o.id) : null, held = new Set(), waits = new Set(), here = new Set(w.pieces.map((p) => p.id));
  for (const x of live(state)) if (x !== was) { for (const r of x.asm) for (const id of r.ids) held.add(id); for (const id of x.open?.add || []) waits.add(id); }   // what was added to an open revision goes with it, and has its mark
  const asked = was ? [...idsOf(was), ...(was.open?.add || [])] : [...o.ids], want0 = new Set(asked), ids = w.pieces.map((p) => p.id).filter((id) => want0.has(id) && !held.has(id) && !waits.has(id)), empty = !!was && !ids.length && idsOf(was).length > 0, out = { why: '', empty, already: asked.filter((id) => held.has(id)).length, waiting: asked.filter((id) => waits.has(id) && !held.has(id) && here.has(id)).length, state, ids, was };
  const no = (why) => ({ ...out, why });
  if (o.id && !was?.open) return no(t('send.err.not-open'));
  if (!ids.length && !empty) return no(t(out.waiting ? 'send.err.waiting' : out.already ? 'send.err.all-sent' : 'send.err.none'));
  if (!o.at) return no(t('send.err.date'));

  // the marks: what goes keeps its own; what is equal and stays gets others, that hold from now on; nobody else's may move
  const first = body(built, marks, ids), base = was ? { ...was } : { id: freshId(state.sendings), no: nextNo(state.sendings), name: o.name || '', eq: o.eq || 0 };
  const rec = (b, more = {}) => { const { open, bad, ...old } = base, c = cleanSending({ ...old, ...b, rev: was ? nextRev(was.rev || 'A') : 'A', at: o.at, by: o.by, note: o.note, sheets: [], file: '', ...(was ? { past: [...(was.past || []), { rev: was.rev, at: was.at, by: was.by, note: was.note, kg: was.kg, asm: was.asm, part: was.part, sheets: was.sheets, file: was.file, why: was.open.why }] } : {}), ...more }); return { id: base.id, ...c.rec }; };
  const list = (r) => [...(state.sendings || []).filter((x) => x.id !== r.id), r];
  let mine = rec(first), kept = heldMarks(state, marks);
  const leave = (k) => tried(state, (tx, s) => { if (k.length) tx.keepMarks(k); putSendings(tx, list(mine)); rehome(tx, s, { marks, built, after: () => ({ built, marks: marksOf(s, built, marks.footingPits) }) }); });
  const names = (l) => new Set(l.map((r) => r.m)), sentAsm = names(first.asm), sentPart = names(first.part), want = new Set(ids), sentParts = new Set(first.part.flatMap((r) => r.ids));
  const movedOf = (now) => { const by = new Map(); for (const [of, a, b, own] of [['asm', marks.asmMark, now.asmMark, want], ['part', marks.partMark, now.partMark, sentParts]]) for (const [id, m] of a) if (b.get(id) !== m) { const to = b.get(id), k = of + '|' + m + '|' + to, q = by.get(k) || by.set(k, { of, from: m, to, n: 0, own: false }).get(k); q.n++; if (own.has(id)) q.own = true; } return [...by.values()]; };
  const due = (q) => !q.own && (q.of === 'asm' ? sentAsm : sentPart).has(q.from);
  let s2 = leave(kept), m2 = marksOf(s2, built, marks.footingPits), moved = movedOf(m2), stray = moved.filter((q) => !due(q) && !q.own);
  if (stray.length) { const of = (k) => new Set(stray.filter((q) => q.of === k).map((q) => q.from)); kept = [...kept, ...keptFrom(pick(marks, of('asm'), of('part')), [])]; s2 = leave(kept); m2 = marksOf(s2, built, marks.footingPits); moved = movedOf(m2); }
  const fresh = moved.filter(due); if (fresh.length) { const of = (k) => new Set(fresh.filter((q) => q.of === k).map((q) => q.to)); kept = [...kept, ...keptFrom(pick(m2, of('asm'), of('part')), [])]; s2 = leave(kept); m2 = marksOf(s2, built, marks.footingPits); moved = movedOf(m2); }
  const kg = w.pieces.reduce((n, p) => n + (want.has(p.id) ? p.kg || 0 : 0), 0), now = body(built, m2, ids); mine = rec({ ...now, kg: Math.round(kg * 1000) / 1000 });
  if (moved.some((q) => q.own)) return no(t('send.err.marks', { list: moved.filter((q) => q.own).map((q) => q.from + ' → ' + q.to).join(', ') }));
  s2 = leave(kept); m2 = marksOf(s2, built, marks.footingPits);
  const taken = takenBy(state, mine, was, m2); if (taken) return no(t('send.err.taken', taken));   // whatever led to it: one mark never goes out for other pieces too
  const issuedMarks = new Set(state.issues?.length ? (state.keptMarks || []).map((k) => k.id) : []);
  out.moves = moved.filter(due).map((q) => ({ ...q, issued: issuedMarks.has(q.of + ':' + q.from) })); out.others = moved.filter((q) => !due(q));

  // the sheets, drawn with the sending in the model
  const only = (s, m) => sheetRows(s, m, mine.id), draw = (s, m) => [w.make.drawings(s, m), w.make.shop(s, m)], homes = boltHomes(state, built, w.pieces);
  const part = partOf({ state: s2, built, marks: m2 }, ids, homes), sets = draw(s2, only(s2, m2)), of = (z) => sheetsOfPart(part, z[0].sheets, z[1].sheets), goes = of(sets), all = [...sets[0].sheets, ...sets[1].sheets], status = sheetStatus(all, s2.issues), plain = new Map(sets.flatMap((z) => [...(z.plain?.() || [])]));
  const before = new Map((was?.sheets || []).map((q) => [q.id, q])), other = new Set((state.sendings || []).filter((x) => x !== was).flatMap((x) => x.void ? [] : x.sheets.map((q) => q.id)));
  const issues = [...planIssue(goes, s2.issues, goes.filter((s) => !other.has(s.id)).map((s) => s.id), { date: o.at, note: mine.note, plain }), ...planIssue(goes, s2.issues, goes.filter((s) => other.has(s.id)).map((s) => s.id), { date: o.at, note: mine.note, plain, force: true })];
  const news = new Map(issues.map((x) => [x.sheet, x])), keep = [...keptFrom(m2, s2.footings, goes.filter((s) => news.has(s.id))), ...kept], s3 = issuedState(s2, issues, keep), m3 = marksOf(s3, built, marks.footingPits), drawn = of(draw(s3, only(s3, m3)));
  const lastOf = new Map((s2.issues || []).map((x) => [x.sheet, x])), stored = (h) => !!h && w.issueCopies.has(h), old = goes.filter((s) => !news.has(s.id)).map((s) => ({ s, x: lastOf.get(s.id), copy: [lastOf.get(s.id)?.copy, before.get(s.id)?.copy].find(stored) })), bare = old.filter((q) => !q.copy);
  const room = COPIES_ROOM - usedBy(w), C = await makeCopies(drawn, [...issues, ...bare.map((q) => ({ sheet: q.s.id, rev: q.x.rev, date: q.x.date }))], room);
  if (C.full) return no(t('send.full.copies', { max: COPIES_ROOM / 1e6 }));
  out.issue = issues.map((x) => ({ number: x.number, rev: x.rev, id: x.sheet })); out.same = old.length;
  if (state.issues?.length) { const prev = draw(state, marks), a = sheetStatus([...prev[0].sheets, ...prev[1].sheets], state.issues), going = new Set(goes.map((s) => s.id)); out.again = all.filter((s) => { const x = a.get(s.id), y = status.get(s.id); return x?.issued && !x.changed && y.changed && !going.has(s.id); }).map((s) => ({ number: s.number || s.mark, rev: status.get(s.id).rev })); } else out.again = [];

  // the lists and the NC files
  const stem = w.stem + ' ' + saySending({ ...mine, name: '' }), p3 = partOf({ state: s3, built, marks: m3 }, ids, homes); let nc, parcel;
  try {
    nc = w.make.nc(p3);
    parcel = await packParcel({ at: o.clock || clockNow(), lists: { name: stem + '.xlsx', sheets: [...w.make.lists(p3), { name: t('prod.x.about'), head: 0, rows: [[t('prod.x.project'), state.name || ''], [t('send.h'), saySending(mine)], [t('send.f.at'), mine.at], ...(mine.by ? [[t('send.f.by'), mine.by]] : []), ...(mine.note ? [[t('prod.col.note'), mine.note]] : []), ...goneRows(was, here)] }] }, nc: { name: stem + ' NC.zip', files: nc.files } });   // i18n-ignore: a file name
  } catch (e) { return no(t('prod.failed', { error: wordsOf(e) })); }
  const room2 = roomFor(state, w.refFiles, { ids: partCount([mine]), chars: parcel.length, more: was ? 0 : 1 }); if (room2.why) return no(room2.why);

  // what to look at before
  const home = new Map(w.pieces.flatMap((p) => p.parts.map((id) => [id, p.id]))), went = (id) => want.has(home.get(id)), sentBefore = new Set([...held]);
  out.joints = (state.connections || []).map((c) => ({ c, l: [...new Set([...membersOf(c), ...(kindAsk(c, 'carried', state, c) || []).map((q) => q[0])].map((m) => home.get(m)).filter(Boolean))] })).filter((q) => q.l.some((id) => want.has(id)) && q.l.some((id) => !want.has(id) && !sentBefore.has(id))).map((q) => ({ id: q.c.id, went: q.l.filter((id) => want.has(id)).map((id) => m3.asmMark.get(id)), stay: q.l.filter((id) => !want.has(id)).map((id) => m3.asmMark.get(id)) }));
  const refs = new Set([...ids, ...built.parts.filter((p) => want.has(home.get(p.id))).flatMap((p) => [p.member, p.conn, p.stair]).filter(Boolean)]); out.hard = [...new Set(built.problems.filter((q) => q.hard && refs.has(q.ref)).map((q) => q.text))];
  const split = new Set(out.moves.map((q) => (q.of === 'asm' ? 'assembly:' : 'shop:') + q.from)), noted = new Set(['annots', 'userViews', 'backgrounds', 'sheetEdits', 'dimEdits'].flatMap((k) => (s3[k] || []).map((r) => sheetOf(r.on ? { sheet: r.on, own: r.onOwn, piece: r.onPiece } : r, m3)))); out.notes = drawn.filter((s) => noted.has(s.id) && split.has(s.id.split('#')[0])).map((s) => s.number);
  const has = new Set([...drawn.filter((s) => s.kind === 'assembly').map((s) => 'a' + asmMarkOf(s)), ...drawn.flatMap((s) => (s.partMarks || []).map((m) => 'p' + m))]); out.bare = [...now.asm.filter((r) => !has.has('a' + r.m) && !(first.part.some((q) => q.ids.includes(r.ids[0]) && has.has('p' + q.m)) && w.pieces.find((p) => p.id === r.ids[0]).parts.length === 1)).map((r) => r.m), ...now.part.filter((r) => !has.has('p' + r.m)).map((r) => r.m)];
  const nameOf = (id) => built.byId.get(id)?.profileName || '';
  return { ...out, rec: mine, asm: now.asm.map((r) => ({ m: r.m, name: nameOf(r.ids[0]), n: r.ids.length })), part: now.part.map((r) => ({ m: r.m, name: nameOf(r.ids[0]), n: r.ids.length })), pieces: ids.length, kg, nc: nc.files.length, ncNotes: (nc.notes || '').trim(), near: room2.near || 0,
    chars: parcel.length + [...C.copies.values()].reduce((n, q) => n + q.length, 0), issues, kept: keep, copies: C.copies, pictures: C.pictures, parcel, goes: drawn.map((s) => ({ id: s.id, no: s.number || s.mark, rev: news.get(s.id)?.rev || lastOf.get(s.id)?.rev || '', copy: old.find((q) => q.s.id === s.id)?.copy || '' })), stage: !!o.stage && !!ids.length && (w.may?.('status') ?? true) && stagesOf(state).some((s) => s.id === 'issued'), after: s3, marks3: m3, built, diff: was ? changesOf(state, was, w) : null };
}
/** What a revision takes back, for the sheet about it in the lists: the shop has to know. */
const goneRows = (was, here) => (was ? was.asm.map((r) => [r.m, r.ids.filter((id) => !here.has(id)).length]).filter((q) => q[1]).map(([m, n]) => [t('send.d.gone'), m, n]) : []);
/** A mark of this sending that another live one has, closed to others or for pieces of another form: { list, send } | null. was: before the revision; what it had then stays its own. */
function takenBy(state, mine, was, marks) {
  for (const of of ['asm', 'part']) {
    const map = of === 'asm' ? marks.asmMark : marks.partMark, kind = of === 'asm' ? 'assembly' : 'shop';
    const had = new Set([was, ...(was?.past || [])].filter(Boolean).flatMap((b) => b[of].map((r) => r.m)));
    for (const x of live(state)) if (x.id !== mine.id) { const l = x[of].filter((r) => { const q = mine[of].find((y) => y.m === r.m); return q && !had.has(q.m) && ((of === 'asm' ? x.eq < 2 : x.eq < 1) || r.ids.some((id) => map.get(id) === r.m && !sameNow(marks, kind, id, q.ids[0]))); }); if (l.length) return { list: l.map((r) => r.m).join(', '), send: saySending({ ...x, name: '' }) }; }
  }
  return null;
}
/** Characters the copies in the model take: those of issues and those of sendings. */
function usedBy(w) { let n = 0; const seen = new Set([...(w.state.issues || []).map((x) => x.copy), ...(w.state.sendings || []).flatMap((x) => [x, ...(x.past || [])].flatMap((b) => b.sheets.map((q) => q.copy)))].filter(Boolean)); for (const h of seen) n += w.issueCopies.get(h)?.length || 0; return n; }

/** The files of a plan into the model's stores: no edit yet. */
export function storePlan(model, plan) {
  for (const p of plan.pictures) model.issueCopies.put(p);
  const at = new Map([...plan.copies].map(([id, text]) => [id, model.issueCopies.put(text)]));
  for (const x of plan.issues) if (at.has(x.sheet)) x.copy = at.get(x.sheet);
  plan.rec = { ...plan.rec, file: model.refFiles.put(plan.parcel), sheets: plan.goes.map((g) => ({ ...g, copy: at.get(g.id) || g.copy })) };
}
/** issuesToo: false when they were written before (a live session too narrow for all at once). */
export function putPlan(tx, plan, issuesToo = true) {
  const { state, rec } = plan;
  if (issuesToo && plan.issues.length) tx.addIssues(plan.issues);
  if (plan.kept.length) tx.keepMarks(plan.kept);
  putSendings(tx, [...(tx.s.sendings || []).filter((x) => x.id !== rec.id), rec]);
  if (plan.stage) {
    const s = { ...plan.after, sendings: [...(state.sendings || []).filter((x) => x.id !== rec.id), rec] }, pieces = piecesOf(s, plan.built, plan.marks3), revs = revsOf(s);
    markStage(tx, { state: s, pieces, revs, marks: plan.marks3, prog: progress(s, pieces, revs, plan.marks3) }, plan.ids, ['issued'], { d: rec.at, by: rec.by || '', note: saySending({ ...rec, name: '' }) });
  }
  return rec;
}

const swap = (state, id, fn) => (state.sendings || []).map((x) => (x.id === id ? fn(x) : x));
const without = (x, k) => { const { [k]: _, ...rest } = x; return rest; };
export function openRevision(state, id, { ids, add = [], at, by = '', why }) {
  if (!String(why || '').trim()) throw new Error(t('send.err.why'));
  const other = new Set(live(state).flatMap((x) => (x.id === id ? [] : [...idsOf(x), ...(x.open?.add || [])])));   // those are another's
  return swap(state, id, (x) => { if (x.void) throw new Error(t('send.err.void')); return { id, ...cleanSending({ ...x, open: { at, by: x.open?.by || by, why: x.open ? x.open.why : why, ids: [...new Set([...(x.open?.ids || []), ...ids])], add: [...new Set([...(x.open?.add || []), ...add.filter((q) => !other.has(q))])] } }).rec }; });
}
export const closeRevision = (state, id) => swap(state, id, (x) => without(x, 'open'));
export function voidSending(state, id, { at, by = '', why }) {
  if (!String(why || '').trim()) throw new Error(t('send.err.why'));
  return swap(state, id, (x) => ({ id, ...cleanSending({ ...without(x, 'open'), void: { at, by, why } }).rec }));
}
export function changesOf(state, x, { built, marks, pieces }) {
  const here = new Map(pieces.map((p) => [p.id, p])), out = { gone: [], added: [], changed: [], same: false }, parts = new Map(x.part.flatMap((r) => [...printsOf(r)].map(([id, s]) => [id, { m: r.m, s }]))), mains = new Set(x.asm.flatMap((r) => r.ids));
  for (const r of x.asm) for (const [id, s] of printsOf(r)) if (!here.has(id)) out.gone.push({ id, m: r.m }); else if (marks.print('assembly', id) !== s || marks.asmMark.get(id) !== r.m) out.changed.push({ id, m: r.m, now: marks.asmMark.get(id) });
  for (const id of x.open?.add || []) if (here.has(id)) out.added.push({ id, m: marks.asmMark.get(id) });
  const said = new Set([...out.gone, ...out.changed].map((q) => q.id)), of = (id) => marks.asmOf.get(id);
  for (const p of built.parts) if (mains.has(of(p.id)) && !said.has(of(p.id))) { const r = parts.get(p.id); if (!r || marks.print('shop', p.id) !== r.s || marks.partMark.get(p.id) !== r.m) { said.add(of(p.id)); out.changed.push({ id: of(p.id), m: marks.asmMark.get(of(p.id)), now: marks.asmMark.get(of(p.id)), part: marks.partMark.get(p.id) }); } }
  out.same = !out.gone.length && !out.added.length && !out.changed.length;
  return out;
}
export function doneOf(state, prog, x) {
  const ids = x.asm.flatMap((r) => r.ids), n = new Map(); for (const id of ids) for (const s of entryOf(prog, id).st.keys()) n.set(s, (n.get(s) || 0) + 1);
  const l = stagesOf(state), from = l.findIndex((s) => s.id === 'issued'); return l.slice(Math.max(from, l.findIndex((s) => s.id === 'drawn')) + 1).filter((s) => n.has(s.id)).map((stage) => ({ stage, n: n.get(stage.id) }));
}
/** For a program from before the sendings (older-copy.js): the state without them, its sent marks kept as issued ones are and its frozen pieces locked → { state } | { moved: [marks another piece would share, or lose, there] }. */
export function withoutSendings(state, built, marks) {
  const { sendings, ...rest } = state, sent = new Set(live(state).flatMap((x) => x.asm.map((r) => r.m))), parts = new Set(live(state).flatMap((x) => x.part.map((r) => r.m))), out = tried(rest, (tx) => tx.keepMarks(keptFrom(pick(marks, sent, parts), []))), now = marksOf(out, built, marks.footingPits), moved = new Set();
  for (const [a, b] of [[marks.asmMark, now.asmMark], [marks.partMark, now.partMark]]) for (const [id, m] of a) if (b.get(id) !== m) moved.add(m);
  const hold = new Set(frozenIds(state).asm.keys()), lock = new Set(built.parts.filter((p) => p.member && hold.has(marks.asmOf.get(p.id))).map((p) => p.member));
  return moved.size ? { moved: [...moved] } : { state: lock.size ? { ...out, members: out.members.map((m) => (lock.has(m.id) ? { ...m, locked: true } : m)) } : out };
}
