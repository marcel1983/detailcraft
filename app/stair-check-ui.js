/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-check-ui.js — the window of a stair's strength check (stair-check/): what the user says of loads and limits, the answer with its sketch and rows, larger sizes for what fails, and the
 * report as PDF and CSV. A calculation aid: it says that an engineer has to review it. Nothing is stored by looking: a value the user changes, or the sizes taken, go to `save`.
 *
 *   mountStairCheck({ ST, print, field, numIn, textIn, selectIn, root, restoreFocus, download, safeName, profileOf, renderProps })
 *     → { openCheck({ rec, name, save(rec) → false when it was not taken }), stateText(rec) → what the last check of this very stair said, or null }
 */
import { saidStatus } from './aisc/strength.js';
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { numBox, commitBoxes } from './num-box.js';
import { localDay } from './numtext.js';
import { CATALOG, isLegacyName } from './profiles.js';
import { sayProblem, steelOf } from './stair.js';
import { build2 } from './steelstair/stair-make.js';
import { checkDefaults, useOf, cleanCheck, CHECK_FIELDS, USES, WIND_DEFAULTS, SEIS_DEFAULTS, ANCHORS, EXPOSURES } from './steelstair/stair-check-rec.js';
import { checkStair } from './stair-check/check.js';
import { propose } from './stair-check/propose.js';
import { sketchOf } from './stair-check/sketch.js';
import { unitSet, refText, needText, availText, ratioText, inputsText } from './aisc/report.js';
import * as R from './stair-check/report.js';
import { ancFields, ancPicture } from './aisc-anchor-ui.js';
import { SITES } from './anchor/rec.js';

const RANGE = new Map(CHECK_FIELDS.map(([k, a, b]) => [k, [a, b]])), NEXT = () => new Promise((done) => { setTimeout(done, 0); });
/** The form: [group, open, [[path, kind of figure | 'mm' | 'pick' | 'tick']]]. */
const FORM = [
  ['load', true, [['method', 'pick'], ['use', 'pick'], ['q', 'kPa'], ['P', 'kN'], ['qLand', 'kPa'], ['PLand', 'kN'], ['add', 'kPa'], ['addLand', 'kPa'], ['finDens', 'kg/m3'], ['guardD', 'kN/m']]],
  ['guards', false, [['guard.P', 'kN'], ['guard.w', 'kN/m'], ['guard.inf', 'kN']]],
  ['limits', false, [['dLive', ''], ['dTotal', ''], ['dTread', ''], ['beta', ''], ['rapid', 'tick']]],
  ['mat', false, [['fexx', 'MPa'], ['anchor', 'pick'], ['fc', 'MPa'], ['top', 'pick']]],
  ['wind', false, [['wind.v', 'm/s'], ['wind.exp', 'pick'], ['wind.kzt', ''], ['wind.foot', 'm'], ['wind.face', 'm']]],
  ['seis', false, [['seis.sds', ''], ['seis.ip', ''], ['seis.car', ''], ['seis.rmu', ''], ['seis.rpo', ''], ['seis.z', 'm'], ['seis.h', 'm'], ['seis.dp', 'mm'], ['seis.ie', ''], ['seis.slip', 'mm']]],
];
const at = (o, p) => p.split('.').reduce((q, k) => q?.[k], o);
const withAt = (o, p, v) => { const [k, ...rest] = p.split('.'); return { ...o, [k]: rest.length ? withAt(o[k] || {}, rest.join('.'), v) : v }; };

