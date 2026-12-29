/* SPDX-License-Identifier: Apache-2.0 */
/**
 * portal-check-ui.js — in the form of portal frames (gen-ui.js): only model, or check the strength too. The loads are fields that start empty: the program proposes none. The answer is under the
 * picture, with larger sections for what is over and the report. A calculation aid: it says that an engineer has to review it.
 *
 *   portalChecker({ print, field, selectIn, download, safeName, profileOf, dims, rows }) → for one window; rows: { check(rec), propose(rec, o) } where only purlins and girts are checked (purlins-check.js):
 *     { mode(draft, again), groups(draft, { opened, bad, refuse, again }), show(rec, { name, fits, take }) → node, stop() }
 *       again: something was changed · refuse(key, input, text, why), bad: as the other fields of the form · take({ role: name }): the sections taken from the proposal
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { numSaid } from './num-box.js';
import { localDay } from './numtext.js';
import { CATALOG, isLegacyName } from './profiles.js';
import { unitSet } from './aisc/report.js';
import { qShow, qRead, qUnit } from './stair-check/report.js';
import { cleanPortalCheck, FIELDS, EXPO, CLOSED, FEET, SEIS_SYS, SHEET } from './portal-check-rec.js';
import { checkPortal, propose } from './portal-check.js';
import * as R from './portal-check-report.js';

const NEXT = () => new Promise((done) => { setTimeout(done, 0); });
const GROUPS = [
  ['loads', [['dead', 'kPa'], ['wall', 'kPa'], ['live', 'kPa'], ['snow', 'kPa'], ['sheet', ['ask', ...SHEET], 'sheet']]], ['wind', [['wind.v', 'm/s'], ['wind.exp', EXPO], ['wind.enc', CLOSED, 'enc'], ['wind.kzt', '']]],
  ['seis', [['seis.sds', ''], ['seis.sd1', ''], ['seis.s1', ''], ['seis.ie', ''], ['seis.sys', SEIS_SYS, 'sys'], ['seis.rho', '']]], ['held', [['base', FEET, 'base'], ['lbCol', 'mm'], ['lbRaf', 'mm'], ['sag', ''], ['sway', '']]],
];
const ROWS = [['loads', GROUPS[0][1].filter(([k]) => k !== 'wall')], GROUPS[1], ['rows', [['sag', '']]]];   // purlins and girts by themselves: no frame, so no earthquake, no columns
const EMPTY = new Set(['dead', 'wall', 'live', 'snow', 'wind.v', 'seis.sds', 'seis.sd1', 'lbCol', 'lbRaf']), at = (o, p) => p.split('.').reduce((q, k) => q?.[k], o);

export function portalChecker({ print, field, selectIn, download, safeName, profileOf, dims, rows = null }) {
  const solve = rows || { check: (rec) => checkPortal(rec, rec.check, { profileOf }), propose: (rec, o) => propose(rec, rec.check, { profileOf, ...o }) }, own = rows ? '.rows' : '';
  const us = unitSet(dims), btn = (key, data, onclick, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-dc', dataset: data, onclick }, tr(key)), li = (cls, text) => el('li', { className: cls }, text);
  let turn = 0;
  function mode(draft, again) {
    return el('fieldset', { className: 'dc-block', dataset: { genMode: '' } }, el('legend', { className: 'dc-sub' }, tr('gen.chk.mode')), ...['model', 'check'].map((k) => {
      const i = el('input', { type: 'radio', name: 'dc-gen-mode', value: k, checked: (k === 'check') === !!draft.check, dataset: { genField: 'mode-' + k } });
      i.addEventListener('change', () => { if (!i.checked) return; if (k === 'check') draft.check = cleanPortalCheck(draft.wasCheck || {}); else { draft.wasCheck = draft.check; delete draft.check; } again(); });
      return el('div', {}, el('label', { className: 'dc-tick dc-gen-tick' }, i, ' ' + tr('gen.chk.mode.' + k)));
    }), el('p', { className: 'dc-note' }, tr(draft.check ? (rows ? 'gen.chk.mode.rows.note' : 'gen.chk.mode.check.note') : 'gen.chk.mode.model.note')));
  }
  function groups(draft, { opened, bad, refuse, again }) {
    if (!draft.check) return []; const none = draft.build === 'tapered' || draft.build === 'truss' ? draft.build : draft.can > 0 ? 'canopy' : ''; if (none) return [el('p', { className: 'dc-note is-warn', dataset: { genChkBad: none } }, R.failText(none, tr))];
    const put = (p, v) => { const c = structuredClone(draft.check), [a, b] = p.split('.'); if (b) c[a] = { ...c[a], [b]: v }; else c[a] = v; draft.check = cleanPortalCheck(c); again(); };
    return (rows ? ROWS : GROUPS).map(([g, list]) => {
      const p = el('div', { className: 'dc-props' }), way = g === 'wind' || g === 'seis';
      if (way) { const s = selectIn(['ask', 'no', 'yes'].map((k) => [k, tr('gen.chk.has.' + k)]), draft.check[g] === null ? 'ask' : draft.check[g] === false ? 'no' : 'yes', (v) => { for (const [k] of list) bad.delete('chk.' + k); put(g, v === 'ask' ? null : v === 'no' ? false : {}); }); s.dataset.genField = 'chk.' + g; p.append(...field(tr('gen.chk.has.' + g), s)); }
      if (!way || draft.check[g]) for (const [k, kind, words] of list) {
        const v = at(draft.check, k), key = 'chk.' + k, unit = Array.isArray(kind) || !kind ? '' : kind === 'mm' ? 'mm' : qUnit(kind, us), label = tr('gen.chk.f.' + k + (k === 'sag' ? own : '')) + (unit ? ` (${unit})` : '');
        let i; if (Array.isArray(kind)) i = selectIn(kind.map((q) => [q, words ? tr(`gen.chk.${words}.${q}`) : q]), v ?? 'ask', (q) => put(k, q));
        else {
          const own = kind === 'mm' || !kind, [lo, hi] = FIELDS[k], out = (q) => (own ? q : Number(qShow(q, kind, us)));
          i = numSaid((_, box, text, why) => refuse(key, box, text, why), key, label, v === null ? NaN : out(v), (q) => { bad.delete(key); const n = Number.isFinite(q) ? q : null; put(k, n === null ? null : v !== null && n === out(v) ? v : own ? n : Math.min(hi, Math.max(lo, qRead(n, kind, us)))); }, { min: out(lo), max: out(hi), empty: EMPTY.has(k) });
          if (bad.has(key)) { i.value = bad.get(key)[0]; i.setAttribute('aria-invalid', 'true'); }
        }
        i.dataset.genField = key; p.append(...field(label, i));
      }
      const d = el('details', { className: 'dc-fold', open: opened.get('chk-' + g) ?? g !== 'held', dataset: { genGroup: 'chk-' + g } }, el('summary', {}, tr('gen.chk.g.' + g)), p, el('p', { className: 'dc-note' }, tr('gen.chk.hint.' + g + (g === 'loads' ? own : ''))));
      d.addEventListener('toggle', () => opened.set('chk-' + g, d.open)); return d;
    });
  }

  /** The answer for this form: worked out a moment later, so that the picture comes first. */
  function show(rec, { name = '', fits, take }) {
    const mine = ++turn, box = el('div', { className: 'dc-block', dataset: { genChk: rec.check ? 'wait' : 'model' }, 'aria-live': 'polite' }); if (!rec.check) { box.append(el('p', { className: 'dc-note is-warn' }, tr('gen.chk.unchecked'))); return box; }
    box.append(el('p', { className: 'dc-note' }, tr('gen.chk.wait')));
    setTimeout(() => {
      if (mine !== turn || !box.isConnected) return; const res = solve.check(rec);
      box.dataset.genChk = res.ok ? res.status : 'none'; const head = el('p', { className: 'dc-note dc-joint-verdict ' + (!res.ok || res.status === 'open' ? 'is-open' : res.status === 'over' ? 'is-hard is-fail' : 'is-pass') }, R.verdict(res, tr));
      if (!res.ok) { box.replaceChildren(head); return; }
      const L = R.lists(res, tr), list = (key, rows, cls) => (rows.length ? [el('p', { className: 'dc-note' }, tr(key)), el('ul', { className: 'dc-msgs' }, ...rows.map((q) => li(cls, q)))] : []), ask = el('div', { dataset: { genChkAsk: '' } }), o = () => ({ rec, res, t: tr, set: us, date: localDay(), name }), file = [safeName(), tr('gen.chk.file' + own)].filter(Boolean).join('-');
      const table = el('table', { className: 'dc-table dc-gen-chk-table' }, el('thead', {}, el('tr', {}, ...['stair.chk.col.who', 'stair.chk.col.section', 'gen.chk.use', 'aisc.col.state'].map((k) => el('th', { scope: 'col' }, tr(k))))),
        el('tbody', {}, ...res.rows.map((r) => el('tr', { className: r.status === 'over' ? 'is-hard' : '', dataset: { genChkRow: r.role, state: r.status } }, el('td', {}, R.memberText(r.role, tr)), el('td', {}, r.name), el('td', { className: 'dc-num-cell' }, R.ratioOf(r)), el('td', {}, R.stateText(r, tr, res), el('small', { className: 'dc-joint-clause' }, [R.whatText(r, tr), r.clause, r.set].filter(Boolean).join(' · ')), ...(r.limits ? [el('small', { className: 'dc-joint-clause' }, R.limitsText(r, tr))] : []))))));
      const more = el('button', { type: 'button', className: 'btn-line btn-sm-dc', disabled: res.status !== 'over', dataset: { genChkPropose: '' }, onclick: () => suggest(more, ask) }, tr('gen.chk.propose'));
      box.replaceChildren(head, ...list('gen.chk.missing', [...L.missing, ...L.doubt], 'is-warn'), el('div', { className: 'dc-joint-scroll' }, table), el('ul', { className: 'dc-msgs' }, ...R.limitRows(res, tr, us).map((r) => li(r.over ? 'is-hard' : 'is-ok', `${r.name}: ${r.text}`))), ...(res.reactions ? [el('p', { className: 'dc-note', dataset: { genChkFeet: '' } }, tr('gen.chk.feet') + ': ' + R.feetText(res, tr, us))] : []),
        ask, el('div', { className: 'dc-actions' }, more, btn('aisc.pdf', { genChkPdf: '' }, async () => { const q = R.portalPdf(o()); if ((await download(file + '.pdf', q.bytes, 'application/pdf')) !== false) print(q.missing ? tr('aisc.missing', { n: q.missing }) : tr('aisc.done.pdf')); }), btn('aisc.csv', { genChkCsv: '' }, async () => { if ((await download(file + '.csv', '\ufeff' + R.portalCsv(o()), 'text/csv')) !== false) print(tr('aisc.done.csv')); })),
        el('details', { className: 'dc-fold' }, el('summary', {}, tr('gen.chk.open')), el('ul', { className: 'dc-msgs' }, ...L.open.map((q) => li('', q)))), el('p', { className: 'dc-note' }, tr('aisc.aid')));
    }, 30);
    async function suggest(b, ask) {
      b.disabled = true; ask.replaceChildren(el('p', { className: 'dc-note' }, tr('gen.chk.prop.wait'))); await NEXT(); const gone = () => mine !== turn || !box.isConnected, fam = CATALOG.get(String(rec.raf).toUpperCase())?.family || 'W';
      const names = [...CATALOG.values()].filter((p) => p.family === fam && p.kind === 'I' && !isLegacyName(p.name)).map((p) => p.name), cold = [...CATALOG.values()].filter((p) => p.kind === 'LC' || p.kind === 'Z').map((p) => p.name);
      let P; try { P = await solve.propose(rec, { names, cold, fits, tick: async () => { await NEXT(); if (gone()) throw new Error('gone'); } }); } catch (e) { if (gone()) return; throw e; }
      if (gone()) return; const rows = P.changes.map((c) => li('', tr('gen.chk.prop.row', { what: R.memberText(c.role, tr), from: c.from, to: c.to })));
      ask.replaceChildren(el('div', { className: 'dc-gen-ask', role: 'group', 'aria-label': tr('gen.chk.prop.title') }, el('p', { className: 'dc-sub' }, tr(rows.length ? 'gen.chk.prop.title' : 'gen.chk.prop.none')), ...(rows.length ? [el('ul', { className: 'dc-msgs', dataset: { genChkChanges: String(rows.length) } }, ...rows), el('p', { className: 'dc-note' }, tr('gen.chk.prop.then') + ' ' + R.verdict(P.res, tr))] : []),
        ...(P.res.status === 'over' ? [el('p', { className: 'dc-note is-warn' }, tr('gen.chk.prop.left'))] : []), el('div', { className: 'dc-actions' }, ...(rows.length ? [btn('gen.chk.prop.take', { genChkTake: '' }, () => take(Object.fromEntries(P.changes.map((c) => [c.role, c.to]))), 'btn-plot')] : []), btn('gen.ask.cancel', { genChkLeave: '' }, () => { ask.replaceChildren(); b.disabled = false; }))));
    }
    return box;
  }
  return { mode, groups, show, stop: () => { turn++; } };
}
