/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-frame.js — the columns and beams of moment frames (rc/seismic.js, rc/seismic-beam.js): what it would change to put the end zones that the chosen frame asks for, to bring the lap at the foot of a column to the
 * middle of its height, or to keep the laps of a beam out of its joints and zones, and the words that every sheet and list carries where a frame was chosen. Nothing here writes: the person is asked first (rc-frame-ui.js), and the change is an ordinary one that can be undone. No DOM.
 *
 *   zonesNext(state, ids, kind?) → { kind, next, edits: [{ id, patch }], list: [{ id, set }], why: [{ id, why }], left: [{ id, said: [text] }], cure: [id], built }        kind: 'column', or 'beam' · set: seismic.js zonesFor or seismic-beam.js beamZones, what changes in each
 *        left: the zones of these columns that would still not be so, as drawn · cure: those of them that would be so with ties in the joints (settings.jointTies), or beams with stirrups that stop at the columns (settings.fit): without it they run on and no zone begins at a face · built: { was, now }, rcBuild of the two, for the words that follow
 *   lapNext(state, id) → { next, edits, foots: [{ id, patch }], said: { … } } | { why, vars }                the lap with the bars from below: the column begins its bars higher, what stands under it lets its own go on further
 *   beamLapNext(state, id) → { next, edits, said: { lo, list } } | { why, vars }                      the laps of a beam out of its joints and of twice its depth beside them (its lap plan's zones); refused where one of them does not fit
 *   beamLapWords(state, id, r, marks, labels), zonesWords(state, r, marks, labels), lapWords(state, id, r, marks, labels) → the question asked first
 *   asked(it) → how many checks of the frame wait for something that nobody said · failing(it) → [text]      what of the frame is not so
 *   leftWords(r, labels) → [text]                what is left of the zones and what would cure it, for when nothing would change
 *   opposed(state) → does the project leave joints without ties, for a frame that resists no earthquake, and is a column of it of an intermediate or special one
 *   framesIn(state) → [frame]                    the frames chosen in it
 *   sheetFrame(it, settings) → [text]            the lines for the sheet of an element · listFrame(state) → [text]      for the bending list · frameRows(state, width) → [[text, '', …]]      the same as rows under a table in a CSV file
 *   frameMakes(state) → how many columns begin their bars higher or let them go on further: without it they would be others (bars2.js)
 */
import { t } from './i18n.js';
import { rcBuild, checkText, ctxOf, barOf, mergeInto } from './rc-detail.js';
import { startersBelow, codeOpts } from './rc/elements.js';
import { columnsAbove } from './rc/crank.js';
import { colsChange } from './rc-cols.js';
import { FRAMES, ZONES, frameOf, zonesFor, lapPlace, lapLeast } from './rc/seismic.js';
import { cleanLapPlan, MAX_AT } from './rc/laps.js';
import { BEAM_ZONES, beamZones, beamLapFree } from './rc/seismic-beam.js';

const SHOWN = 8, ofFrame = (c) => /^fr-/.test(c.code), num = (v) => String(Math.round(v * 10) / 10);
export const failing = (it) => it.checks.filter((c) => ofFrame(c) && c.status === 'fail').map((c) => checkText(c));
export const asked = (it) => it.checks.filter((c) => c.ask).length;
const moment = (el, S) => ['intermediate', 'special'].includes(frameOf(el, S)), strict = (el, S) => el.kind === 'column' && moment(el, S);
export const beamsIn = (state) => (state.rc?.elements || []).filter((e) => e.kind === 'beam' && moment(e, state.rc.settings)).length;
export const opposed = (state) => { const S = state.rc?.settings; return !!S && S.code !== 'ec2' && S.jointTies === 'open' && state.rc.elements.some((e) => strict(e, S)); };
export const framesIn = (state) => { const S = state.rc?.settings; return S ? [...FRAMES].filter((f) => S.frame === f || state.rc.elements.some((e) => e.frame === f)) : []; };
export const frameMakes = (state) => (state.rc?.elements || []).filter((e) => e.kind !== 'wall' && (e.start !== undefined || e.rise !== undefined)).length;
const merged = (e, patch) => { if (e.kind === 'beam') { const { stir, ...more } = patch, out = mergeInto(e, { ...more, ...(stir ? { stir } : {}) }); if (!out.stir.rule) delete out.stir.rule; if (!out.stir.ends.rule) delete out.stir.ends.rule; return out; } const ties = patch.ties ? { ...e.ties, ...patch.ties, ends: { ...e.ties.ends, ...(patch.ties.ends || {}) } } : e.ties; if (ties && !ties.rule) delete ties.rule; if (ties?.ends && !ties.ends.rule) delete ties.ends.rule; return { ...e, ...patch, ties }; };
const withEdits = (state, edits, foots = []) => ({ ...state, rc: { ...state.rc, elements: state.rc.elements.map((e) => { const q = edits.find((x) => x.id === e.id); return q ? merged(e, q.patch) : e; }) },
  ...(foots.length ? { footings: state.footings.map((f) => { const q = foots.find((x) => x.id === f.id); return q ? { ...f, ...q.patch, starters: { ...f.starters, ...(q.patch.starters || {}) } } : f; }) } : {}) });
const optsOf = (S, el, info, ctx) => codeOpts(S, { cover: el.cover + ctx.bars.get(el.ties.bar).db, clear: info.clear, confined: true });

export function zonesNext(state, ids = null, kind = 'column') {
  const beam = kind === 'beam', codes = beam ? BEAM_ZONES : ZONES, out = { kind, next: state, edits: [], list: [], why: [], left: [], cure: [], built: null }, seen = []; if (!state.rc) return out;
  const rb = rcBuild(state), S = state.rc.settings, ctx = ctxOf(state, S);
  for (const { el, res } of rb.items) {
    if ((ids && !ids.includes(el.id)) || el.kind !== kind || el.bars === 'imported' || !res.info?.frame || !moment(el, S)) continue;
    const r = beam ? beamZones(el, res, ctx) : zonesFor(el, res.info, ctx, startersBelow(el, ctx)); if (r.why) { out.why.push({ id: el.id, why: r.why }); continue; }
    seen.push({ el, set: r.set, patch: r.patch }); }
  // The ties are shared out evenly, so what is drawn is a little closer than what is typed, and half of that is less: look at the drawn ones, as they are with ties in the joints, and bring the first one nearer until it is so.
  const make = () => { out.edits = seen.filter((q) => q.set.length).map((q) => ({ id: q.el.id, patch: q.patch })); out.next = out.edits.length ? withEdits(state, out.edits) : state; };
  const inJoints = (st) => (beam ? (S.fit ? st : { ...st, rc: { ...st.rc, settings: { ...st.rc.settings, fit: 'x' } } }) : S.jointTies ? st : { ...st, rc: { ...st.rc, settings: { ...st.rc.settings, jointTies: 'put' } } }), off = (it) => it.checks.filter((c) => c.status === 'fail' && codes.includes(c.code)), cured = beam ? S.fit : S.jointTies, drawn = () => (cured ? now : rcBuild(inJoints(out.next)));   // as they are where the zones can begin at the faces
  make(); let now = out.edits.length ? rcBuild(out.next) : rb, best = null; const bad = () => seen.filter((q) => off(now.byId.get(q.el.id)).length);
  for (let i = 0; !beam && i < 6 && bad().length; i++) {
    best = drawn(); let more = false;
    for (const q of bad()) {
      const c = off(best.byId.get(q.el.id)).filter((x) => x.code === 'fr-first'); if (!c.length) continue;
      const T = q.el.ties, was = q.patch.ties.first ?? T.first, first = Math.max(10, Math.min(was, Math.floor(Math.min(...c.map((x) => x.req.value)) / 5 + 1e-6) * 5)); if (first >= was) continue;
      q.patch.ties.first = first; q.set = [...q.set.filter((x) => x.key !== 'first'), { key: 'first', from: T.first, to: first }]; more = true;
    }
    if (!more) break; make(); now = rcBuild(out.next); best = null;
  }
  // A lap may begin inside a zone that reaches further than twice the depth: the stirrups of the zones are then over a lap too, and that asks for less between them.
  if (beam && bad().some((q) => off(now.byId.get(q.el.id)).some((c) => c.code === 'fr-b-lap-s'))) {
    best = drawn(); let more = false;
    for (const q of bad()) {
      const c = off(best.byId.get(q.el.id)).filter((x) => x.code === 'fr-b-lap-s'), T = q.el.stir, now_ = q.patch.stir.ends || T.ends, most = Math.min(...c.map((x) => x.req.value)), s = Math.max(40, Math.floor(most / 5 + 1e-6) * 5); if (!c.length || now_.s <= s || !c.some((x) => x.found.value <= now_.s + 1)) continue;
      q.patch.stir.ends = { ...now_, s }; q.set = [...q.set.filter((x) => x.key !== 'ends'), { key: 'ends-lap', from: T.ends.s, to: s }]; more = true;
    }
    if (more) { make(); now = rcBuild(out.next); best = null; }
  }
  if (bad().length) { best ||= drawn(); for (const { el } of bad()) { out.left.push({ id: el.id, said: off(now.byId.get(el.id)).map((c) => checkText(c)) }); if (!cured && !off(best.byId.get(el.id)).length) out.cure.push(el.id); } }
  out.list = seen.filter((q) => q.set.length).map((q) => ({ id: q.el.id, set: q.set })); out.built = { was: rb, now };
  return out;
}

/**
 * Centres for the laps of a beam between the places without laps; null: there are none. runs: [{ x0, x1, leg, lap }], one for each face that has laps: where its bars begin and end, what a hook adds, how long its laps are.
 * Forward: every place that the first, the second… lap can have, whatever the ones before it do; as few as reach the end. Then back from the last, each as near the middle of its gap as those after it let it be.
 */
function lapCentres(free, runs, stock) {
  const lap = Math.max(...runs.map((r) => r.lap)), most = stock - 1 - lap, x0 = Math.max(...runs.map((r) => r.x0)), x1 = Math.min(...runs.map((r) => r.x1)), firstMost = Math.min(...runs.map((r) => stock - 1 - r.leg + r.x0 - r.lap / 2)), lastLeast = Math.max(...runs.map((r) => r.x1 + r.leg + r.lap / 2 - stock + 1));
  const gaps = []; let s = x0; for (const z of [...free].sort((a, b) => a.from - b.from)) { if (Math.min(z.from, x1) - s >= lap) gaps.push([s + lap / 2, Math.min(z.from, x1) - lap / 2]); s = Math.max(s, z.to); } if (x1 - s >= lap) gaps.push([s + lap / 2, x1 - lap / 2]);
  const within = (l, lo, hi) => l.map(([a, b]) => [Math.max(a, lo), Math.min(b, hi)]).filter(([a, b]) => b >= a), steps = [within(gaps, -Infinity, firstMost)]; if (most < lap) return null;
  while (!within(steps.at(-1), lastLeast, Infinity).length) {
    const l = steps.at(-1).flatMap(([a, b]) => within(gaps, a + lap, b + most)).sort((p, q) => p[0] - q[0]), next = []; for (const q of l) { const p = next.at(-1); if (p && q[0] <= p[1]) p[1] = Math.max(p[1], q[1]); else next.push([...q]); }
    if (!next.length || steps.length >= MAX_AT) return null; steps.push(next);
  }
  const out = []; let lo = lastLeast, hi = Infinity; for (let i = steps.length - 1; i >= 0; i--) {
    const even = x0 + (x1 - x0) * (i + 1) / (steps.length + 1), best = within(steps[i], lo - 0.06, hi + 0.06).map(([a, b]) => { const g = gaps.find((q) => q[0] <= a + 0.1 && q[1] >= b - 0.1), mid = (g[0] + g[1]) / 2, c = Math.min(b, Math.max(a, mid)), five = Math.round(c / 5) * 5; return { c: five >= a && five <= b ? five : c, off: Math.round(Math.abs(c - mid) / 50), far: Math.abs(c - even) }; }).sort((p, q) => p.off - q.off || p.far - q.far)[0];
    out.unshift(Math.round(best.c * 10) / 10); lo = best.c - most; hi = best.c - lap;
  }
  return out;
}
export function beamLapNext(state, id) {
  const el = state.rc.elements.find((e) => e.id === id), rb = rcBuild(state), it = rb.byId.get(id), of = (q) => q.checks.filter((c) => /^fr-b-lap-(joint|zone)$/.test(c.code)); if (!it?.res.info?.frame) return { why: 'none' };
  const info = it.res.info, r = beamLapFree(el, info), main = (q) => q.res.laps.filter((l) => !l.above); if (r.why) return r; if (!main(it).length) return { why: 'laps' }; if (!of(it).length) return { why: 'same' };
  const attempt = (more) => { const edits = [{ id, patch: { lapPlan: { ...cleanLapPlan(el.lapPlan), free: r.free, ...more } } }], next = withEdits(state, edits), built = { was: rb, now: rcBuild(next) }, now = built.now.byId.get(id); return { edits, next, built, laps: main(now), left: [...of(now), ...now.checks.filter((c) => ['lap-long', 'lap-past', 'lap-out', 'stock'].includes(c.code) && c.status !== 'ok' && !it.checks.some((q) => q.id === c.id))] }; };
  const L = info.frame.L, stock = rb.settings.stock, runsOf = (laps) => ['top', 'bot', 'skin'].flatMap((role) => { const l = laps.filter((q) => q.role === role), b = info[role === 'skin' ? 'bot' : role]; return l.length ? [{ role, x0: b.x0, x1: b.x1, leg: role === 'skin' ? 0 : b.leg, lap: Math.max(...l.map((q) => q.provided)) }] : []; });
  let best = attempt({}), at = null;
  if (best.left.length) {   // a lap inside a column is longer than one between stirrups: its length away from the joints is read from a first try there
    const all = r.free.filter((z) => z.role === 'all'), was = runsOf(main(it)), probe = lapCentres(all, was.map((q) => ({ ...q, lap: Math.min(q.lap, 300) })), stock), away = probe && runsOf(attempt({ mode: 'at', at: probe }).laps), out = was.map((q) => away?.find((p) => p.role === q.role) || q);
    search: for (const runs of [out, was]) for (const free of r.free.length > all.length ? [r.free, all] : [all]) { const c = lapCentres(free, runs, stock), q = c && attempt({ mode: 'at', at: c }); if (q && !q.left.length) { best = q; at = c; break search; } }
  }
  if (best.left.length) return { why: 'fit', vars: { said: [...new Set(best.left.map((c) => checkText(c)))].slice(0, 2).join('; ') } };
  return { next: best.next, edits: best.edits, built: best.built, said: { lo: 2 * el.h, at, list: r.free.filter((z) => z.role === 'all').map((z) => Math.max(0, Math.round(z.from)) + '–' + Math.round(Math.min(z.to, L))).join(', ') } };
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
const changeText = (set, beam) => set.map((q) => t('rc.fr.to.' + (beam && !['len', 'ends', 'mid'].includes(q.key) ? 'b-' : '') + q.key, { from: num(Number(q.from) || 0), to: num(Number(q.to) || 0) })).join('; ');
const cureWords = (r, labels) => (r.cure?.length ? [t(r.kind === 'beam' ? 'rc.fr.cure-b' : 'rc.fr.cure', { names: r.cure.slice(0, SHOWN).map((id) => labels.get(id) || id).join(', ') + (r.cure.length > SHOWN ? ', …' : ''), setting: t(r.kind === 'beam' ? 'rc.set.fit' : 'rc.set.jointTies'), put: t('rc.jointties.put') })] : []);
export const leftWords = (r, labels) => { const all = r.left.flatMap((q) => q.said.map((s) => (labels.get(q.id) || q.id) + ': ' + s + '.')); return all.length ? [t(r.kind === 'beam' ? 'rc.fr.zones.still-b' : 'rc.fr.zones.still', { n: all.length }), ...all.slice(0, 3), ...(all.length > 3 ? [t('rc.cols.more', { n: all.length - 3 })] : []), ...cureWords(r, labels)] : []; };
/** What it was and what it would be, built once for all that is said of it. */
const builds = (state, r) => (r.built ||= { was: rcBuild(state), now: rcBuild(r.next) });
function endWords(state, r, marks, ids, labels) {
  const { was: old, now: rb } = builds(state, r), c = colsChange(state, r.next, marks, r.built), name = (id) => labels.get(id) || id, bad = (it) => it.checks.filter((q) => q.status === 'fail' && !ofFrame(q));
  const fresh = rb.items.flatMap((it) => { const had = new Set(bad(old.byId.get(it.el.id)).map((q) => q.code)); return bad(it).filter((q) => !had.has(q.code)).map((q) => name(it.el.id) + ': ' + checkText(q)); });   // what else would not be so any more, in words
  const left = ids.flatMap((id) => { const it = rb.byId.get(id); return it ? failing(it).map((s) => name(id) + ': ' + s) : []; }), rest = rb.items.filter((it) => !ids.includes(it.el.id) && failing(it).length).map((it) => name(it.el.id));   // beams and columns of the frame that this does not change and that fail all the same
  return ['', t('rc.fit.change.checks', { fail: c.fail, pass: c.pass }), ...fresh.slice(0, SHOWN).map((s) => s + '.'), ...(fresh.length > SHOWN ? [t('rc.cols.more', { n: fresh.length - SHOWN })] : []), t('rc.fit.change.marks', { n: c.marks.n, changed: c.marks.changed }), ...(c.sent ? [t('rc.fit.change.sent', { n: c.sent })] : []),
    '', ...(left.length ? [t('rc.fr.left', { n: left.length }), ...left.slice(0, SHOWN).map((s) => s + '.'), ...(left.length > SHOWN ? [t('rc.cols.more', { n: left.length - SHOWN })] : [])] : [t(rest.length ? 'rc.fr.left.none-here' : 'rc.fr.left.none')]), ...(rest.length ? [t('rc.fr.left.rest', { n: rest.length, names: rest.slice(0, SHOWN).join(', ') + (rest.length > SHOWN ? ', …' : '') })] : []), ...cureWords(r, labels), t('rc.fr.engineer'), '', t('rc.fit.change.ask')];
}
/** The beams in which no zones can be put, and why. */
export const outOf = (r, labels) => ['none', 'fy'].map((w) => [w, r.why.filter((q) => q.why === w).map((q) => labels.get(q.id) || q.id)]).filter(([, l]) => l.length).map(([w, l]) => t(w === 'fy' ? 'rc.fr.zones.fy' : 'rc.fr.zones.none-b', { names: l.slice(0, 6).join(', ') + (l.length > 6 ? ', +' + (l.length - 6) : '') })).join('\n');
export function zonesWords(state, r, marks, labels) {
  return [t(r.kind === 'beam' ? 'rc.fr.zones.head-b' : 'rc.fr.zones.head', { n: r.list.length }), '', ...r.list.slice(0, SHOWN).map((q) => (labels.get(q.id) || q.id) + ': ' + changeText(q.set, r.kind === 'beam') + '.'), ...(r.list.length > SHOWN ? [t('rc.cols.more', { n: r.list.length - SHOWN })] : []), ...(r.kind === 'beam' && r.why.length ? ['', outOf(r, labels)] : []), ...endWords(state, r, marks, r.list.map((q) => q.id), labels)].join('\n');
}
export function lapWords(state, id, r, marks, labels, footName) {
  const s = r.said, name = labels.get(id) || id, low = s.column ? labels.get(s.under) || s.under : footName(s.under), B = builds(state, r), long = (rb, el) => Math.max(0, ...(rb.byId.get(el)?.res.groups || []).filter((g) => g.role === 'long').map((g) => g.length));
  return [t('rc.fr.lap.head', { name, low, start: s.start, rise: s.rise, lap: s.lap, was: Math.round(s.was) }), t('rc.fr.lap.long', { name, from: Math.round(long(B.was, id)), to: Math.round(long(B.now, id)) }), ...(s.column ? [t('rc.fr.lap.long', { name: low, from: Math.round(long(B.was, s.under)), to: Math.round(long(B.now, s.under)) })] : []),
    ...endWords(state, r, marks, [id, ...(s.column ? [s.under] : [])], labels)].join('\n');
}

export function beamLapWords(state, id, r, marks, labels) {
  const name = labels.get(id) || id, B = builds(state, r), bars = (rb) => { const l = (rb.byId.get(id)?.res.groups || []).filter((g) => ['top', 'bot', 'skin'].includes(g.role)); return [Math.round(Math.max(0, ...l.map((g) => g.length))), l.reduce((n, g) => n + g.count, 0)]; }, [from, was] = bars(B.was), [to, now] = bars(B.now);
  return [t('rc.fr.lap-b.head', { name, lo: r.said.lo, list: r.said.list }), ...(r.said.at ? [t('rc.fr.lap-b.at', { list: r.said.at.map(Math.round).join(', ') })] : []), t('rc.fr.lap-b.longest', { name, from, to, was, now }), ...endWords(state, r, marks, [id], labels)].join('\n');
}

export function sheetFrame(it, S) {
  const { el, res, checks } = it, column = el.kind === 'column', beam = el.kind === 'beam', kind = column || beam ? frameOf(el, S) : S.frame, out = [];
  if (kind) {
    const frame = t('rc.frame.' + kind); if (S.code === 'ec2') out.push(t('rc.sheet.frame.ec', { frame })); else if (kind === 'none') out.push(t('rc.sheet.frame.none')); else if ((!column && !beam) || el.bars === 'imported') out.push(t('rc.sheet.frame.other', { frame }));
    else {
      out.push(kind === 'ordinary' ? t('rc.sheet.frame.plain', { frame }) : t(beam ? 'rc.sheet.frame-b' : 'rc.sheet.frame', { frame, n: checks.filter((c) => ofFrame(c) && c.status === 'fail').length, ask: asked(it) }));
      if (beam && kind === 'special') { const at = [...new Set(res.laps.filter((l) => !l.above).map((l) => Math.round(l.at)))].sort((p, q) => p - q); if (at.length) out.push(t('rc.sheet.frame.laps-b', { list: at.slice(0, 12).join(', ') + (at.length > 12 ? ', +' + (at.length - 12) : '') })); }
      if (kind !== 'ordinary') { const lb = beam ? Math.min(barOf(el.top.bar).db, barOf(el.bot.bar).db) : barOf(el.long.bar).db, w = Math.min(el.w, beam ? el.h : el.d); out.push(t(beam ? 'rc.sheet.frame.tol-b' : 'rc.sheet.frame.tol', { up: Math.floor(Math.min(40, 1.5 * lb)), down: Math.floor(Math.min(75, 25 * w / 300)) })); }
    }
  }
  if (column && res.info?.start) out.push(res.info.footLap ? t('rc.sheet.start', { mm: num(res.info.start), to: num(res.info.footLap.provided), lap: num(res.info.footLap.provided - res.info.start) }) : t('rc.sheet.start.alone', { mm: num(res.info.start) }));
  if (column && el.rise !== undefined && el.top === 'splice') out.push(t('rc.sheet.rise', { mm: num(el.rise) }));
  return out;
}
export const listFrame = (state) => { const l = framesIn(state); return l.length ? [t(state.rc.settings.code === 'ec2' ? 'rc.sheet.frame.ec' : 'rc.sheet.frame.list', { frame: l.map((f) => t('rc.frame.' + f)).join(', ') })] : []; };
export const frameRows = (state, width = 1) => listFrame(state).map((s) => [s, ...Array(Math.max(0, width - 1)).fill('')]);
