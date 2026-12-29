/* SPDX-License-Identifier: Apache-2.0 */
/**
 * curve-check-ui.js — "Check of rolled members" in the Analysis tab (app/curve-check/): what the user has to say of each rolled member, the check with the forces of the solved frame,
 * and its report as PDF and CSV. Only there when the model has a rolled member. A calculation aid: it says that an engineer must review it.
 *
 *   rolledBlock(app) → node or null          app = { getResult, getModel, getMarks?, version(), edit(label, fn), print, download, fileName, getDims, select(id), rerender }
 *   groundOf(analysis, m, end) → '' | 'pinned' | 'fixed' | 'other'         the support its end stands on
 *   rolledProblemList() / onRolledProblems(fn) / clearRolled()        the shared Problems for members over 1, as joint-check-ui.js has them
 */
import { el } from './ui-util.js';
import { t } from './i18n.js';
import { readNum, localDay } from './numtext.js';
import { lineOfMember } from './curve-shape.js';
import { ANALYSIS_DEFAULTS, cleanAnalysis, MEMBER_KINDS } from './analysis.js';
import { endKind, setEnds } from './frame/frame-panel.js';
import { cleanCurved, heldOf, setHeld } from './curve-check/settings.js';
import { checkRolled, jointsAlong } from './curve-check/from-frame.js';
import { frameHash, frameNow } from './aisc/stale.js';
import { unitSet, refText, needText, availText, ratioText, inputsText } from './aisc/report.js';
import * as R from './curve-check/report.js';

/** What holds an end of a rolled member that stands on the ground: a support that holds everything, and the member's end pinned to it or not. The panel has this for columns only. */
const nearPt = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) <= 1, ownOf = (a, m, end) => (a?.supports || []).find((s) => (s.on ? s.on.member === m.id && s.on.end === end : nearPt(s.at, m[end])));
export function groundOf(a, m, end) { const s = ownOf(a, m, end); return !s ? '' : s.fix.every(Boolean) && !s.k ? (endKind(a, m.id, end) === 'pinned' ? 'pinned' : 'fixed') : 'other'; }
function setGround(a, m, end, v) {
  const s = ownOf(a, m, end); a.supports = a.supports.filter((q) => q !== s);
  if (v) a.supports.push({ at: [...m[end]], fix: [true, true, true, true, true, true], on: { member: m.id, end } });
  setEnds(a, [m.id], end, v === 'pinned' ? 'pinned' : v ? 'rigid' : 'rule');
}

let problems = [], listener = null, last = null, open = new Set();      // last: { version, out }: worked out once for a model as it stands
export const rolledProblemList = () => problems;
export const onRolledProblems = (fn) => { listener = fn; };
export function clearRolled() { problems = []; last = null; open = new Set(); }
function publish(list) { const was = JSON.stringify(problems); problems = list; if (JSON.stringify(list) !== was) listener?.(); }

const hashes = new WeakMap(), hashOf = (model) => { if (!hashes.has(model)) hashes.set(model, frameHash(model)); return hashes.get(model); };
const n1 = (v) => String(Math.round(v * 10) / 10);

/** What a member is called here: its own name, else its assembly's mark as the drawings have it; with its number too where several in the list have the same mark. */
export function namesOf(list, marks) {
  const said = list.map((m) => m.name || marks?.asmMark?.get(marks.asmOf?.get(m.id)) || m.id), by = new Map(list.map((m, i) => [m.id, said.filter((x) => x === said[i]).length > 1 && said[i] !== m.id ? said[i] + ' (' + m.id + ')' : said[i]]));
  return (m) => by.get(m.id) || m.name || m.id;
}

