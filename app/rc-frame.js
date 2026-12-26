/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-frame.js — the columns of moment frames (rc/seismic.js): what it would change to put the end zones that the chosen frame asks for, or to bring the lap at the foot of a column to the middle of its height, and
 * the words that every sheet and list carries where a frame was chosen. Nothing here writes: the person is asked first (rc-frame-ui.js), and the change is an ordinary one that can be undone. No DOM.
 *
 *   zonesNext(state, ids) → { next, edits: [{ id, patch }], list: [{ id, set }], why: [{ id, why }] }        set: seismic.js zonesFor, what changes in the ties of each column
 *   lapNext(state, id) → { next, edits, foots: [{ id, patch }], said: { … } } | { why, vars }                the lap with the bars from below: the column begins its bars higher, what stands under it lets its own go on further
 *   zonesWords(state, r, marks, labels), lapWords(state, id, r, marks, labels) → the question asked first
 *   asked(it) → how many checks of the frame wait for something that nobody said · failing(it) → [text]      what of the frame is not so
 *   framesIn(state) → [frame]                    the frames chosen in it
 *   sheetFrame(it, settings) → [text]            the lines for the sheet of an element · listFrame(state) → [text]      for the bending list
 *   frameMakes(state) → how many columns begin their bars higher or let them go on further: without it they would be others (bars2.js)
 */
import { t } from './i18n.js';
import { rcBuild, checkText, ctxOf, barOf } from './rc-detail.js';
import { startersBelow, codeOpts } from './rc/elements.js';
import { columnsAbove } from './rc/crank.js';
import { colsChange } from './rc-cols.js';
import { FRAMES, frameOf, zonesFor, lapPlace, lapLeast } from './rc/seismic.js';

const SHOWN = 8, ofFrame = (c) => /^fr-/.test(c.code), num = (v) => String(Math.round(v * 10) / 10);
export const failing = (it) => it.checks.filter((c) => ofFrame(c) && c.status === 'fail').map((c) => checkText(c));
export const asked = (it) => it.checks.filter((c) => c.ask).length;
export const framesIn = (state) => { const S = state.rc?.settings; return S ? [...FRAMES].filter((f) => S.frame === f || state.rc.elements.some((e) => e.frame === f)) : []; };
export const frameMakes = (state) => (state.rc?.elements || []).filter((e) => e.start !== undefined || e.rise !== undefined).length;
const merged = (e, patch) => { const ties = patch.ties ? { ...e.ties, ...patch.ties, ends: { ...e.ties.ends, ...(patch.ties.ends || {}) } } : e.ties; if (ties && !ties.rule) delete ties.rule; if (ties?.ends && !ties.ends.rule) delete ties.ends.rule; return { ...e, ...patch, ties }; };
const withEdits = (state, edits, foots = []) => ({ ...state, rc: { ...state.rc, elements: state.rc.elements.map((e) => { const q = edits.find((x) => x.id === e.id); return q ? merged(e, q.patch) : e; }) },
  ...(foots.length ? { footings: state.footings.map((f) => { const q = foots.find((x) => x.id === f.id); return q ? { ...f, ...q.patch, starters: { ...f.starters, ...(q.patch.starters || {}) } } : f; }) } : {}) });
const optsOf = (S, el, info, ctx) => codeOpts(S, { cover: el.cover + ctx.bars.get(el.ties.bar).db, clear: info.clear, confined: true });

export function zonesNext(state, ids = null) {
  const out = { next: state, edits: [], list: [], why: [] }; if (!state.rc) return out;
  const rb = rcBuild(state), S = state.rc.settings, ctx = ctxOf(state, S);
  for (const { el, res } of rb.items) {
    if ((ids && !ids.includes(el.id)) || el.kind !== 'column' || el.bars === 'imported' || !res.info?.frame || !['intermediate', 'special'].includes(frameOf(el, S))) continue;
    const r = zonesFor(el, res.info, ctx, startersBelow(el, ctx)); if (r.why) { out.why.push({ id: el.id, why: r.why }); continue; }
    if (r.set.length) { out.edits.push({ id: el.id, patch: r.patch }); out.list.push({ id: el.id, set: r.set }); }
  }
  if (out.edits.length) out.next = withEdits(state, out.edits);
  return out;
}

export function lapNext(state, id) {
  const el = state.rc.elements.find((e) => e.id === id), S = state.rc.settings, ctx = ctxOf(state, S), it = rcBuild(state).byId.get(id), info = it?.res.info; if (!info?.frame) return { why: 'none' };
  const below = startersBelow(el, ctx); if (!below) return { why: 'below' };
  const under = below.from === 'column' ? state.rc.elements.find((e) => e.id === below.id) : null, foot = under ? null : state.footings.find((f) => f.id === below.id);
  if (under?.bars === 'imported') return { why: 'file' };
  const others = under ? columnsAbove(under, state.rc.elements) : state.rc.elements.filter((e) => e.kind === 'column' && (() => { const b = startersBelow(e, ctx); return b?.from === 'footing' && b.id === below.id && b.more === below.more; })()); if (others.length > 1) return { why: 'shared', vars: { n: others.length } };
  const bar = ctx.bars.get(el.long.bar), other = ctx.bars.get(below.bar), need = lapLeast(bar, other, optsOf(S, el, info, ctx)).value, p = lapPlace(el, info, need); if (p.why) return { why: p.why, vars: { lap: p.lap, half: p.half } };
  if (Math.max(bar.db, other.db) > 36) return { why: 'large' }; if (Math.abs((info.start || 0) - p.start) < 0.5 && Math.abs(below.provided - p.rise) < 0.5) return { why: 'same' };
  const edits = [{ id, patch: { start: p.start } }, ...(under ? [{ id: under.id, patch: { rise: p.rise } }] : [])];
  const foots = foot ? [{ id: foot.id, patch: below.more === undefined ? { starters: { projection: p.rise } } : { more: foot.more.map((q, i) => (i === below.more ? { ...q, projection: p.rise } : q)) } }] : [];
  if (foot && p.rise > 5000) return { why: 'foot', vars: { mm: p.rise } };
  return { next: withEdits(state, edits, foots), edits, foots, said: { ...p, was: below.provided - (info.start || 0), under: under?.id || foot.id, column: !!under } };
}