export function mountStairCheck({ ST, print, field, numIn, textIn, selectIn, root, restoreFocus, download, safeName, profileOf, renderProps }) {
  const svg = (tag, a = {}) => { const q = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(a)) q.setAttribute(k, String(v)); return q; };
  const btn = (key, data, onclick, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-dc', dataset: data, onclick }, tr(key)), li = (cls, text) => el('li', { className: cls }, text);
  const names = (w) => { const f = CATALOG.get(String(w).toUpperCase())?.family, own = ST.model.state.profiles.some((p) => p.name === w); return own || !f ? [] : [...CATALOG.values()].filter((p) => p.family === f && !isLegacyName(p.name)).map((p) => p.name); };
  const build = (r) => build2(r, { profileOf, steel: steelOf(ST.built?.parts) }), said = new Map(), sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v),
    // a stair joined to steel of the building is another one when it, or that steel, moves
    keyOf = ({ id: _i, phase: _p, no: _n, x, y, z, dir, lv: _l, ...r }) => { const ids = [...new Set([...Object.values(r.joints?.heads || {}), ...(r.joints?.up || []), ...(r.hold?.on || [])])]; return JSON.stringify(sorted(ids.length ? { ...r, at: [x, y, z, dir], steel: ST.model.state.members.filter((m) => ids.includes(m.id)) } : r)); };
  const stateText = (rec) => { const s = said.get(keyOf(rec)); return s ? tr('stair.chk.st.' + saidStatus(s)) + (s.worst === null || saidStatus(s) === 'main' ? '' : ` (${ratioText(s.worst)})`) : null; };

  function openCheck({ rec: given, name = '', save }) {
    let rec = structuredClone(given), set = cleanCheck(rec.check) || checkDefaults(useOf(rec.rule)), res = null, timer = 0, busy = false; const us = unitSet(ST.inForce?.dims), was = document.activeElement, folds = new Map(), bad = new Set();
    const body = el('div', { className: 'dc-plant-body dlg-body-cc' }), dlg = el('dialog', { className: 'dc-dialog dc-plant dc-gen dc-sc dc-scc', 'aria-labelledby': 'dc-scc-h', dataset: { scCheck: '' } },
      el('div', { className: 'dc-dlg' }, el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-scc-h' }, tr('stair.chk.title', { name: name || tr('stair.chk.this') })), el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('gen.dlg.close'), onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))), body));
    dlg.addEventListener('close', () => { clearTimeout(timer); dlg.remove(); if (was?.isConnected) was.focus(); else restoreFocus(); renderProps?.(); }); root.append(dlg);
    const form = el('div', { className: 'dc-plant-fields' }), out = el('div', { dataset: { sccOut: '' }, 'aria-live': 'polite' }), ask = el('div', { dataset: { sccAsk: '' } }), bPdf = btn('aisc.pdf', { sccPdf: '' }, () => pdf()), bCsv = btn('aisc.csv', { sccCsv: '' }, () => csv()), bFix = btn('stair.chk.btn.propose', { sccPropose: '' }, () => suggest(), 'btn-plot');

    const take = (next) => { const c = cleanCheck(next); if (!c) return; set = c; const r = { ...rec, check: c }; if (save(r) === false) return; rec = r; soon(); };
    function input(p, kind) {
      const v = at(set, p), put = (x) => take(p === 'use' && USES[x] ? { ...set, ...(({ q, P, qLand, PLand }) => ({ q, P, qLand, PLand }))(checkDefaults(x)), use: x, guard: { ...set.guard, w: USES[x].gw } } : ['q', 'P', 'qLand', 'PLand'].includes(p) ? { ...withAt(set, p, x), use: 'own' } : withAt(set, p, x));
      if (kind === 'pick') { const L = { method: ['LRFD', 'ASD'].map((k) => [k, tr('aisc.f.method.' + k)]), use: ['public', 'home', 'work', ...(set.use === 'own' ? ['own'] : [])].map((k) => [k, tr('stair.chk.use.' + k)]), top: ['slide', 'hold'].map((k) => [k, tr('stair.chk.top.' + k)]), anchor: ANCHORS.map((k) => [k, k]), 'wind.exp': EXPOSURES.map((k) => [k, k]) }[p]; return selectIn(L, v, (x) => { put(x); fill(); }); }
      if (kind === 'tick') { const i = el('input', { type: 'checkbox', checked: !!v }); i.addEventListener('change', () => put(i.checked)); return i; }
      const [lo, hi] = RANGE.get(p); if (kind === 'mm') return numIn(v, (x) => { if (Math.abs(x - at(set, p)) > 1e-3) put(x); }, { min: lo, max: hi });
      const i = numBox((m) => { bad.add(p); print(m); }, Number(R.qShow(v, kind, us)), (x) => { bad.delete(p); if (x === Number(R.qShow(at(set, p), kind, us))) return; put(Math.min(hi, Math.max(lo, R.qRead(x, kind, us)))); if (['q', 'P', 'qLand', 'PLand'].includes(p)) fill(); }, { min: Number(R.qShow(lo, kind, us)), max: Number(R.qShow(hi, kind, us)) }); return i;
    }
    function fill() {
      const key = document.activeElement?.dataset?.sccField; form.replaceChildren(...FORM.map(([g, open, list]) => {
        const opt = g === 'wind' || g === 'seis', p = el('div', { className: 'dc-props' }), d = el('details', { className: 'dc-fold', open: folds.get(g) ?? (open || (opt && !!set[g])), dataset: { sccGroup: g } }, el('summary', {}, tr('stair.chk.g.' + g)));
        if (opt) { const i = el('input', { type: 'checkbox', checked: !!set[g], dataset: { sccField: g } }); i.addEventListener('change', () => { folds.set(g, true); const { [g]: _g, ...r } = set; take(i.checked ? { ...r, [g]: { ...(g === 'wind' ? WIND_DEFAULTS : SEIS_DEFAULTS) } } : r); fill(); }); d.append(el('label', { className: 'dc-tick' }, i, ' ' + tr('stair.chk.on.' + g))); }
        if (!opt || set[g]) for (const [path, kind] of list) { const i = input(path, kind), u = kind === 'pick' || kind === 'tick' || kind === '' ? '' : kind === 'mm' ? '' : R.qUnit(kind, us); i.dataset.sccField = path; p.append(...field(tr('stair.chk.f.' + path) + (u ? ` (${u})` : ''), i)); }
        const odd = g !== 'load' ? '' : useOf(rec.rule) === 'work' && ['public', 'home'].includes(set.use) ? 'work' : useOf(rec.rule) !== 'work' && set.use === 'work' ? 'other' : '';
        d.append(p, ...(odd ? [el('p', { className: 'dc-note is-warn', dataset: { sccOdd: odd } }, tr('stair.chk.odd.' + odd))] : []), el('p', { className: 'dc-note' }, tr('stair.chk.hint.' + g))); d.addEventListener('toggle', () => folds.set(g, d.open)); return d;
      }), concrete()); if (key) form.querySelector(`[data-scc-field="${key}"]`)?.focus();
    }
    /** The concrete round the anchors, for each kind of place: started with a tick. */
    function concrete() {
      const d = el('details', { className: 'dc-fold', open: folds.get('anc') ?? !!set.anc, dataset: { sccGroup: 'anc' } }, el('summary', {}, tr('anc.title')), el('p', { className: 'dc-note' }, tr('stair.chk.hint.anc'))); d.addEventListener('toggle', () => folds.set('anc', d.open));
      for (const k of SITES) {
        const put = (v) => { const { anc, ...r } = set, a = { ...(anc || {}) }; if (v) a[k] = v; else delete a[k]; folds.set('anc', true); take(Object.keys(a).length ? { ...r, anc: a } : r); fill(); };
        d.append(set.anc?.[k] ? ancFields({ anc: set.anc[k], put, field, numIn, textIn, selectIn, set: us, t: tr, base: false, site: k }) : el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { sccSite: k }, onclick: () => put({}) }, tr('anc.site.add', { place: tr('anc.site.' + k) }))));
      }
      return d;
    }
    const soon = () => { clearTimeout(timer); ask.replaceChildren(); dlg.setAttribute('aria-busy', 'true'); for (const b of [bPdf, bCsv, bFix]) b.disabled = true; timer = setTimeout(run, 150); };
    function run() {
      if (!dlg.isConnected) return; const G = build(rec); res = checkStair(rec, G, { profileOf, set }); dlg.removeAttribute('aria-busy');
      if (res.ok) said.set(keyOf(rec.check ? rec : { ...rec }), res.summary); draw();
    }

    function draw() {
      const ok = !!res?.ok; bPdf.disabled = bCsv.disabled = !ok; bFix.disabled = !ok || !res.summary.over;
      if (!ok) { out.replaceChildren(el('p', { className: 'dc-note dc-joint-verdict is-fail', dataset: { sccVerdict: 'none' } }, R.failText(res.why, tr))); return; }
      const s = res.summary, hot = s.over ? 'fail' : s.status;
      out.replaceChildren(el('p', { className: 'dc-note dc-joint-verdict ' + (hot === 'ok' ? 'is-pass' : hot === 'fail' ? 'is-hard is-fail' : 'is-open'), dataset: { sccVerdict: hot } }, R.verdict(res, tr)), picture(), ...SITES.map((k) => { const p = res.anchors?.[k] && ancPicture(res.anchors[k], { t: tr, set: us }); return p ? fold('anc-' + k, p) : ''; }), families(), openList(), fold('loads', kv(R.loadRows(rec, res, tr, us))), fold('react', reactions()), fold('assume', el('ul', { className: 'dc-msgs' }, ...res.assume.map((k) => li('', tr('stair.chk.as.' + k))))), fold('confirm', el('ul', { className: 'dc-msgs' }, ...res.confirm.map((k) => li('', tr('stair.chk.cf.' + k)))), true));
    }
    const fold = (k, node, open = false) => { const d = el('details', { className: 'dc-fold', open: folds.get('o-' + k) ?? open, dataset: { sccFold: k } }, el('summary', {}, k.startsWith('anc-') ? tr('anc.pic') + ': ' + tr('anc.site.' + k.slice(4)) : tr('stair.chk.o.' + k)), node); d.addEventListener('toggle', () => folds.set('o-' + k, d.open)); return d; };
    const kv = (rows) => { const dl = el('dl', { className: 'dc-props dc-block' }); for (const [k, v] of rows) dl.append(el('dt', { className: 'k' }, k), el('dd', { className: 'v' }, v)); return dl; };
    function picture() {
      const k = sketchOf(res, (w) => R.shortWho(w, tr)), pad = Math.max(k.w, k.h) * 0.06, size = Math.max(k.w, k.h * 1.6) / 46, fig = svg('svg', { class: 'dc-plant-svg dc-scc-svg', role: 'img', 'aria-label': tr('stair.chk.rep.sketch'), viewBox: [-pad, -pad, k.w + 2 * pad, k.h + 2 * pad].map((v) => Math.round(v)).join(' ') }), Y = (y) => Math.round(k.h - y);
      for (const l of k.lines) fig.append(svg('line', { x1: Math.round(l.p[0]), y1: Y(l.p[1]), x2: Math.round(l.q[0]), y2: Y(l.q[1]), class: 'dc-scc-' + l.c + (l.ratio > 1 ? ' is-over' : ''), 'vector-effect': 'non-scaling-stroke' }));
      for (const m of k.marks) { const [x, y] = [Math.round(m.p[0]), Y(m.p[1])], u = ['hanger', 'floor-edge'].includes(m.kind) ? -size : size; fig.append(svg('path', { d: `M${x} ${y}l${-size * 0.6} ${u}h${size * 1.2}z`, class: 'dc-scc-hold', 'vector-effect': 'non-scaling-stroke' })); }
      const used = []; for (const q of k.texts) { let y = Y(q.p[1]) - size * 0.3; const x = q.p[0] + size * 0.3, s = q.s + (q.r === null ? '' : ' ' + (Number.isFinite(q.r) ? q.r.toFixed(2) : '∞')), w = s.length * size * 0.55; while (used.some(([a, b, l]) => Math.abs(b - y) < size && a < x + w && x < a + l)) y -= size * 1.05; used.push([x, y, w]); const n = svg('text', { x: Math.round(x), y: Math.round(y), 'font-size': Math.round(size), class: 'dc-sc-text dc-sc-halo' + (q.r > 1 ? ' dc-sc-t-bad' : '') }); n.textContent = s; fig.append(n); }
      return el('figure', { className: 'dc-plant-fig dc-sc-svg-wrap' }, el('figcaption', { className: 'dc-note' }, tr('stair.chk.pic')), fig);
    }
    function families() {
      return el('div', { dataset: { sccFamilies: '' } }, ...res.families.map((f) => {
        const g = f.summary, done = f.rows.filter((r) => r.status !== 'not-checked').sort((a, b) => b.ratio - a.ratio), hot = g.over ? 'fail' : g.status; if (!done.length) return null;
        const d = el('details', { className: 'dc-fold', open: folds.get('f-' + f.key) ?? !!g.over, dataset: { sccFamily: f.key, state: hot } }, el('summary', { className: g.over ? 'is-hard' : '' }, `${R.famTitle(f, tr)}: ${ratioText(g.worst)}${g.over ? ', ' + tr('stair.chk.st.fail') : ''}${saidStatus(g) === 'main' ? ', ' + tr('stair.chk.st.main') : ''}${g.open ? ', ' + tr('stair.chk.n-open', { n: g.open }) : ''}`), table(done)); d.addEventListener('toggle', () => folds.set('f-' + f.key, d.open)); return d;
      }).filter(Boolean));
    }
    const table = (rows) => el('div', { className: 'dc-joint-scroll' }, el('table', { className: 'dc-table fa-table dc-joint-table' }, el('thead', {}, el('tr', {}, ...[['aisc.col.ls'], ['aisc.col.ratio'], ['aisc.col.ref', 1], ['aisc.col.req', 1], ['aisc.col.avail', 1]].map(([k, w]) => el('th', { scope: 'col', className: w ? 'dc-joint-wide' : '' }, tr(k))))),
      el('tbody', {}, ...rows.map((r) => el('tr', { className: r.status === 'fail' ? 'is-hard' : '', dataset: { sccRow: r.id + '.' + r.place, ratio: r.ratio.toFixed(4) }, title: inputsText(r, set.method, us) },
        el('td', {}, R.whatText(r, tr), el('small', { className: 'dc-aisc-note' }, [R.whoText(r.who, tr), R.setText(r, res, tr)].filter(Boolean).join(' · ')), el('small', { className: 'dc-joint-clause' }, r.phi === null ? needText(r, us) + ', ' + availText(r, tr, us) : tr('aisc.of', { a: needText(r, us), b: availText(r, tr, us) })), el('small', { className: 'dc-joint-clause' }, refText(r))),
        el('td', { className: 'dc-num-cell' }, ratioText(r.ratio)), el('td', { className: 'dc-joint-wide' }, refText(r)), el('td', { className: 'dc-num-cell dc-joint-wide' }, needText(r, us)), el('td', { className: 'dc-num-cell dc-joint-wide' }, availText(r, tr, us)))))));
    function openList() { const rows = res.rows.filter((r) => r.status === 'not-checked'); if (!rows.length) return ''; return fold('open', el('ul', { className: 'dc-msgs', dataset: { sccOpen: String(rows.length) } }, ...rows.map((r) => li('is-warn', `${R.whatText(r, tr)} (${R.whoText(r.who, tr)}${r.count > 1 ? ', ' + tr('stair.chk.more', { n: r.count - 1 }) : ''}): ${R.whyText(r, tr)}`))), true); }
    function reactions() { const T = R.stairTables({ rec, res, t: tr, set: us, forCsv: true }).find((x) => x.head.includes('MX')); return el('div', { className: 'dc-joint-scroll' }, el('p', { className: 'dc-note' }, T.title), el('table', { className: 'dc-table' }, el('thead', {}, el('tr', {}, ...T.head.map((h) => el('th', {}, h)))), el('tbody', {}, ...T.rows.map((r) => el('tr', {}, ...r.map((c, i) => el('td', { className: T.numeric.includes(i) ? 'dc-num-cell' : '' }, c))))))); }

    async function suggest() {
      if (busy || !res?.ok) return; busy = true; bFix.disabled = true; ask.replaceChildren(el('p', { className: 'dc-note' }, tr('stair.chk.prop.busy'))); await NEXT(); const from = rec, base = { ...rec, check: set };
      try {
        const P = await propose(base, { profileOf, build, names, tick: NEXT }); if (!dlg.isConnected || rec !== from) return;
        const text = (v) => (typeof v === 'number' ? v + ' mm' : v), label = (c) => { const g = c.path.split('.')[0], k = g === 'rail' ? 'stair.rl.f.' + c.path.slice(5) : 'stair.sc.f.' + c.path, w = tr(k); return `${tr('stair.chk.prop.g.' + g)}, ${w === k ? c.path : w.replace(/ \(.*\)$/, '')}${c.land ? ` (${c.land})` : ''}`; };
        const rows = P.changes.map((c) => li('', tr('stair.chk.prop.row', { what: label(c), from: text(c.from), to: text(c.to), why: `${tr('stair.chk.fam.' + c.family)}, ${R.lsText(c, tr)}` }))), left = P.left.map((r) => li('is-hard', `${R.whatText(r, tr)} (${R.whoText(r.who, tr)}): ${ratioText(r.ratio)}`)), probs = P.problems.map(sayProblem).map((p) => li(p.hard ? 'is-hard' : 'is-warn', tr(p.text, p.fills)));
        const kg = tr('stair.chk.prop.kg', { a: Math.round(P.kg[0]), b: Math.round(P.kg[1]) }), acts = [];
        if (rows.length) acts.push(btn('stair.chk.prop.take', { sccTake: '' }, () => { if (save(P.rec, { sizes: true }) === false) return; rec = P.rec; set = P.rec.check; ask.replaceChildren(); fill(); run(); print(tr('stair.chk.prop.done', { n: P.changes.length })); }, 'btn-plot')); acts.push(btn('gen.ask.cancel', { sccLeave: '' }, () => { ask.replaceChildren(); draw(); }));
        ask.replaceChildren(el('div', { className: 'dc-block dc-gen-ask', role: 'group', 'aria-label': tr('stair.chk.prop.title') }, el('p', { className: 'dc-sub' }, tr(rows.length ? 'stair.chk.prop.title' : 'stair.chk.prop.none')), ...(rows.length ? [el('ul', { className: 'dc-msgs', dataset: { sccChanges: String(rows.length) } }, ...rows), el('p', { className: 'dc-note' }, kg)] : []),
          ...(P.changes.some((c) => c.path === 'tread.t' && c.to >= 10 && rec.tread.kind === 'plate') ? [el('p', { className: 'dc-note' }, tr('stair.chk.prop.fold'))] : []), ...(left.length ? [el('p', { className: 'dc-note' }, tr('stair.chk.prop.left')), el('ul', { className: 'dc-msgs' }, ...left)] : []), ...(probs.length ? [el('p', { className: 'dc-note' }, tr('stair.chk.prop.new')), el('ul', { className: 'dc-msgs' }, ...probs)] : []), el('div', { className: 'dc-actions' }, ...acts))); ask.querySelector('button')?.focus();
      } finally { busy = false; if (dlg.isConnected && !ask.childElementCount) draw(); }
    }
    const opts = () => ({ rec, res, t: tr, set: us, date: localDay(), name }), file = () => [safeName(), tr('stair.chk.file')].filter(Boolean).join('-'), ready = () => { if (!commitBoxes(form, 'input[type="text"]')) return false; clearTimeout(timer); run(); return res.ok; };
    async function pdf() { if (!ready()) return; const q = R.stairPdf(opts()); if ((await download(file() + '.pdf', q.bytes, 'application/pdf')) !== false) print(q.missing ? tr('aisc.missing', { n: q.missing }) : tr('aisc.done.pdf')); }
    async function csv() { if (!ready()) return; if ((await download(file() + '.csv', '\ufeff' + R.stairCsv(opts()), 'text/csv')) !== false) print(tr('aisc.done.csv')); }

    body.replaceChildren(el('p', { className: 'dc-note', dataset: { sccAid: '' } }, tr('aisc.aid') + ' ' + tr('stair.chk.scope')), el('div', { className: 'dc-plant-cols' }, el('div', { className: 'dc-plant-left' }, form), el('div', { className: 'dc-plant-right' }, out)), el('div', { className: 'dc-gen-foot' }, ask, el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, bPdf, bCsv, bFix)));
    fill(); dlg.showModal(); soon(); return dlg;
  }
  return { openCheck, stateText };
}
