/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc-check-ui.js — the panel of the AISC 360-22 strength check of one connection (app/aisc/): how it is checked and its load cases (`c.design`), the table of limit states, what is not
 * checked and why, the assumptions, and the report as PDF and CSV. A calculation aid: every place here says that an engineer must review it.
 *
 *   aiscBlock(ctx, conn, { publish, useEn }) → node      ctx (conn-props-ui.js): { ST, edit, field, numIn, textIn, selectIn, print, download }; publish(id, problems): the shared Problems list;
 *                                                        useEn: what "check to EN 1993-1-8 instead" does, or null for a kind EN does not know
 *   aiscProblems(conn, res, set, label) → the Problems of what is over 1
 */
import { el } from './ui-util.js';
import { t as say } from './i18n.js';
import { connTitle, namer } from './conn-names.js';
import { localDay } from './numtext.js';
import { frameOf, ANALYSIS_DEFAULTS } from './analysis.js';
import { seismicOf } from './conn-seismic.js';
import { cleanDesign } from './conn-design.js';
import { checkCases } from './aisc/check.js';
import { seismicFields } from './aisc-seismic-ui.js';
import { sizeButtons } from './conn-size-ui.js';
import { ancFields, ancStart, ancPicture, ancButtons } from './aisc-anchor-ui.js';
import { solvedCases, worstCases } from './aisc/solved.js';
import * as R from './aisc/report.js';

const MAX = 50;

export function aiscProblems(conn, res, set = 'si', label = conn.id, combo = '', t = say) {
  return res.rows.filter((r) => r.status === 'fail').map((r) => {
    const vars = { label, component: R.lsText(r, t) + ', ' + R.placeText(r, t), pct: Number.isFinite(r.ratio) ? Math.round(r.ratio * 100) : '∞' }, more = r.note === 'weld-58' ? ' ' + ((x) => x[0].toUpperCase() + x.slice(1) + '.')(R.noteText(r, t, set)) : '';
    return { id: 'joint:' + conn.id + ':' + r.id + ':' + r.place, code: 'joint.over', severity: 'error', msg: { key: 'aisc.prob.over', vars }, text: t('aisc.prob.over', vars) + more, about: [{ kind: 'conn', id: conn.id, label }], source: { kind: 'check', name: 'detailcraft.joints' },
      found: { value: Math.round(r.ratio * 1000) / 1000, unit: 'Ru/Rn' }, req: { op: '<=', value: 1, unit: 'Ru/Rn' }, ...(combo || r.caseName ? { part: combo || r.caseName } : {}) };
  });
}

function rowsTable(res, set, many, t) {
  const wide = ['ref', 'req', 'avail'], cols = ['ls', 'ratio', ...wide], done = res.rows.filter((r) => r.status !== 'not-checked').sort((a, b) => b.ratio - a.ratio);
  return el('table', { className: 'dc-table fa-table dc-joint-table', 'data-aisc-table': '' }, el('thead', {}, el('tr', {}, ...cols.map((k) => el('th', { scope: 'col', className: wide.includes(k) ? 'dc-joint-wide' : '' }, t('aisc.col.' + k))))),
    el('tbody', {}, ...done.map((r) => el('tr', { className: r.status === 'fail' ? 'is-hard' : '', 'data-aisc-row': r.id, 'data-place': r.place, 'data-ratio': r.ratio.toFixed(4), title: R.inputsText(r, res.method, set) },
      el('td', {}, R.lsText(r, t) + ', ' + R.placeText(r, t), el('small', { className: 'dc-joint-clause' }, r.phi === null ? R.needText(r, set) + ', ' + R.availText(r, t, set) : t('aisc.of', { a: R.needText(r, set), b: R.availText(r, t, set) })), el('small', { className: 'dc-joint-clause' }, R.refText(r)), ...(r.note || (many && (r.caseName || r.seis)) ? [el('small', { className: 'dc-aisc-note' }, [R.noteText(r, t, set), many ? r.caseName || (r.seis ? t('aisc.seis.rows') : '') : ''].filter(Boolean).join('; '))] : [])),
      el('td', { className: 'dc-num-cell' }, R.ratioText(r.ratio)), el('td', { className: 'dc-joint-wide' }, R.refText(r)), el('td', { className: 'dc-num-cell dc-joint-wide' }, R.needText(r, set)), el('td', { className: 'dc-num-cell dc-joint-wide' }, R.availText(r, t, set))))));
}