/** Pairs of what it was and what it would be, one line for each column. */
const changeText = (set) => set.map((q) => t('rc.fr.to.' + q.key, { from: num(Number(q.from) || 0), to: num(Number(q.to) || 0) })).join('; ');
function endWords(state, r, marks, ids, labels) {
  const c = colsChange(state, r.next, marks), rb = rcBuild(r.next), old = rcBuild(state), name = (id) => labels.get(id) || id, bad = (it) => it.checks.filter((q) => q.status === 'fail' && !ofFrame(q));
  const fresh = rb.items.flatMap((it) => { const had = new Set(bad(old.byId.get(it.el.id)).map((q) => q.code)); return bad(it).filter((q) => !had.has(q.code)).map((q) => name(it.el.id) + ': ' + checkText(q)); });   // what else would not be so any more, in words
  const left = ids.flatMap((id) => { const it = rb.byId.get(id); return it ? failing(it).map((s) => name(id) + ': ' + s) : []; });
  return ['', t('rc.fit.change.checks', { fail: c.fail, pass: c.pass }), ...fresh.slice(0, SHOWN).map((s) => s + '.'), ...(fresh.length > SHOWN ? [t('rc.cols.more', { n: fresh.length - SHOWN })] : []), t('rc.fit.change.marks', { n: c.marks.n, changed: c.marks.changed }), ...(c.sent ? [t('rc.fit.change.sent', { n: c.sent })] : []),
    '', ...(left.length ? [t('rc.fr.left', { n: left.length }), ...left.slice(0, SHOWN).map((s) => s + '.'), ...(left.length > SHOWN ? [t('rc.cols.more', { n: left.length - SHOWN })] : [])] : [t('rc.fr.left.none')]), t('rc.fr.engineer'), '', t('rc.fit.change.ask')];
}
export function zonesWords(state, r, marks, labels) {
  return [t('rc.fr.zones.head', { n: r.list.length }), '', ...r.list.slice(0, SHOWN).map((q) => (labels.get(q.id) || q.id) + ': ' + changeText(q.set) + '.'), ...(r.list.length > SHOWN ? [t('rc.cols.more', { n: r.list.length - SHOWN })] : []), ...endWords(state, r, marks, r.list.map((q) => q.id), labels)].join('\n');
}
export function lapWords(state, id, r, marks, labels, footName) {
  const s = r.said, name = labels.get(id) || id, low = s.column ? labels.get(s.under) || s.under : footName(s.under), long = (st, el) => Math.max(0, ...(rcBuild(st).byId.get(el)?.res.groups || []).filter((g) => g.role === 'long').map((g) => g.length));
  return [t('rc.fr.lap.head', { name, low, start: s.start, rise: s.rise, lap: s.lap, was: Math.round(s.was) }), t('rc.fr.lap.long', { name, from: Math.round(long(state, id)), to: Math.round(long(r.next, id)) }), ...(s.column ? [t('rc.fr.lap.long', { name: low, from: Math.round(long(state, s.under)), to: Math.round(long(r.next, s.under)) })] : []),
    ...endWords(state, r, marks, [id, ...(s.column ? [s.under] : [])], labels)].join('\n');
}

export function sheetFrame(it, S) {
  const { el, res, checks } = it, column = el.kind === 'column', kind = column ? frameOf(el, S) : S.frame, out = [];
  if (kind) {
    const frame = t('rc.frame.' + kind); if (S.code === 'ec2') out.push(t('rc.sheet.frame.ec', { frame })); else if (kind === 'none') out.push(t('rc.sheet.frame.none')); else if (!column || el.bars === 'imported') out.push(t('rc.sheet.frame.other', { frame }));
    else {
      out.push(kind === 'ordinary' ? t('rc.sheet.frame.plain', { frame }) : t('rc.sheet.frame', { frame, n: checks.filter((c) => ofFrame(c) && c.status === 'fail').length, ask: asked(it) }));
      if (kind !== 'ordinary') { const lb = barOf(el.long.bar).db, w = Math.min(el.w, el.d); out.push(t('rc.sheet.frame.tol', { up: Math.floor(Math.min(40, 1.5 * lb)), down: Math.floor(Math.min(75, 25 * w / 300)) })); }
    }
  }
  if (column && res.info?.start) out.push(res.info.footLap ? t('rc.sheet.start', { mm: num(res.info.start), to: num(res.info.footLap.provided), lap: num(res.info.footLap.provided - res.info.start) }) : t('rc.sheet.start.alone', { mm: num(res.info.start) }));
  if (column && el.rise !== undefined && el.top === 'splice') out.push(t('rc.sheet.rise', { mm: num(el.rise) }));
  return out;
}
export const listFrame = (state) => { const l = framesIn(state); return l.length ? [t(state.rc.settings.code === 'ec2' ? 'rc.sheet.frame.ec' : 'rc.sheet.frame.list', { frame: l.map((f) => t('rc.frame.' + f)).join(', ') })] : []; };
