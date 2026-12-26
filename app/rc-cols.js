/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-cols.js — what it would change in the bars, the checks and the marks when a project says that the bars of its columns bend into the lap of a narrower column above (rc/crank.js: settings.crank) or
 * what ties they have in their joints with beams (rc/joint-ties.js: settings.jointTies), or one column that it does so or not. No DOM.
 *
 *   colsNext(state, { crank } | { jointTies } | { id, crank }) → the state as it would be; the one given stays as it is. null: not said
 *   colsChange(state, next, marks?, built?) → { list: [{ id, kind, said: [text] }], told: [{ id, said }], pass, fail, marks: { n, changed }, sent }
 *        list: columns and beams with other bars or lengths, and what is said of each; told: those that keep their bars and are told that something has no answer; pass and fail: checks that would turn;
 *        marks(state, next, built) = sheet-gen-ui.js barChange; built: { was, now }, what rcBuild made of the two already; sent: lists of bars that went out
 *   colsWords(change, labels) → the question asked first, '' when nothing would change
 *   colsMakes(state) → how many columns and beams have other bars because of it: without it they would be others (bars2.js, the copy for 0.10)
 */
import { t } from './i18n.js';
import { rcBuild } from './rc-detail.js';

const SHOWN = 8, KEYS = ['crank', 'jointTies'];
const bars = (it) => JSON.stringify(it.res.groups.map((g) => [g.role, g.bar, g.shape, g.polys])), QUIET = new Set(['crank-same', 'crank-no', 'crank-force', 'crank-ec', 'jt-ec']);
/** What is said of a column in one line; the rest is in its checks. */
const LINE = { crank: 'crank', 'crank-below': 'below', jt: 'jt', 'jt-left': 'jt-left', 'jt-tight': 'jt-tight', 'jt-few': 'jt-few', 'crank-cover': 'crank-cover' }, kept = (c) => !/^jt-/.test(c.code) || LINE[c.code];
const short = (checks) => [...new Set(checks.filter((c) => c.status !== 'ok' && /^(crank|jt)/.test(c.code) && !QUIET.has(c.code) && kept(c)).map((c) => t('rc.cols.line.' + (LINE[c.code] || 'refused'), c.vars)))];
const without = (o, k) => { const { [k]: was, ...rest } = o; return rest; };

export function colsNext(state, patch) {
  if (!state.rc) return state; const rc = state.rc, { id } = patch;
  if (id) return { ...state, rc: { ...rc, elements: rc.elements.map((e) => (e.id !== id ? e : typeof patch.crank === 'boolean' ? { ...e, crank: patch.crank } : without(e, 'crank'))) } };
  let settings = rc.settings; for (const k of KEYS) if (k in patch) settings = patch[k] === null || patch[k] === undefined ? without(settings, k) : { ...settings, [k]: patch[k] };
  return { ...state, rc: { ...rc, settings } };
}

export function colsChange(state, next, marks = null, built = null) {
  const a = built?.was || rcBuild(state), b = built?.now || rcBuild(next), out = { list: [], told: [], pass: 0, fail: 0, marks: { n: 0, changed: 0 }, sent: state.barLists?.length || 0 };
  for (const it of a.items) {
    const { el } = it; if (el.kind !== 'column' && el.kind !== 'beam') continue;
    const now = b.byId.get(el.id), had = new Map(it.checks.map((c) => [c.id, c])), same = (c) => JSON.stringify([had.get(c.id)?.code, had.get(c.id)?.vars]) === JSON.stringify([c.code, c.vars]);   // what it says already is no news
    for (const c of now.checks) { const w = had.get(c.id)?.status || 'ok'; if (w === 'fail' && c.status === 'ok') out.pass++; if (w !== 'fail' && c.status === 'fail') out.fail++; }
    for (const c of it.checks) if (c.status === 'fail' && !now.checks.some((q) => q.id === c.id)) out.pass++;
    const said = short(now.checks.filter((c) => !same(c)));
    if (bars(it) !== bars(now)) out.list.push({ id: el.id, kind: el.kind, said }); else if (said.length) out.told.push({ id: el.id, said });
  }
  if (marks && out.list.length) out.marks = marks(state, next, { was: a, now: b });
  return out;
}

export function colsWords(c, labels) {
  if (!c.list.length && !c.told.length) return '';
  const name = (id) => labels.get(id) || id, count = (k) => c.list.filter((q) => q.kind === k).length, lines = (l) => [...l.slice(0, SHOWN).map((q) => name(q.id) + ': ' + (q.said.length ? q.said.join('; ') : t('rc.fit.change.plain')) + '.'), ...(l.length > SHOWN ? [t('rc.cols.more', { n: l.length - SHOWN })] : [])];
  return [t('rc.cols.change', { n: count('column'), beams: count('beam') }), t('rc.fit.change.checks', { fail: c.fail, pass: c.pass }), t('rc.fit.change.marks', { n: c.marks.n, changed: c.marks.changed }), ...(c.sent && c.list.length ? [t('rc.fit.change.sent', { n: c.sent })] : []), '',
    ...lines(c.list), ...(c.told.length ? ['', t('rc.cols.told', { n: c.told.length }), ...lines(c.told)] : []), '', t('rc.fit.change.ask')].filter((s, i, l) => s || l[i - 1]).join('\n');
}

export function colsMakes(state) {
  const rc = state.rc; if (!rc || !(KEYS.some((k) => rc.settings[k] !== undefined) || rc.elements.some((e) => e.crank === true))) return 0;
  return colsChange(state, { ...state, rc: { ...rc, settings: Object.fromEntries(Object.entries(rc.settings).filter(([k]) => !KEYS.includes(k))), elements: rc.elements.map((e) => without(e, 'crank')) } }).list.length;
}