export function rolledBlock(app) {
  const model = app.getModel(), state = model.state, list = state.members.filter((m) => m.curve && MEMBER_KINDS.includes(m.type));
  { const here = problems.filter((p) => list.some((m) => m.id === p.about[0].id)); if (here.length < problems.length) queueMicrotask(() => publish(here)); }   // a member that is gone
  if (!list.length) return null;
  const nameOf = namesOf(list, app.getMarks?.());
  const curved = state.analysis?.curved, set = unitSet(app.getDims?.()), box = el('div', { className: 'dc-block dc-rolled', 'data-rolled-check': '' });
  const save = (next) => app.edit(t('curve.chk.undo'), (tx) => { const a = cleanAnalysis(tx.s.analysis || ANALYSIS_DEFAULTS(t)), c = cleanCurved(next); if (c) a.curved = c; else delete a.curved; tx.s.analysis = a; });
  const ground = (list_, end, v) => app.edit(t('curve.chk.undo'), (tx) => { const a = cleanAnalysis(tx.s.analysis || ANALYSIS_DEFAULTS(t)); for (const m of list_) setGround(a, m, end, v); tx.s.analysis = a; });
  const id = (k) => 'dc-rolled-' + k, field = (k, label, node) => { node.id = id(k); return [el('label', { htmlFor: id(k) }, label), node]; };
  const pick = (k, opts, v, on) => { const s = el('select', { className: 'select-cc fa-select', 'data-rolled': k, onchange: () => on(s.value) }, ...opts.map(([x, label]) => el('option', { value: x, selected: x === v }, label))); return s; };
  const tick = (k, v, on) => { const c = el('input', { type: 'checkbox', className: 'dc-check', 'data-rolled': k, checked: v }); c.addEventListener('change', () => on(c.checked)); return c; };
  const btn = (label, onclick, data = {}) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick, ...data }, label);
  box.append(el('p', { className: 'dc-sub' }, t('curve.chk.title')), el('p', { className: 'dc-note', 'data-rolled-aid': '' }, t('aisc.aid') + ' ' + t('curve.chk.scope')),
    el('details', { className: 'dc-aisc-assume' }, el('summary', {}, t('curve.chk.loads.title')), el('ul', { className: 'dc-msgs' }, ...['own', 'along', 'half', 'twist', 'supports', 'combos'].map((k) => el('li', {}, t('curve.chk.loads.' + k))))));
  box.append(el('div', { className: 'dc-props' }, ...field('method', t('aisc.f.method'), pick('method', ['LRFD', 'ASD'].map((k) => [k, t('aisc.f.method.' + k)]), curved?.method || 'LRFD', (v) => save({ ...curved, method: v }))),
    ...field('full', t('curve.chk.full'), tick('full', !!curved?.full, (v) => save({ ...curved, full: v })))));

  const r = app.getResult(), solved = !!(r && !r.error && r.sol?.ok), now = solved && (r.version === app.version() || hashOf(r.frame.model) === frameNow(state, app.version()));
  // what the user says of each one
  for (const m of list) {
    const W = lineOfMember(m), len = W.dev, said = heldOf(curved, m.id, len), q = said.why ? {} : (curved?.members && Object.hasOwn(curved.members, m.id) ? curved.members[m.id] : {}), k = m.id;
    const put = (patch) => save(setHeld(curved, m.id, patch === null ? null : patch, len) || {}), name = nameOf(m);
    const places = el('input', { type: 'text', className: 'form-control fa-input dc-rolled-places', 'data-rolled': 'at', value: (q.at || []).map(n1).join('; '), autocomplete: 'off' });
    places.addEventListener('change', () => {
      const bits = places.value.split(/[;,]/).map((s) => s.trim()).filter(Boolean), v = bits.map((s) => readNum(s)), bad = v.findIndex((x) => !x.ok || !(x.value > 1 && x.value < len - 1));
      if (bad >= 0) { app.print(t('curve.chk.at.bad', { v: bits[bad], l: n1(len) })); places.classList.add('is-bad'); return; }
      put({ at: v.map((x) => x.value) });
    });
    const fill = () => {
      if (!now) return app.print(t(solved ? 'aisc.solved.stale' : 'aisc.solved.none')); const j = jointsAlong(r.frame, m.id); if (!r.frame.parts.get(m.id)?.length) return app.print(t('curve.chk.not-in', { name }));
      // both feet on the ground, held alike: that is how the arch is held
      const G = ['start', 'end'].map((e) => groundOf(state.analysis, m, e)); put({ ...j, ...(G[0] === G[1] && (G[0] === 'pinned' || G[0] === 'fixed') ? { feet: G[0] } : {}) }); app.print(t('curve.chk.filled', { n: j.at.length + (j.start ? 1 : 0) + (j.end ? 1 : 0) }));
    };
    const alike = list.filter((x) => x.id !== m.id && x.profile === m.profile && JSON.stringify(x.curve) === JSON.stringify(m.curve) && Math.abs(lineOfMember(x).dev - len) <= 1);
    const g = el('div', { className: 'dc-props', 'data-fa-of': m.id }, ...['start', 'end'].flatMap((e) => { const v = groundOf(state.analysis, m, e); return field(k + '-ground-' + e, t('curve.chk.ground.' + e), pick('ground-' + e, [['', t('curve.chk.ground.none')], ['pinned', t('curve.chk.ground.pinned')], ['fixed', t('curve.chk.ground.fixed')], ...(v === 'other' ? [['other', t('curve.chk.ground.other')]] : [])], v, (x) => { if (x !== 'other') ground([m], e, x); })); }),
      ...field(k + '-start', t('curve.chk.start'), tick('start', !!q.start, (v) => put({ start: v }))), ...field(k + '-end', t('curve.chk.end'), tick('end', !!q.end, (v) => put({ end: v }))),
      ...field(k + '-at', t('curve.chk.places', { l: n1(len) }), places), ...field(k + '-feet', t('curve.chk.feet'), pick('feet', [['', t('curve.chk.feet.none')], ['pinned', t('curve.chk.feet.pinned')], ['fixed', t('curve.chk.feet.fixed')]], q.feet || '', (v) => put({ feet: v || undefined }))));
    const d = el('details', { className: 'dc-rolled-one', 'data-rolled-member': m.id, open: open.has(m.id) || list.length === 1 }, el('summary', {}, name + ', ' + m.profile + (said.held || said.feet ? '' : ': ' + t(said.why ? 'curve.chk.said.moved' : 'curve.chk.nothing'))), g,
      el('div', { className: 'dc-actions' }, btn(t('curve.chk.fill'), fill, { 'data-rolled-fill': m.id, title: t('curve.chk.fill.title') }), ...(alike.length && (said.held || said.feet) ? [btn(t('curve.chk.alike', { n: alike.length }), () => { let c = curved; for (const x of alike) c = setHeld(c, x.id, { ...q, start: !!q.start, end: !!q.end, at: q.at || [], feet: q.feet }, lineOfMember(x).dev) || {}; save(c); }, { 'data-rolled-alike': m.id })] : []), btn(t('curve.chk.show'), () => app.select(m.id), { 'data-rolled-show': m.id })));
    d.addEventListener('toggle', () => { if (d.open) open.add(m.id); else open.delete(m.id); });
    box.append(d);
  }

  const out = el('div', { 'data-rolled-out': '' });
  const run = () => {
    if (!now) { app.print(t(solved ? 'aisc.solved.stale' : 'aisc.solved.none')); return; }
    const t0 = Date.now(), res = checkRolled(state, r.frame, r.sol, nameOf); last = { version: app.version(), res, ms: Date.now() - t0 }; draw();
    publish(res.members.flatMap((x) => R.rolledProblems(x, t)));
  };
  const opts = () => ({ ...last.res, t, set, date: localDay(), name: app.fileName?.() || '', full: !!curved?.full }), file = () => [app.fileName?.(), t('curve.chk.file')].filter(Boolean).join('-');
  const pdf = async () => { const q = R.rolledPdf(opts()); if ((await app.download(file() + '.pdf', q.bytes, 'application/pdf')) !== false) app.print(q.missing ? t('aisc.missing', { n: q.missing }) : t('aisc.done.pdf')); };
  const csv = async () => { if ((await app.download(file() + '.csv', '\ufeff' + R.rolledCsv(opts()), 'text/csv')) !== false) app.print(t('aisc.done.csv')); };
  function draw() {
    out.replaceChildren();
    if (!solved || !now) return void out.append(el('p', { className: 'dc-note', 'data-rolled-state': solved ? 'stale' : 'none' }, t(solved ? 'aisc.solved.stale' : 'aisc.solved.none')));
    if (!last || last.version !== app.version()) return void out.append(el('p', { className: 'dc-note', 'data-rolled-state': 'not-run' }, t('frame.joint.all.none')));
    for (const x of last.res.members) out.append(...answer(x, last.res.method, set, app));
    const left = list.filter((m) => !last.res.members.some((x) => x.id === m.id)); if (left.length) out.append(el('p', { className: 'dc-note', 'data-rolled-left': left.length }, t('curve.chk.left', { list: left.map(nameOf).join(', ') })));
    if (last.res.members.length) out.append(assumed(last.res.members), el('div', { className: 'dc-actions' }, btn(t('aisc.pdf'), pdf, { 'data-rolled-pdf': '' }), btn(t('aisc.csv'), csv, { 'data-rolled-csv': '' })));
  }
  box.append(el('div', { className: 'dc-actions' }, btn(t('curve.chk.run'), run, { 'data-rolled-run': '' })), out);
  // what was asked once is asked again after a change of what is said, when it takes no time
  if (last && last.version !== app.version() && now && last.ms < 400) { const res = checkRolled(state, r.frame, r.sol, nameOf); last = { ...last, version: app.version(), res }; draw(); queueMicrotask(() => publish(res.members.flatMap((x) => R.rolledProblems(x, t)))); } else draw();
  return box;
}

