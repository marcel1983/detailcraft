/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-gen-ui.js — "How the sheets are written" (sheet-gen.js): a line in both drawings' windows while a project's sheets are written the older way or a mark stands for pieces with other
 * shop bolts, and the window that says what would change, which issued sheets would then need a revision, and does it in one undo step. The way back is in the same window.
 *
 *   sheetFacts({ state, built, marks })   → { on, all, none, twice, lost, unlike }   no DOM: what the line and the window say of the bolts; lost: bolts that go through no piece of the model
 *   wouldChange(state, next, draw, marks, nextMarks) → [{ number, rev }]       the issued sheets that are as issued now and would show as changed
 *   steady({ state, built, marks }, next) → [kept marks] the marks of assemblies to keep with a change of how the sheets are written, so that none changes by it in a project with something issued:
 *                                         first the marks that stand for pieces with other shop bolts (mark-rules.js shopBoltsWay), then any other that would be another one
 *   heldMarks(state, marks) → [kept marks] of those that stand for pieces with other shop bolts and are not kept yet: issuing any sheet keeps them
 *   mountSheetGen({ ctx, root, edit, draw, after, dialogs }) → { sync(), open(), join(dialog) → { sync() } }
 *                                         join: a window made when it is opened (the reinforcement drawings', rc-ui.js), until it closes. Its line is always there: it is the only way in and back of a project without steel
 *   sheetGenTool(host)                    the button in the bar's group "Sheet" (sheet-tools.js)
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { SHEET_GEN, sheetGenOn, barListOn, genOf } from './sheet-gen.js';
import { barWays } from './bars2.js';
import { bendingSchedule } from './rebar.js';
import { rcBuild, mergeSchedule } from './rc-detail.js';
import { cleanSetup } from './sheet-state.js';
import { boltCount, elsewhere } from './sheet-bolts.js';
import { sheetStatus } from './issues.js';
import { markParts } from './marks.js';
import { markOpts } from './mark-rules.js';
import { keptFrom } from './kept-marks.js';

const SHOWN = 40;

export function sheetFacts({ state, built, marks }) {
  const on = sheetGenOn(state), n = on ? { all: built.bolts.length, none: 0, twice: 0 } : boltCount({ state, built, marks });
  return { on, ...n, lost: elsewhere({ state, built, marks }).none.length, unlike: marks.unlike || [] };
}
/** How many marks the lists of bars have now, and how many of them would be of other bars, or gone, or new, in `next`. */
export function barChange(state, next) {
  const of = (s) => new Map(mergeSchedule(bendingSchedule(s.footings || [], barWays(s)), rcBuild(s)).rows.map((r) => [r.mark, JSON.stringify([r.bar, r.shape, Object.entries(r.dims).map(([k, v]) => k + Math.round(v)), Math.round(r.length), r.count, r.elements])]));
  const a = of(state), b = of(next); let changed = 0;
  for (const m of new Set([...a.keys(), ...b.keys()])) if (a.get(m) !== b.get(m)) changed++;
  return { n: a.size, changed };
}
export function wouldChange(state, next, draw, marks, nextMarks = marks) {
  const out = [];
  if (!state.issues?.length) return out;
  for (const kind of ['dwg', 'shop']) {
    if (!state.issues.some((x) => /^(shop|parts):/.test(x.sheet) === (kind === 'shop'))) continue;
    const was = draw(kind, state, marks), now = draw(kind, next, nextMarks), a = sheetStatus(was, state.issues), b = sheetStatus(now, state.issues);
    for (const s of was) { const x = a.get(s.id), y = b.get(s.id); if (x.issued && !x.changed && (!y || y.changed)) out.push({ number: s.number || s.mark, rev: x.rev }); }
  }
  return out;
}
/** The marks that stand for pieces with other shop bolts, as records to keep. */
export const heldMarks = (state, marks) => { const one = new Set((marks.unlike || []).map((u) => u.mark)); for (const k of state.keptMarks || []) one.delete(String(k.id).startsWith('asm:') ? k.m : ''); return one.size ? keptFrom(marks, []).filter((k) => k.id.startsWith('asm:') && one.has(k.m)) : []; };
export function steady({ state, built, marks }, next) {
  const had = new Set((state.keptMarks || []).map((k) => k.id)); let out = [];
  if (!state.issues?.length) return out;
  const all = keptFrom(marks, []).filter((k) => k.id.startsWith('asm:') && !had.has(k.id)), one = new Set((marks.unlike || []).map((u) => u.mark)), kept = () => ({ ...next, keptMarks: [...(state.keptMarks || []), ...out] });
  out = all.filter((k) => one.has(k.m));
  const now = markParts(built, markOpts(kept())).asmMark; if (all.some((k) => k.ids.some((id) => now.get(id) !== k.m))) out = all.filter((k) => one.has(k.m) || k.ids.some((id) => now.get(id) !== k.m));
  return out;
}
const withGen = (state, gen) => { const c = cleanSetup({ ...state.sheetSetup, sheetGen: gen }), out = { ...state }; if (c) out.sheetSetup = c; else delete out.sheetSetup; return out; };
const withMarks = (state) => ({ ...state, numbering: { ...state.numbering, shopBolts: true } });

export function mountSheetGen({ ctx, root, edit, draw, after, dialogs }) {
  const line = (d) => { const say = el('span', { className: 'dc-note' }), go = el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { sheetGenOpen: '' }, onclick: open }, tr('sgen.see')), box = el('div', { className: 'dc-sgen-line', role: 'status', dataset: { sheetGen: '' }, hidden: true }, say, ' ', go); d.querySelector('.dc-dlg-foot').before(box); return { d, box, say, go }; }, lines = dialogs.map(line);
  const X = () => ({ state: ctx.model.state, built: ctx.built, marks: ctx.marks });
  function sync() {
    const f = sheetFacts(X()), words = [...(f.on ? [] : [f.none || f.twice ? tr('sgen.line.bolts', { none: f.none, twice: f.twice }) : tr('sgen.line.old')]), ...(f.lost ? [tr('sgen.line.lost', { n: f.lost })] : []), ...(f.unlike.length ? [tr('sgen.line.unlike', { list: f.unlike.slice(0, 6).map((u) => u.mark).join(', ') + (f.unlike.length > 6 ? ' …' : '') })] : [])];
    for (const l of lines) if (!l.bars) { l.box.hidden = !words.length; l.say.textContent = words.join(' '); }
    const old = !f.on ? tr('sgen.line.old') : barListOn(ctx.model.state) ? '' : tr('bar2.gen.old');
    for (const l of lines) if (l.bars) { l.box.hidden = false; l.say.textContent = old; l.go.textContent = old ? tr('sgen.see') : tr('sgen.title') + '…'; }
  }
  function join(d) { const l = { ...line(d), bars: true }; lines.push(l); d.addEventListener('close', () => lines.splice(lines.indexOf(l), 1), { once: true }); return { sync }; }
  let dlg = null;
  function open() {
    if (dlg) return;
    const m = ctx.model, v = m.version, { state, built, marks } = X(), f = sheetFacts({ state, built, marks }), p = (s) => el('p', {}, s), note = (s) => el('p', { className: 'dc-note' }, s);
    const issued = (l, none) => (l.length ? [note(tr('sgen.issued', { n: l.length })), el('p', { dataset: { sheetGenIssued: '' } }, l.slice(0, SHOWN).map((x) => x.number + ' (' + x.rev + ')').join(', ') + (l.length > SHOWN ? ' …' : ''))] : [note(tr(none))]);
    const say = el('span', { className: 'dc-note', role: 'status' });
    const act = (key, label, fn, done = () => key) => el('button', { type: 'button', className: 'btn-plot btn-sm-dc', dataset: { sheetGenDo: key }, onclick: () => {
      if (ctx.model !== m || m.version !== v) { say.textContent = tr('mrule.moved'); return; }   // a colleague's edit came in
      if (edit(label, (tx) => { fn(tx); return true; }) === null) return;
      dlg.close(); after(); lines.find((l) => l.d.open)?.d.querySelector('select')?.focus(); ctx.print?.(tr('sgen.done.' + done()));   // the line's button is gone: Ctrl+Z must still be the window's
    } }, label);
    const bars = barListOn(state), next = withGen(state, bars ? 2 : f.on ? null : SHEET_GEN), stay = steady({ state, built, marks }, next), body = [];
    const lists = (to) => { const c = barChange(state, to); return note(!c.n ? tr('bar2.gen.none') : c.changed ? tr('bar2.gen.count', c) : tr('bar2.gen.same', c)); };
    // three steps: the older way, the sheets the newer way (2), the lists of bars too (3); each step back goes to the one before it
    if (bars) body.push(p(tr('sgen.on')), p(tr('bar2.gen.on')), lists(next), act('bars-back', tr('bar2.gen.back'), (tx) => tx.setSheetSetup({ sheetGen: 2 })));
    else if (genOf(state) === 2) body.push(p(tr('sgen.on')), p(tr('bar2.gen.old') + ' ' + tr('bar2.gen.if')), lists(withGen(state, SHEET_GEN)), act('bars', tr('bar2.gen.go'), (tx) => tx.setSheetSetup({ sheetGen: SHEET_GEN })));
    if (f.on && !bars) body.push(...issued(wouldChange(state, next, draw, marks), 'sgen.issued.none'), act('back', tr('bar2.gen.sheets-back'), (tx) => { tx.setSheetSetup({ sheetGen: null }); tx.keepMarks(stay); }));
    if (!f.on) {
      body.push(p(tr('sgen.what')), el('ul', {}, el('li', {}, tr('sgen.what.bolts') + (f.none || f.twice ? ' ' + tr('sgen.what.count', { none: f.none, twice: f.twice }) : '')), ...['turned', 'lean', 'sizes'].map((k) => el('li', {}, tr('sgen.what.' + k))), el('li', {}, tr('bar2.gen.what'))), note(tr('sgen.what.same')), lists(next),
        ...issued(wouldChange(state, next, draw, marks), 'sgen.issued.none'), act('go', tr('sgen.go'), (tx) => { tx.setSheetSetup({ sheetGen: SHEET_GEN }); tx.keepMarks(stay); }));
    }
    if (f.unlike.length) {
      const st = withMarks(state), after2 = markParts(built, markOpts(st));
      body.push(el('h3', { className: 'dc-h' }, tr('sgen.unlike')), p(tr('sgen.unlike.what')),
        el('ul', {}, ...f.unlike.slice(0, SHOWN).map((u) => el('li', {}, tr('sgen.unlike.row', { mark: u.mark, list: u.classes.map((c) => c.ids.length + ' x ' + after2.asmMark.get(c.ids[0])).join(', ') })))),
        ...issued(wouldChange(state, st, draw, marks, after2), 'sgen.issued.none'), act('marks', tr('sgen.unlike.go'), (tx) => tx.setNumbering({ shopBolts: true })));
    } else if (state.numbering?.shopBolts) body.push(note(tr('sgen.unlike.on')), act('marks-back', tr('sgen.unlike.back'), (tx) => tx.setNumbering({ shopBolts: false }), () => (ctx.marks.unlike?.length ? 'marks-back' : 'marks-apart')));
    dlg = el('dialog', { className: 'dc-dialog dc-boltlen dc-sgen', 'aria-labelledby': 'dc-sgen-h', dataset: { sheetGenDlg: '' } }, el('div', { className: 'dc-dlg' },
      el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-sgen-h' }, tr('sgen.title')), el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('page.dlg.close'), onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))),
      el('div', { className: 'dc-boltlen-view' }, ...body), el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, say, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { sheetGenDo: 'close' }, onclick: () => dlg.close() }, tr('sgen.close')))));
    dlg.addEventListener('close', () => { dlg.remove(); dlg = null; });
    root.append(dlg); dlg.showModal();
  }
  return { sync, open, join };
}
export function sheetGenTool(host) {
  if (!host.ctx.sheetGen) return null;
  const go = el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { sheetGenOpen: 'bar' }, onclick: () => host.ctx.sheetGen.open() }, tr('sgen.title') + '…');
  return { id: 'sgen', panel(slot) { if (!slot.contains(go)) slot.append(go); slot.hidden = false; } };
}
