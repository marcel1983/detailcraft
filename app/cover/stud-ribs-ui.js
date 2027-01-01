/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/stud-ribs-ui.js — shear studs in the ribs of a steel deck, on the screen: what the panel of a beam says and asks (member-props-ui.js studEditor), what that of several beams and that of a deck say, the command, and the problems.
 * The places come from stud-ribs.js. Nothing here moves a stud because a deck changed: that is said, and there is a button for it.
 *
 *   mountStudRibs(ctx) is called once by start() → S
 *     S.before(m)            in the panel of a beam with no studs yet: how many ribs cross it and the button, or []        S.first(m) → what the deck over it says of studs that are set out by distance, or {}
 *     S.form(m, upd)         of a beam with studs in ribs: the whole of its panel under the heading        S.after(m, upd)   of one with studs of another kind: what is to be looked at, each with its button        S.ways(m) → [[mode, name]] for the choice how they are set out
 *     S.many(beams)          the buttons of several beams        S.underDeck(made)   in the panel of a deck: the beams whose studs no longer fit, or []
 *     S.command()            of the selected beams; with none selected it waits for them and for Enter        S.put(ids)  S.adjust(ids)   each in one undo, and said
 *     S.problems()           for the Problems panel; when an edit made studs of more beams not fit, that is said once        S.words(p) → the sentence of one
 */
import { el } from '../ui-util.js';
import { t as tr } from '../i18n.js';
import { STUD_RIBS, STUD_DEFAULTS, STUD_WANT_MAX, STUD_MODES, STUD_SIZES, STUD_TOWARD, STUD_WHERE } from '../studs.js';
import { studState, ribStuds, ribChoices, putStuds, adjustStuds, misfits, differs, shiftFor, deckOver } from './stud-ribs.js';
import { spanText } from './cover-words.js';
import { unitsOf } from './unit-box.js';

const LONG = new Set(['is', 'min', 'max', 'd', 'len', 'off']), BY = 32, FREE = 200, HARD = new Set(['air', 'high', 'no-deck', 'over-deck', 'cover', 'deep', 'narrow', 'apart']);