function answer(x, method, set, app) {
  const s = x.res.summary, done = x.res.rows.filter((r) => r.status !== 'not-checked').sort((a, b) => b.ratio - a.ratio), open_ = x.res.rows.filter((r) => r.status === 'not-checked'), cols = ['ls', 'ratio', 'ref', 'req', 'avail'], wide = ['ref', 'req', 'avail'];
  const nodes = [el('p', { className: 'dc-note dc-joint-verdict ' + (s.status === 'ok' ? 'is-pass' : s.status === 'fail' ? 'is-hard is-fail' : 'is-open'), 'data-rolled-verdict': x.id, 'data-rolled-answer': s.status }, el('button', { type: 'button', className: 'dc-linkbtn', onclick: () => app.select(x.id) }, x.name + ', ' + x.profile), ': ' + R.verdict(x.res, t, set))];
  if (done.length) nodes.push(el('div', { className: 'dc-joint-scroll' }, el('table', { className: 'dc-table fa-table dc-joint-table', 'data-rolled-table': x.id }, el('thead', {}, el('tr', {}, ...cols.map((k) => el('th', { scope: 'col', className: wide.includes(k) ? 'dc-joint-wide' : '' }, t('aisc.col.' + k))))),
    el('tbody', {}, ...done.map((r) => el('tr', { className: r.status === 'fail' ? 'is-hard' : '', 'data-rolled-row': r.id, 'data-ratio': r.ratio.toFixed(4), title: inputsText(r, method, set) },
      el('td', {}, R.lsText(r, t) + ', ' + R.whereText(r, t, set), el('small', { className: 'dc-joint-clause' }, r.phi === null ? needText(r, set) + ', ' + availText(r, t, set) : t('aisc.of', { a: needText(r, set), b: availText(r, t, set) })), el('small', { className: 'dc-joint-clause' }, refText(r)), el('small', { className: 'dc-aisc-note' }, r.vars?.case || '')),
      el('td', { className: 'dc-num-cell' }, ratioText(r.ratio)), el('td', { className: 'dc-joint-wide' }, refText(r)), el('td', { className: 'dc-num-cell dc-joint-wide' }, needText(r, set)), el('td', { className: 'dc-num-cell dc-joint-wide' }, availText(r, t, set))))))));
  if (open_.length) nodes.push(el('p', { className: 'dc-sub' }, t('aisc.open.title')), el('ul', { className: 'dc-msgs', 'data-rolled-opens': x.id }, ...open_.map((r) => el('li', { 'data-rolled-why': r.why }, R.lsText(r, t) + (r.vars?.a !== undefined ? ', ' + R.whereText(r, t, set) : '') + ': ' + R.whyText(r, t)))));
  return nodes;
}
const assumed = (members) => { const as = [...new Set(members.flatMap((x) => x.res.assume))]; return el('details', { className: 'dc-aisc-assume' }, el('summary', {}, t('aisc.assume.title') + ' (' + as.length + ')'), el('ul', { className: 'dc-msgs' }, ...as.map((k) => el('li', { 'data-rolled-as': k }, t('curve.chk.as.' + k))))); };