export function aiscBlock(ctx, conn, { publish = null, useEn = null } = {}) {
  const { ST, edit, field, numIn, textIn, selectIn, print } = ctx, state = ST.model.state, t = namer(state, ST.marks), set = R.unitSet(ST.inForce?.dims), d = conn.design || {}, cases = d.cases || [];
  const box = el('div', { className: 'dc-block dc-joint', 'data-aisc-check': conn.id });
  const save = (patch) => edit(t('aisc.undo'), (tx) => tx.setConnFields(conn.id, { design: cleanDesign({ ...d, ...patch }) }));
  const choice = (list, own, dflt) => [...(own === undefined ? [['', t('aisc.f.default', { v: list.find(([v]) => v === dflt)[1] })]] : []), ...list];
  const pick = (key, list, own, dflt, put) => field(t(key), selectIn(choice(list, own, dflt), own ?? '', (v) => { if (v !== '') save(put(v)); }));
  const typed = (key, kind, v, put) => field(t(key, { u: R.typedName(kind, set) }), numIn(Math.round(R.toShown(v || 0, kind, set) * 1000) / 1000, (x) => save(put(x > 0 ? R.fromShown(x, kind, set) : null)), { min: 0 }));
  box.append(el('p', { className: 'dc-sub' }, t('aisc.title')), el('p', { className: 'dc-note', 'data-aisc-aid': '' }, t('aisc.aid') + ' ' + t('aisc.scope')));

  const grid = el('div', { className: 'dc-props' }), base = conn.type === 'baseplate', cast = conn.type === 'embed';
  grid.append(...pick('aisc.f.method', ['LRFD', 'ASD'].map((k) => [k, t('aisc.f.method.' + k)]), d.method, 'LRFD', (method) => ({ method })), ...pick('aisc.f.thread', ['N', 'X'].map((k) => [k, t('aisc.f.thread.' + k)]), d.thread, 'N', (thread) => ({ thread })));
  if (!base) grid.append(...field(t('aisc.f.slip'), selectIn(['no', 'A', 'B'].map((k) => [k, t('aisc.f.slip.' + k)]), d.slip?.class || 'no', (v) => save({ slip: v === 'no' ? null : { class: v, ns: d.slip?.ns || 1 } }))),
    ...pick('aisc.f.deform', ['1', '0'].map((k) => [k, t('aisc.f.deform.' + k)]), d.deform === undefined ? undefined : d.deform ? '1' : '0', '1', (v) => ({ deform: v === '1' })), ...pick('aisc.f.bolt', ['ic', 'elastic'].map((k) => [k, t('aisc.f.m.' + k)]), d.boltMethod, 'ic', (boltMethod) => ({ boltMethod })));
  grid.append(...pick('aisc.f.weld', ['elastic', 'ic'].map((k) => [k, t('aisc.f.m.' + k)]), d.weldMethod, 'elastic', (weldMethod) => ({ weldMethod })), ...typed('aisc.f.fexx', 'stress', d.fexx || 482.63, (fexx) => ({ fexx })));
  if (base) grid.append(...typed('aisc.f.fc', 'stress', d.fc, (fc) => ({ fc })), ...typed('aisc.f.a2', 'area', d.a2, (a2) => ({ a2 })));
  if (conn.type === 'moment' || conn.type === 'endplate' || seismicOf(conn)) grid.append(...field(t('aisc.f.pr', { u: R.typedName('force', set) }), numIn(d.pr === undefined ? NaN : Math.round(R.toShown(d.pr, 'force', set) * 1000) / 1000, (x) => save({ pr: Number.isFinite(x) ? R.fromShown(x, 'force', set) : undefined }), { min: 0, empty: true })));
  box.append(grid); { const seis = seismicFields({ conn, d, built: ST.built, state, set, field, numIn, selectIn, save, t }); if (seis) box.append(seis); }
  if (base || cast) box.append(d.anc ? ancFields({ base, typedOnly: cast, anc: d.anc, put: (anc) => save({ anc }), field, numIn, textIn, selectIn, set, t }) : ancStart({ onclick: () => save({ anc: base && conn.extra?.footing ? {} : { from: 'typed' } }), t }));

  // the load cases
  const braces = conn.braces || [], pull = (c, id) => c?.braces?.[id] ?? (braces.length === 1 ? c?.N : undefined) ?? conn.extra?.braces?.[id]?.P ?? 0;   // a gusset: a force for each brace
  const setCase = (i, patch) => save({ cases: cases.map((c, k) => (k === i ? { ...c, ...patch, ...('name' in patch ? {} : { src: undefined }) } : c)) });   // a force typed over is not the frame's any more
  cases.forEach((c, i) => {
    const one = el('fieldset', { className: 'dc-aisc-case', 'data-aisc-case': i }, el('legend', {}, c.name || t('aisc.case.new', { n: i + 1 }))), g = el('div', { className: 'dc-props' });
    g.append(...field(t('aisc.case.name'), textIn(c.name, (name) => setCase(i, { name }), { max: 40 })));
    const force = (label, v, put) => g.append(...field(label, numIn(Math.round(R.toShown(v || 0, 'force', set) * 1000) / 1000, (x) => put(R.fromShown(x, 'force', set)))));
    if (braces.length) braces.forEach((b) => force(t('aisc.case.brace', { name: state.members.find((m) => m.id === b.id)?.name || b.id, u: R.typedName('force', set) }), pull(c, b.id), (x) => setCase(i, { braces: { ...Object.fromEntries(braces.map((q) => [q.id, pull(c, q.id)])), [b.id]: x }, N: undefined })));
    else for (const k of ['V', 'N', 'M', 'H', 'Mz', 'T']) { if ((k === 'Mz' || k === 'T') && !c[k]) continue; const kind = R.caseKind(k); g.append(...field(t('aisc.case.' + k, { u: R.typedName(kind, set) }), numIn(Math.round(R.toShown(c[k] || 0, kind, set) * 1000) / 1000, (x) => setCase(i, { [k]: R.fromShown(x, kind, set) })))); }
    // a force typed for a brace in the gusset's own block and another one here: both are shown, and one is taken over with a click
    const own = braces.filter((b) => { const v = conn.extra?.braces?.[b.id]?.P; return v !== undefined && Math.abs(v - pull(c, b.id)) > 5e-4; }), shown = (v) => String(Math.round(R.toShown(v, 'force', set) * 1000) / 1000) + ' ' + R.typedName('force', set);
    if (own.length) one.append(el('p', { className: 'dc-note', 'data-aisc-brace-other': i }, t('aisc.case.brace-other', { list: own.map((b) => (state.members.find((m) => m.id === b.id)?.name || b.id) + ' ' + shown(conn.extra.braces[b.id].P)).join(', ') })),
      el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', 'data-aisc-brace-take': i, onclick: () => setCase(i, { braces: Object.fromEntries(braces.map((b) => [b.id, conn.extra?.braces?.[b.id]?.P ?? pull(c, b.id)])), N: undefined }) }, t('aisc.case.brace-take'))));
    one.append(g, el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', 'data-aisc-del': i, 'aria-label': t('aisc.case.del') + ': ' + (c.name || t('aisc.case.new', { n: i + 1 })), onclick: () => save({ cases: cases.filter((_, k) => k !== i) }) }, t('aisc.case.del'))));
    box.append(one);
  });
  const add = () => { if (cases.length >= MAX) return print(t('aisc.case.max', { n: MAX })); save({ cases: [...cases, { name: t('aisc.case.new', { n: cases.length + 1 }), ...(braces.length ? { braces: Object.fromEntries(braces.map((b) => [b.id, pull(null, b.id)])) } : { V: 0 }) }] }); };
  const method = d.method || 'LRFD';
  const solved = () => {
    const r = ST.analysis?.result; if (!r || r.error || !r.sol?.ok) return print(t('aisc.solved.none'));
    // what is only the check's own data may have changed since; the frame itself may not
    if (r.version !== ST.model.version && JSON.stringify(frameOf(state, state.analysis || ANALYSIS_DEFAULTS(t)).model) !== JSON.stringify(r.frame.model)) return print(t('aisc.solved.stale'));
    const s = solvedCases(state, conn, ST.built, r.frame, r.sol, method); if (s.why) return print(t('aisc.solved.' + s.why, { m: method }));
    const keep = worstCases(state, conn, ST.built, s.cases, MAX); if (save({ method, cases: keep }) !== false) print(t('aisc.solved.done', { n: keep.length, of: s.of }));
  };
  box.append(el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', 'data-aisc-add': '', onclick: add }, t('aisc.case.add')), el('button', { type: 'button', className: 'btn-line btn-sm-dc', 'data-aisc-solved': '', title: t('aisc.solved.title', { m: method }), onclick: solved }, t('aisc.solved'))));
  if (cases.length) box.append(el('p', { className: 'dc-note' }, t(braces.length ? 'aisc.case.signs-brace' : 'aisc.case.signs')));

  // the answer
  const res = checkCases(state, conn, ST.built, cases, { version: ST.model.version }), s = res.summary, many = cases.length > 1, asked = res.cases.length > 0 || !!res.seis, open = res.rows.filter((r) => r.status === 'not-checked'), g = s.governing;
  publish?.(conn.id, aiscProblems(conn, res, set, conn.id + ', ' + connTitle(state, ST.marks, conn), '', t));
  box.append(el('p', { className: 'dc-note dc-joint-verdict ' + (s.status === 'ok' ? 'is-pass' : s.status === 'fail' ? 'is-hard is-fail' : 'is-open'), 'data-aisc-state': s.status, 'data-aisc-open': s.open },
    [t('aisc.st.' + s.status) + '.', g ? t('aisc.sum.worst', { r: R.ratioText(s.worst), ls: R.lsText(g, t), place: R.placeText(g, t) }) : t('aisc.sum.none'), g && many && g.caseName ? t('aisc.sum.case', { name: g.caseName }) : '', s.open ? t('aisc.all.open', { n: s.open }) + '.' : ''].filter(Boolean).join(' ')));
  if (s.done) box.append(el('div', { className: 'dc-joint-scroll', 'data-joint-scroll': '' }, rowsTable(res, set, many, t)));
  { const pic = res.anchor && ancPicture(res.anchor, { t, set }); if (pic) box.append(pic); }
  if (open.length) box.append(el('p', { className: 'dc-sub' }, t('aisc.open.title')), el('ul', { className: 'dc-msgs', 'data-aisc-opens': '' }, ...open.map((r) => el('li', { 'data-aisc-why': r.why }, R.lsText(r, t) + ', ' + R.placeText(r, t) + ': ' + R.whyText(r, t, set) + (many && r.why === 'no-force' ? ' (' + r.caseName + ')' : '')))));
  if (res.cases.length && !cases.length) box.append(el('p', { className: 'dc-note', 'data-aisc-own': '' }, t('aisc.case.own')));
  if (res.assume.length && asked) box.append(el('details', { className: 'dc-aisc-assume' }, el('summary', {}, t('aisc.assume.title') + ' (' + res.assume.length + ')'), el('ul', { className: 'dc-msgs' }, ...res.assume.map((a) => el('li', {}, R.assumeText(a, t, set))))));

  const opts = () => ({ state, conn, built: ST.built, marks: ST.marks, res, t: say, set, date: localDay(), name: ctx.fileName?.() || '' }), name = () => [ctx.fileName?.(), conn.id, t('aisc.file')].filter(Boolean).join('-');
  const pdf = async () => { const q = R.strengthPdf(opts()); if ((await ctx.download(name() + '.pdf', q.bytes, 'application/pdf')) === false) return; print(q.missing ? t('aisc.missing', { n: q.missing }) : t('aisc.done.pdf')); };
  const csv = async () => { if ((await ctx.download(name() + '.csv', '﻿' + R.strengthCsv(opts()), 'text/csv')) !== false) print(t('aisc.done.csv')); };
  const acts = el('div', { className: 'dc-actions' }), sizes = [...sizeButtons({ conn, res, state, edit, print, t, set }), ...ancButtons({ conn, res, state, edit, print, t })]; if (sizes.length) box.append(el('div', { className: 'dc-actions' }, ...sizes));
  if (asked) acts.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc', 'data-aisc-pdf': '', onclick: pdf }, t('aisc.pdf')), el('button', { type: 'button', className: 'btn-line btn-sm-dc', 'data-aisc-csv': '', onclick: csv }, t('aisc.csv')));
  if (useEn) acts.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc', 'data-joint-use-en': '', title: t('aisc.use-en.title'), onclick: useEn }, t('aisc.use-en')));
  if (acts.childNodes.length) box.append(acts);
  return box;
}
