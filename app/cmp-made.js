/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cmp-made.js — the production (prod-rec.js) beside two versions of a model: what was already made of the pieces a comparison names, what bringing a version back does to it, and the
 * production of two copies put together. No DOM. What was done stays what it is when the model goes back: a version does not hold it (ver-rec.js STAY).
 *
 *   madeGroups(R, S) → Map(group of a row, cmp-diff.js → { k, stage: id, load?, on?, was?, m })     of the open model S { state, built, marks }; only pieces with something made of steel (not 'drawn', 'issued')
 *       k: 'old' made before the change · 'mark' the steel is right, the mark on it is another · 'same' as it is now · 'ok' looked at after the change, still good · 'gone' the piece is not there · 'on' it is welded to another
 *   sayMade(q, state) → words      isOff(q) → is the steel there not what the model has now
 *   undoes(now, next) → { lost: [mark], good: [mark] }     pieces already made that are other ones in `next` and were right, and the other way round
 *   disagree(shared, a, b) → [{ id, m, mine: [stages], theirs: [stages], ends: { mine, theirs } }]     pieces that come out otherwise when b's entries of the log count after a's than the other way round; ends: what is done of it when that one's come last
 *   renamed(T, as) → T with the pieces of its production under other ids      withStages(S, ...others) puts back a stage somebody deleted and somebody else used
 */
import { t } from './i18n.js';
import { PROD_LISTS, STAGES, stagesOf, stageName, usesProduction } from './prod-rec.js';
import { piecesOf, revsOf, progress, replay } from './prod-state.js';
import { onLoads } from './load-list.js';

const PAPER = new Set(['drawn', 'issued']);
const lastMade = (state, st) => { let out = ''; for (const s of stagesOf(state)) if (st.has(s.id) && !PAPER.has(s.id)) out = s.id; return out || [...st.keys()].filter((s) => !PAPER.has(s)).at(-1) || ''; };
const progOf = (S) => { const pieces = piecesOf(S.state, S.built, S.marks); return { pieces, prog: progress(S.state, pieces, revsOf(S.state), S.marks) }; };

export function madeGroups(R, S) {
  const out = new Map(); if (!S.state.prodLog?.length) return out;
  const { prog } = progOf(S), on = onLoads(S.state), gone = new Map(prog.gone.map((g) => [g.id, g]));
  for (const r of R.rows) {
    const g = r.group; if (!g || out.has(g)) continue; const away = g[0] === '-', id = away ? g.slice(1) : g; if (away && R.match.way !== 'ids') continue;   // another model's piece
    const e = prog.by.get(id), stage = e && lastMade(S.state, e.st); if (!stage) continue; const bad = [...e.st].filter(([s]) => !PAPER.has(s)).flatMap(([, v]) => v.bad || []), lost = gone.get(id), ref = e.st.get(stage).ref, load = (on.get(id) || []).find((l) => l.snap);
    const k = lost ? (lost.why.on ? 'on' : 'gone') : bad.some((w) => w.k === 'changed') ? 'old' : bad.some((w) => w.k === 'mark') ? 'mark' : ref.k === 'ok' ? 'ok' : 'same';
    out.set(g, { k, stage, m: ref.m, ...(load ? { load: load.name, d: load.sent?.d || '' } : {}), ...(k === 'mark' ? { was: bad.find((w) => w.k === 'mark').was } : {}), ...(k === 'on' ? { on: lost.why.on } : {}) });
  }
  return out;
}
export const isOff = (q) => ['old', 'gone', 'on', 'mark'].includes(q?.k);
export function sayMade(q, state) {
  const s = stagesOf(state).find((x) => x.id === q.stage);
  return t('cmp.made', { stage: s ? stageName(s) : q.stage }) + (q.load ? ' ' + t(q.d ? 'cmp.made.load.day' : 'cmp.made.load', { load: q.load, date: q.d }) : '') + ' ' + t('cmp.made.' + q.k, { was: q.was || '', mark: q.on || '' });
}