export function mountStudRibs(ctx) {
  const { ST, print, edit, field, numIn, selectIn } = ctx, S = () => ST.model.state, U = () => unitsOf(ctx.dims()), span = (v) => U().run(() => spanText(v)), state = (id) => studState(S(), ST.built, id), part = (id) => ST.built.byId.get(id);
  let more = false, waiting = false, last = null, known = null, no = null;   // no: what was refused in the panel, { s: the studs it was said of, text }
  const note = (text, hard = false, data = {}) => el('p', { className: 'dc-note' + (hard ? ' is-hard' : ''), dataset: data }, text), go = (text, data, onclick, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-dc', dataset: { [data]: '' }, onclick }, text), row = (...b) => el('div', { className: 'dc-actions' }, ...b);
  const words = (p) => (p.why === 'no-deck' ? tr('studs.ribs.no-deck') : tr('studs.rib.' + p.why, Object.fromEntries(Object.entries(p.vars).map(([k, v]) => [k, LONG.has(k) && typeof v === 'number' ? span(v) : v]))));
  const done = (r, key) => [...(r.done.length ? [tr(key, { n: r.done.length })] : []), ...(r.none.length ? [tr(key === 'studs.ribs.done' ? 'studs.ribs.none' : 'studs.ribs.stay', { n: r.none.length })] : []), ...(r.room?.length ? [tr('studs.ribs.no-place', { n: r.room.length })] : []), ...(r.locked.length ? [tr('studs.ribs.locked', { n: r.locked.length })] : [])].join(' ');

  // ---------------------------------------------------------------- what a button does
  /** Of beams that have studs in ribs already only the places follow the deck of today; the others get theirs. */
  function put(ids) {
    const has = ids.filter((id) => S().members.find((m) => m.id === id)?.studs?.mode === STUD_RIBS), rest = ids.filter((id) => !has.includes(id)), ftin = U().ft; let a = null, b = null;
    const q = edit(tr('studs.ribs.add'), (tx) => { a = rest.length ? putStuds(tx, rest, ST.built, { ftin }) : null; b = has.length ? adjustStuds(tx, has, ST.built) : null; return true; }); if (q === null) return false; print([a && done(a, 'studs.ribs.done'), b && done(b, 'studs.ribs.adjusted')].filter(Boolean).join(' ') || tr('studs.ribs.fit')); return true;
  }
  function adjust(ids) { let r = null; if (edit(tr('studs.ribs.adjust'), (tx) => { r = adjustStuds(tx, ids, ST.built); return true; }) === null) return false; print(done(r, 'studs.ribs.adjusted') || tr('studs.ribs.fit')); return true; }
  function copy(ids, from) { let r = null; if (edit(tr('studs.undo.many'), (tx) => { r = putStuds(tx, ids, ST.built, { choices: from, ftin: U().ft }); return true; }) !== null) print(done(r, 'studs.ribs.done')); }
  function shift(q) { if (edit(tr('cover.undo.start'), (tx) => { for (const id of q.ids) tx.editCover(id, { start: q.start[id], way: null }); return true; }) !== null) print(tr('studs.rib.shift.done')); }

  // ---------------------------------------------------------------- what is to be looked at
  /** The buttons for a high rib that lies along the beam. */
  function shifting(id) { const s = shiftFor(S(), ST.built, id); return [...(s ? [...(s.others ? [note(tr('studs.rib.shift.others', { n: s.others }), false, { studsOthers: '' })] : []), row(go(tr('studs.rib.shift', { d: span(Math.abs(s.by)) }), 'studsShift', () => shift(s)))] : []), note(tr('studs.rib.shift.end'))]; }
  const LEFT = new Set(['changed', 'no-deck']);   // said by themselves, above
  function notes(m, q, upd) {
    return q.problems.filter((p) => !(LEFT.has(p.why) && m.studs.mode === STUD_RIBS)).flatMap((p) => {
      const out = [note(words(p), !p.note, { studProb: p.why })];
      if (p.do === 'ribs' && q.ctx?.ribs.length) out.push(row(go(tr('studs.ribs.to'), 'studsRibs', () => put([m.id]))));
      if (p.do === 'way') out.push(row(go(tr('studs.ribs.way'), 'studsWay', () => upd(tr('studs.undo'), { studs: { ...m.studs, slab: p.vars.slab } }))));
      if (p.do === 'line') out.push(row(go(tr('deck.line'), 'studsLine', () => ST.coverUi?.decks.line(p.vars.decks))));
      if (p.do === 'shift') out.push(...shifting(m.id));
      return out;
    });
  }

  // ---------------------------------------------------------------- the panel of one beam
  /** Of a beam with a deck over it: how its ribs go, the height that goes past them, and no nearer to the end of the slab than the rule says. */
  function first(m) {
    const C = part(m.id) ? deckOver(S(), part(m.id)) : null; if (!C || C.way === 'solid') return {}; const { length, where } = ribChoices(C, { ftin: U().ft }), cover = C.geo.cover.flat(), up = (v) => Math.ceil(v / 10 - 1e-6) * 10, e = (d) => Math.max(STUD_DEFAULTS.e1, d > -FREE ? up(FREE + d) : 0);
    return { slab: C.way, length, where, e1: e(Math.min(...cover) - C.from), e2: e(C.from + C.L - Math.max(...cover)) };
  }
  function before(m) {
    const C = part(m.id) ? deckOver(S(), part(m.id), { covers: ST.built.covers }) : null; if (!C || C.way === 'solid') return []; if (C.way !== 'perp') return [note(tr('studs.ribs.along'), false, { studsAlong: '' })];
    return [note(tr('studs.ribs.cross', { n: C.ribs.length }), false, { studsCross: '' }), ...(C.ribs.length ? [row(go(tr('studs.ribs.add'), 'studsRibs', () => put([m.id])))] : []), ...(C.ribs.some((q) => C.over(q.x, 0, STUD_DEFAULTS.d / 2, C.geo.par)) ? [note(words({ why: 'row', vars: {} }), true, { studProb: 'row' }), ...shifting(m.id)] : []), ...(C.line && C.lost.n ? [note(words({ why: 'line', vars: C.line }), true), ...(C.line.alike ? [row(go(tr('deck.line'), 'studsLine', () => ST.coverUi?.decks.line(C.line.decks)))] : [])] : [])];
  }
  function form(m, upd) {
    const s = m.studs, q = state(m.id), C = q.ctx?.way === 'perp' ? q.ctx : null, n = s.at.reduce((a, p) => a + (p.n || s.rows), 0), have = ST.built.studs?.get(m.id), out = [], save = (studs) => upd(tr('studs.undo'), { studs });
    /** What says where they stand sets them out again, in the ribs of today. What a stud is does not: they stay. */
    const set = (patch) => { const r = ribStuds(C, { ...s, ...patch }); if (r.studs) save(r.studs); else refuse(tr('studs.ribs.room')); }, refuse = (text) => { no = { s, text }; print(text); ctx.renderProps(); }, same = (patch) => save({ ...s, ...patch });
    const box = (id, o = {}) => ({ id: 'dc-stud-' + id, ...o }), pick = (label, id, list, v, on) => field(label, selectIn(list, String(v), on, box(id))), num = (key, k, on, o) => field(tr(key), numIn(s[k] ?? NaN, on, box(k, o))), props = (...l) => el('div', { className: 'dc-props' }, ...l.flat());
    if (!C) out.push(note(tr('studs.ribs.no-deck'), true, { studProb: 'no-deck' })); if (differs(q.diff)) out.push(note(words({ why: 'changed', vars: q.diff }), true, { studProb: 'changed' }), ...(q.next ? [row(go(tr('studs.ribs.adjust'), 'studsAdjust', () => adjust([m.id]), 'btn-plot'))] : []));
    if (C) out.push(props(pick(tr('studs.ribs.rows'), 'rows', [1, 2, 3].map((v) => [String(v), String(v)]), s.rows, (v) => set({ rows: Number(v), gage: Number(v) > 1 ? s.gage || undefined : 0 })), pick(tr('studs.ribs.every'), 'every', [1, 2, 3].map((v) => [String(v), tr('studs.ribs.every.' + v)]), s.every, (v) => set({ every: Number(v) })), num('studs.ribs.want', 'want', (v) => (v > STUD_WANT_MAX ? refuse(tr('studs.ribs.most', { v, max: STUD_WANT_MAX })) : set({ want: Number.isFinite(v) && v > 0 ? Math.round(v) : undefined })), { min: 0, empty: true })));
    if (no && no.s === s) out.push(note(no.text, true, { studsRefused: '' })); else no = null;
    const full = s.want > n && !differs(q.diff); out.push(note([tr('studs.ribs.made', { n, ribs: tr('studs.ribs.made.ribs', { n: s.at.length }) }), ...(s.want ? [tr('studs.ribs.shared', { want: s.want, made: n })] : []), ...(full ? [tr('studs.ribs.full', { rows: s.rows })] : []), ...(q.left && !differs(q.diff) ? [tr('studs.ribs.left', { n: q.left })] : []), ...(have?.off ? [tr('studs.ribs.off-some', { n: have.off })] : []), ...(have ? [tr('studs.data', { n: have.at.length, kg: ctx.kg(have.at.length * have.weight) })] : [])].join(' '), false, { studsMade: '' }));
    out.push(props(pick(tr('studs.f.d'), 'd', STUD_SIZES.map((v) => [String(v), String(v)]), s.d, (v) => same({ d: Number(v), ...(s.rows > 1 && s.gage < 4 * v ? { gage: 4 * v } : {}) })), num('studs.f.length', 'length', (v) => same({ length: v }), { min: 20 })));
    const joint = !!C?.joints.some((j) => Math.abs(j.u) < C.w / 2), side = s.off > 0, two = s.rows > 1, v = [side ? tr('studs.ribs.off.side') : tr('studs.ribs.off.mid'), tr('studs.where.' + s.where)].join(', ');
    const clear = el('input', { type: 'checkbox', className: 'dc-check', id: 'dc-stud-clear', checked: !!s.clear }); clear.addEventListener('change', () => same({ clear: clear.checked }));
    const fold = el('details', { className: 'dc-bg-more', open: more, dataset: { studsMore: '' } }, el('summary', {}, tr('deck.fold', { what: tr('deck.fold.more'), v })), props(...(two ? [num('studs.ribs.gage', 'gage', (x) => same({ gage: x }), { min: 1 })] : []),
      ...(C ? [pick(tr('studs.ribs.off'), 'off', [['', tr('studs.ribs.off.mid')], ['1', tr('studs.ribs.off.side')]], side ? '1' : '', (x) => set({ off: x ? BY : 0 })), ...(side ? [field(tr('studs.ribs.off.by'), numIn(s.off, (x) => set({ off: x }), box('offby', { min: 0, max: 200 }))), pick(tr('studs.ribs.toward'), 'toward', STUD_TOWARD.map((k) => [k, tr('studs.ribs.toward.' + k)]), s.toward, (x) => set({ toward: x }))] : []),
        ...((joint || s.aside) && (!two || s.want) ? [num('studs.ribs.aside', 'aside', (x) => set({ aside: Number.isFinite(x) ? x : 0 }), { min: 0, max: 200, empty: true })] : []), num('studs.f.e1', 'e1', (x) => set({ e1: x }), { min: 0 }), num('studs.f.e2', 'e2', (x) => set({ e2: x }), { min: 0 })] : []),
      pick(tr('studs.f.where'), 'where', STUD_WHERE.map((k) => [k, tr('studs.where.' + k)]), s.where, (x) => same({ where: x })), field(tr('studs.f.clear'), clear), ...(C ? [] : [pick(tr('studs.f.mode'), 'mode', [[STUD_RIBS, tr('studs.mode.ribs')], ...STUD_MODES.map((k) => [k, tr('studs.mode.' + k)])], STUD_RIBS, (x) => other(x))])), ...(C && C.depth >= 50 && C.low >= 120 ? [note(tr('studs.ribs.off.note'))] : []), ...(C?.cantilever ? [note(tr('studs.ribs.cant'))] : []));
    fold.addEventListener('toggle', () => { more = fold.open; }); function other(mode) { const { at, every, want, off, toward, aside, ...rest } = s; save({ ...rest, mode, ...(mode === 'uniform' ? { spacing: 300 } : mode === 'count' ? { n } : { zones: [{ n, len: 0 }] }) }); }
    if (C) fold.append(props(pick(tr('studs.f.mode'), 'mode', [[STUD_RIBS, tr('studs.mode.ribs')], ...STUD_MODES.map((k) => [k, tr('studs.mode.' + k)])], STUD_RIBS, other)));
    return [...out, fold, ...notes(m, q, upd), note(tr('studs.ribs.frozen'))];
  }
  const crossed = (m) => state(m.id).ctx?.way === 'perp', ways = (m) => (crossed(m) ? [[STUD_RIBS, tr('studs.mode.ribs')]] : []), after = (m, upd) => notes(m, state(m.id), upd);

  // ---------------------------------------------------------------- several beams, and the deck over them
  /** Kept with the model that is built: the panel, the deck and the problems ask for it. */
  const off = () => { if (last?.built !== ST.built) last = { built: ST.built, ids: misfits(S(), ST.built) }; return last.ids; };
  /** What is said of them, and the button for those that have a rib to go to. */
  const fits = (id) => !!state(id).next, told = (ids) => { const can = ids.filter(fits), not = ids.length - can.length; return [...(can.length ? [note(tr('studs.ribs.misfit', { n: can.length }), true, { studsMisfit: '' })] : []), ...(not ? [note(tr('studs.ribs.misfit.none', { n: not }), true, { studsUncrossed: '' })] : []), ...(can.length ? [row(go(tr('studs.ribs.adjust'), 'studsAdjust', () => adjust(can), 'btn-plot'))] : [])]; };
  const isBeam = (m) => m?.type === 'beam' && !m.curve;
  function many(beams) { const ids = beams.filter(isBeam).map((m) => m.id), bad = off().filter((id) => ids.includes(id)); return ids.length < 2 || !(S().covers || []).some((w) => w.kind === 'deck') ? [] : [...told(bad), row(go(tr('studs.ribs.add'), 'studsRibs', () => put(ids)))]; }
  function underDeck(made) { const ids = off().filter((id) => state(id).ctx?.slabs.some((e) => e.id === made.w.on?.slab) || made.supports?.some((b) => b.id === id)); return told(ids); }

  // ---------------------------------------------------------------- the command
  const picked = () => (ST.multi?.length ? ST.multi : ST.sel ? [ST.sel] : []).filter((r) => r.kind === 'member' && isBeam(ST.model.member(r.id))).map((r) => r.id);
  function command() { const ids = picked(); if (ids.length) { waiting = false; put(ids); return; } if (ST.tool !== 'select') ctx.setTool('select'); waiting = true; print(tr('studs.ribs.pick')); }
  function key(e) {
    if (!waiting) return; if (ST.tool !== 'select') { waiting = false; return; } const t = e.target, typing = t?.closest?.('input, textarea, select') && t.value; if (e.key === 'Escape') { waiting = false; return; } if (e.key !== 'Enter' || typing || t?.closest?.('button, summary, a, dialog')) return;
    const ids = picked(); if (!ids.length) { print(tr('studs.ribs.pick')); return; } e.preventDefault?.(); e.stopPropagation?.(); waiting = false; put(ids);
  }
  document.addEventListener?.('keydown', key, true);

  // ---------------------------------------------------------------- the Problems panel
  function problems() {
    const now = off(), had = known; known = { model: ST.model, ids: new Set(now) }; if (had && had.model === ST.model && now.some((id) => !had.ids.has(id))) { const can = now.filter(fits).length, not = now.length - can; print([...(can ? [tr('studs.ribs.misfit', { n: can }), tr('studs.ribs.misfit.how')] : []), ...(not ? [tr('studs.ribs.misfit.none', { n: not })] : [])].join(' ')); }
    return S().members.filter((m) => m.studs && part(m.id)).flatMap((m) => { const mark = ST.marks?.partMark?.get(m.id) || m.name || m.profile; return state(m.id).problems.map((p) => ({ id: 'studs:' + m.id + ':' + p.why, code: 'studs.' + p.why, severity: HARD.has(p.why) ? 'error' : 'warning', text: tr('studs.rib.prob', { mark, text: words(p) }), about: [{ kind: 'member', id: m.id, label: mark }], source: { kind: 'check', name: 'detailcraft.studs' } })); });
  }
  return { before, first, form, after, ways, many, underDeck, command, key, put, adjust, copy, problems, words, get waiting() { return waiting; } };
}
