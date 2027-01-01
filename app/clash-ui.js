/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clash-ui.js: the Clashes tab: what the check found, assembly by assembly and by cause, with what would clear it (clash-fix.js).
 * mountClash(ctx) is called once by start(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables start() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { clashCheck } from './clash.js';
import { boltClashes, reviewClashes, fixOf, fixesOf, applyFixes } from './clash-fix.js';
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { nodeName } from './model.js';
import { askDetach } from './xf-ui.js';

export function mountClash(ctx) {
  const { hiddenPhases, print, exists, setTool, setSelection, numIn, renderReport, edit } = ctx;
  const ROWS = 10, FIXABLE = new Set(['end', 'cross', 'member', 'square']), open = new Set();   // rows of a cause shown at first; causes with fixes to try; those opened

  function runClashes() {
    const phases = new Set(ctx.model.state.phases.map((p) => p.n).filter((n) => !hiddenPhases.has(n)));
    const opts = { tol: ctx.clashTol, phases }, res = clashCheck(ctx.model.state, ctx.built, opts);
    res.clashes = [...res.clashes, ...boltClashes(ctx.model.state, ctx.built, opts)];
    ctx.clashRes = { ...res, groups: reviewClashes(ctx.model.state, ctx.built, ctx.marks, res.clashes, opts), version: ctx.model.version, hidden: hiddenPhases.size };
    ctx.reportTab = 'clashes';
    renderReport();
    const n = ctx.clashRes.clashes.length;
    // n chooses the plural form: the clashes found, or, where the text counts them, the parts checked
    print(tr(n ? 'clash.found' : 'clash.none', { n: n || ctx.clashRes.checked, parts: ctx.clashRes.checked, ms: ctx.clashRes.ms }));
  }
  /** Puts fixes in the model as one undo step, checks again and says what came of it. */
  function make(places) {
    if (ctx.clashRes.version !== ctx.model.version) { print(tr('clash.stale')); return; }
    print(tr('clash.trying'));
    setTimeout(() => {
      const before = ctx.clashRes.clashes.length, fixes = fixesOf(ctx.clashRes.groups, places);
      if (!fixes.length) { print(tr('clash.fix.none')); renderReport(); return; }
      if (!askDetach(new Set(fixes.map((f) => f.member).filter((id) => id && ctx.model.member(id)?.gen)).size)) { print(''); return; }   // it takes them out of their rack or platform
      if (edit(tr('clash.undo.fix'), (tx) => applyFixes(tx, fixes)) === null) return;
      runClashes();
      print(tr('clash.fix.done', { n: fixes.length, before, after: ctx.clashRes.clashes.length }));
    }, 30);
  }
  const fixText = (f) => {
    const id = f.member || f.conn.beam || f.conn.brace, mark = ctx.marks.partMark.get(id) || '';
    return f.kind === 'connect' ? tr('clash.fix.connect.' + f.conn.type, { mark }) : f.kind === 'plumb' ? tr('clash.fix.plumb', { mark, end: tr('app.word.' + f.end) }) : f.kind === 'shift' ? tr('clash.fix.shift', { mark, by: f.by }) : tr('clash.fix.shorten', { mark, by: f.by, end: tr('app.word.' + f.end) });
  };
  function section(cause, groups) {
    const places = groups.flatMap((g) => g.places), n = groups.reduce((s, g) => s + g.count, 0), stale = ctx.clashRes.version !== ctx.model.version, shown = open.has(cause) ? groups : groups.slice(0, ROWS);
    const rows = shown.map((g) => {
      const p = g.places[0], fix = !stale && FIXABLE.has(cause) ? fixOf(ctx.clashRes.groups, p) : null, c = p.hit.c;
      return el('tr', { dataset: { clash: '' } },
        el('td', {}, g.marks.map((m) => m || '?').join(' – ') + (g.places.length > 1 ? ' ×' + g.places.length : '')),
        el('td', {}, g.parts.slice(0, 4).map(([a, b]) => (a === '*' ? tr('clash.bolt') : a) + ' · ' + b).join(', ') + (g.parts.length > 4 ? ' …' : '')),
        el('td', { className: 'n' }, String(g.depth)), el('td', {}, nodeName(ctx.model.state, g.at)),
        el('td', {}, fix ? fixText(fix) : FIXABLE.has(cause) ? tr('clash.fix.byhand') : ''),
        el('td', {}, el('button', { type: 'button', className: 'dc-linkbtn', onclick: () => { if (ctx.tool !== 'select') setTool('select'); setSelection([c.a, c.b].filter(exists)); ctx.view?.focusPoint(c.at, 2500); globalThis.ccShellPhone?.close(); print(tr('clash.shown', { a: c.kind === 'bolt' ? tr('clash.bolt') : refLabel(c.a, c.aPart), b: refLabel(c.b, c.bPart), d: c.depth })); } }, tr('clash.show')),
          fix ? ' ' : null, fix ? el('button', { type: 'button', className: 'dc-linkbtn', dataset: { clashFix: cause }, title: g.places.length > 1 ? tr('clash.fix.places', { n: g.places.length }) : '', onclick: () => make(g.places) }, tr('clash.fix.make')) : null));
    });
    return [
      el('div', { className: 'dc-rep-head', dataset: { clashCause: cause } }, el('h4', {}, tr('clash.cause.' + cause) + ' — ' + tr('clash.places', { n, places: places.length })),
        FIXABLE.has(cause) && !stale ? el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { clashFixAll: cause }, onclick: () => make(places) }, tr('clash.fix.all')) : null),
      el('p', { className: 'dc-note' }, tr('clash.do.' + cause)),
      el('table', { className: 'dc-table' }, el('thead', {}, el('tr', {}, ...['asm', 'parts'].map((k) => el('th', { scope: 'col' }, tr('clash.col.' + k))), el('th', { scope: 'col', className: 'n' }, tr('clash.col.depth')), el('th', { scope: 'col' }, tr('clash.col.at')), el('th', { scope: 'col' }, FIXABLE.has(cause) ? tr('clash.col.fix') : ''), el('th', { scope: 'col' }, ''))), el('tbody', {}, ...rows)),
      groups.length > ROWS ? el('button', { type: 'button', className: 'dc-linkbtn', onclick: () => { if (open.has(cause)) open.delete(cause); else open.add(cause); renderReport(); } }, tr(open.has(cause) ? 'clash.less' : 'clash.more', { n: groups.length })) : null,
    ].filter(Boolean);
  }
  /** One side of a clash, by the part's own mark and section (a stair's or a connection's part too). */
  const refLabel = (r, id) => (r.kind === 'footing' ? (ctx.marks.footingMark.get(r.id) || '') + ' ' + tr('clash.footing') : (ctx.marks.partMark.get(id) || '') + ' ' + (ctx.built.byId.get(id)?.profileName || ''));
  /** The two views of the tab: the causes with their proposals, and the rules with what is kept of each clash (clash-follow-ui.js). */
  let view = '';
  function views(follow) {
    const b = (v, label) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', 'aria-pressed': String((v === 'follow') === follow), dataset: { clashView: v }, onclick: () => { view = v; renderReport(); } }, label);
    return el('div', { className: 'dc-cl-views', role: 'group', 'aria-label': tr('clash.title') }, b('causes', tr('clash.view.causes')), b('follow', tr('clash.view.follow')));
  }
  function clashPanel() {
    const s = ctx.model.state;
    if (view ? view === 'follow' : !ctx.clashRes && (s.refModels || s.clashRules || s.clashBook)) return [views(true), ...ctx.follow().panel()];
    const tol = numIn(ctx.clashTol, (v) => { ctx.clashTol = Math.max(0, Math.min(50, v)); }, { min: 0, max: 50, step: 0.5, id: 'dc-clash-tol' });
    tol.dataset.clashTol = '';
    const head = el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('clash.title')),
      el('label', { for: 'dc-clash-tol', className: 'dc-muted' }, tr('clash.tol')), tol,
      el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { clashRun: '' }, onclick: () => { tol.dispatchEvent(new Event('change')); runClashes(); } }, tr('clash.run')));
    const out = [views(false), head];
    if (!ctx.clashRes) { out.push(el('p', { className: 'dc-note' }, tr('clash.intro'))); return out; }
    if (ctx.clashRes.version !== ctx.model.version) out.push(el('p', { className: 'dc-warn' }, tr('clash.stale')));
    if (!ctx.clashRes.clashes.length) out.push(el('p', { className: 'dc-note' }, tr('clash.clean', { n: ctx.clashRes.checked, parts: ctx.clashRes.checked })));
    else {
      const by = new Map();
      for (const g of ctx.clashRes.groups) { if (!by.has(g.cause)) by.set(g.cause, []); by.get(g.cause).push(g); }
      for (const [cause, groups] of by) out.push(...section(cause, groups));
    }
    if (ctx.makeIssues && ctx.clashRes.clashes.length && ctx.clashRes.version === ctx.model.version) head.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { clashIssues: '' }, onclick: () => ctx.makeIssues(ctx.clashRes.clashes) }, tr('bcf.clash.make')));   // bcf-from.js
    out.push(el('p', { className: 'dc-note' }, tr('clash.note') + (ctx.clashRes.hidden ? ' ' + tr('clash.hidden') : '')));
    return out;
  }

  return { clashPanel };
}