export function undoes(now, next) {
  const out = { lost: [], good: [] }; if (!usesProduction(now.state) || !next.state.prodLog?.length) return out;
  const look = (S) => { const { prog } = progOf(S), away = new Set(prog.gone.map((g) => g.id)); return new Map([...prog.by].filter(([, e]) => lastMade(S.state, e.st)).map(([id, e]) => [id, { off: away.has(id) || [...e.st].some(([s, v]) => !PAPER.has(s) && v.bad?.some((w) => w.k !== 'rev')), m: [...e.st.values()].at(-1).ref.m }])); }, a = look(now), b = look(next);
  for (const [id, q] of a) { const x = b.get(id); if (!x) continue; if (!q.off && x.off) out.lost.push(q.m); else if (q.off && !x.off) out.good.push(q.m); }
  return out;
}
export const undoesText = (now, next) => { const u = undoes(now, next), some = (l) => [...new Set(l)].slice(0, 12).join(', ') + (new Set(l).size > 12 ? ' …' : ''); return [u.lost.length ? t('ver.made.lost', { n: u.lost.length, names: some(u.lost) }) : '', u.good.length ? t('ver.made.good', { n: u.good.length, names: some(u.good) }) : ''].filter(Boolean); };

// ---- the logs of two copies ----
const touched = (log) => new Set(log.flatMap((e) => [...e.ids, ...(e.to || [])]));
const sort = (e) => (e ? [...e.st].map(([s, v]) => [s, v.ref.m, v.ref.s]).sort((x, y) => (x[0] < y[0] ? -1 : 1)) : []);
export function disagree(shared, a, b) {
  const tb = touched(b), both = [...touched(a)].filter((id) => tb.has(id)); if (!both.length) return [];
  const bLast = replay([...shared, ...a, ...b]), aLast = replay([...shared, ...b, ...a]), mine = replay([...shared, ...a]), theirs = replay([...shared, ...b]), st = (m, id) => [...(m.get(id)?.st.keys() || [])];
  return both.filter((id) => JSON.stringify(sort(aLast.get(id))) !== JSON.stringify(sort(bLast.get(id)))).map((id) => ({ id, m: a.findLast((e) => e.ids.includes(id) || e.to?.includes(id)).m, mine: st(mine, id), theirs: st(theirs, id), ends: { mine: st(aLast, id), theirs: st(bLast, id) } }));
}
export function renamed(T, as) {
  const ids = (l) => [...new Set(l.map(as))], out = { ...T };
  if (T.plateNests) out.plateNests = T.plateNests.map((n) => ({ ...n, ...(n.from?.k === 'ids' ? { from: { ...n.from, v: ids(n.from.v) } } : {}), sheets: n.sheets.map((s) => ({ ...s, items: s.items.map((q) => ({ ...q, id: as(q.id) })) })), out: n.out.map((q) => ({ ...q, ids: ids(q.ids) })) }));
  if (!usesProduction(T)) return out;
  if (T.prodLog) out.prodLog = T.prodLog.map((e) => (e.to ? { ...e, ids: e.ids.map(as), to: e.to.map(as) } : { ...e, ids: ids(e.ids) }));
  for (const k of ['lots', 'bundles']) if (T[k]) out[k] = T[k].map((x) => ({ ...x, ids: ids(x.ids) }));
  if (T.loads) out.loads = T.loads.map((l) => ({ ...l, items: l.items.map((q) => ({ ...q, id: as(q.id) })), ...(l.snap ? { snap: { ...l.snap, rows: l.snap.rows.map((r) => ({ ...r, id: as(r.id), ...(r.of ? { of: r.of.map((q) => ({ ...q, id: as(q.id) })) } : {}) })) } } : {}), ...(l.got?.miss ? { got: { ...l.got, miss: ids(l.got.miss) } } : {}) }));
  return out;
}
export function withStages(S, ...others) {
  if (!S.prodStages?.length || !S.prodLog?.length) return; const have = new Set(S.prodStages.map((s) => s.id));
  for (const id of new Set(S.prodLog.flatMap((e) => e.st))) if (!have.has(id)) { const s = others.flatMap((o) => o.prodStages || []).concat(STAGES).find((x) => x.id === id); if (s) { have.add(id); S.prodStages.push(structuredClone(s)); } }
}
/** A record of the production in words, for the lists of a merge. */
export function sayRecord(list, x, state) {
  if (list !== 'prodLog') return t('cmp.l.' + list) + ' ' + (x?.name || '');
  const st = stagesOf(state), names = (x?.st || []).map((id) => st.find((s) => s.id === id)).filter(Boolean).map(stageName).join(', '); return [t('cmp.l.prodLog'), x?.m, x?.ids.length > 1 ? '× ' + x.ids.length : '', '·', t('cmp.made.k.' + (x?.k || 'on'), { stages: names }), x?.d || ''].filter(Boolean).join(' ');
}
export const isProd = (list) => PROD_LISTS.includes(list) || list === 'plateNests';
