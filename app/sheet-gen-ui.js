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
 *   lostDims(state, next, draw, marks) → { n, sheets: [number] }     the dimensions that a person moved, hid or added and that are drawn now and would find nothing to hold on to
 *   planChange(state, next, draw, marks) → { changed: [{ number, rev }], numbers: [{ was, now, rev }], fresh: [number], gone: [number] }      what another setup does to the plans and to the numbers
 *                                         of the sheets: changed and numbers are of issued sheets only. A project with concrete has the choice to draw it on the general plans here (rc-plan.js)
 * With the newer way on, the window also has a tick for each thing its sheets can say besides (sheet-says.js), and which issued sheets would change with the ticks as they stand. Both
 * windows' line and the question before a sheet is issued (askUnbuilt) tell of a project whose sheets say something this version cannot draw.
 *
 *   askUnbuilt(state) → false when the person does not want to issue sheets that lack it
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
import { BUILT, unbuilt } from './sheet-says.js';
import { northField } from './sheet-dir-ui.js';

const SHOWN = 40;

export function sheetFacts({ state, built, marks }) {
  const on = sheetGenOn(state), n = on ? { all: built.bolts.length, none: 0, twice: 0 } : boltCount({ state, built, marks });
  return { on, ...n, lost: elsewhere({ state, built, marks }).none.length, unlike: marks.unlike || [] };
}
/** How many marks the lists of bars have now, and how many of them would be of other bars, or gone, or new, in `next`. */
export function barChange(state, next, built = null) {   // built: { was, now }, what rcBuild made of them already
  const of = (s, rb) => new Map(mergeSchedule(bendingSchedule(s.footings || [], barWays(s)), rb || rcBuild(s)).rows.map((r) => [r.mark, JSON.stringify([r.bar, r.shape, Object.entries(r.dims).map(([k, v]) => k + Math.round(v)), Math.round(r.length), r.count, r.elements])]));
  const a = of(state, built?.was), b = of(next, built?.now); let changed = 0;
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
export function lostDims(state, next, draw, marks) {
  const out = { n: 0, sheets: [] }; if (!state.dimEdits?.length) return out;
  const lost = (l) => new Map(l.map((s) => [s.id, s])), was = lost(draw('dwg', state, marks)), now = lost(draw('dwg', next, marks));
  for (const [id, s] of was) { const had = new Set(s.adjust?.lost || []), z = now.get(id), gone = z ? (z.adjust?.lost || []).filter((k) => !had.has(k)).length : (s.adjust?.groups || []).filter((g) => g.edit).length; if (gone) { out.n += gone; out.sheets.push(s.number || s.mark || s.id); } }
  return out;
}
export function planChange(state, next, draw, marks) {
  const out = { changed: [], numbers: [], fresh: [], gone: [] }; if (!state.issues?.length) return out;   // nothing went out: nothing to say of it, and a large set takes a while to draw
  const was = draw('dwg', state, marks), now = draw('dwg', next, marks), a = sheetStatus(was, state.issues), b = sheetStatus(now, state.issues), had = new Map(was.map((s) => [s.id, s])), has = new Map(now.map((s) => [s.id, s]));
  for (const s of was) {
    const n = has.get(s.id), x = a.get(s.id); if (!n) { out.gone.push(s.number); continue; }
    if (!x?.issued) continue;
    if (!x.changed && b.get(s.id)?.changed) out.changed.push({ number: s.number, rev: x.rev });
    if (n.number !== s.number) out.numbers.push({ was: s.number, now: n.number, rev: x.rev });
  }
  for (const s of now) if (!had.has(s.id)) out.fresh.push(s.number + ' ' + s.title);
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
const withSetup = (state, x) => { const c = cleanSetup({ ...state.sheetSetup, ...x }), out = { ...state }; if (c) out.sheetSetup = c; else delete out.sheetSetup; return out; };
const withMarks = (state) => ({ ...state, numbering: { ...state.numbering, shopBolts: true } });

const lacks = (state) => { const l = unbuilt(state); return l.length ? tr('says.unbuilt', { words: l.map((w) => tr('says.w.' + w)).join(', ') }) : ''; };
export const askUnbuilt = (state) => { const s = lacks(state); return !s || window.confirm(s + ' ' + tr('says.unbuilt.ask')); };

export function mountSheetGen({ ctx, root, edit, draw, after, dialogs }) {
  const line = (d) => { const say = el('span', { className: 'dc-note' }), go = el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { sheetGenOpen: '' }, onclick: open }, tr('sgen.see')), box = el('div', { className: 'dc-sgen-line', role: 'status', dataset: { sheetGen: '' }, hidden: true }, say, ' ', go); d.querySelector('.dc-dlg-foot').before(box); return { d, box, say, go }; }, lines = dialogs.map(line);
  const X = () => ({ state: ctx.model.state, built: ctx.built, marks: ctx.marks });
  function sync() {
    const f = sheetFacts(X()), less = lacks(ctx.model.state), words = [...(less ? [less] : []), ...(f.on ? [] : [f.none || f.twice ? tr('sgen.line.bolts', { none: f.none, twice: f.twice }) : tr('sgen.line.old')]), ...(ctx.model.state.rc?.elements.length && !ctx.model.state.sheetSetup?.planConcrete ? [tr('bar2.plan.line')] : []), ...(f.lost ? [tr('sgen.line.lost', { n: f.lost })] : []), ...(f.unlike.length ? [tr('sgen.line.unlike', { list: f.unlike.slice(0, 6).map((u) => u.mark).join(', ') + (f.unlike.length > 6 ? ' …' : '') })] : [])];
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
    /** What else the sheets say: a tick each, and what the ticks as they stand would do to the issued sheets. The words this version cannot draw stay as they are. */
    function ticks() {
      const had = state.sheetSetup.says || [], box = new Map(BUILT.map((w) => [w, el('input', { type: 'checkbox', checked: had.includes(w), dataset: { says: w }, onchange: look })])), told = el('div', { role: 'status', dataset: { saysTold: '' } }, note(tr('says.same')));
      const list = () => [...had.filter((w) => !BUILT.includes(w)), ...BUILT.filter((w) => box.get(w).checked)], was = state.sheetSetup.north, north = northField(was, look), from = el('select', { className: 'dc-input', dataset: { saysHeights: '' }, onchange: look }, ...['top', 'bottom'].map((v) => el('option', { value: v, selected: v === (state.sheetSetup.heights || 'top') }, tr('says.one.' + v)))),
        more = () => ({ says: list(), north: north.value() ?? null, heights: from.value === 'bottom' ? 'bottom' : null }), same = () => (north.value() ?? undefined) === was && from.value === (state.sheetSetup.heights || 'top') && BUILT.every((w) => box.get(w).checked === had.includes(w));
      const go = act('says', tr('sgen.go'), (tx) => tx.setSheetSetup(more()), () => 'go'); go.disabled = true; let turn = 0;
      function look() {
        const now = ++turn, bad = north.value() === undefined; go.disabled = bad || same(); if (bad) { told.replaceChildren(); return; } if (same()) { told.replaceChildren(note(tr('says.same'))); return; }
        told.replaceChildren(note(tr('says.busy')));
        setTimeout(() => { if (now !== turn || !dlg) return; const next = withSetup(state, more()), gone = lostDims(state, next, draw, marks);
          told.replaceChildren(...issued(wouldChange(state, next, draw, marks), 'sgen.issued.none'), ...(gone.n ? [el('p', { dataset: { saysLost: '' } }, tr('says.lost', { n: gone.n, sheets: gone.sheets.slice(0, SHOWN).join(', ') + (gone.sheets.length > SHOWN ? ' …' : '') }))] : [])); }, 30);   // once the words are on the screen: a large model takes a while
      }
      return [el('h3', { className: 'dc-h' }, tr('says.title')), p(tr('says.what')), el('div', { className: 'dc-says' }, ...BUILT.flatMap((w) => [el('label', { className: 'dc-check' }, box.get(w), ' ', tr('says.' + w)), ...(w === 'dir' ? [north.box] : w === 'one' ? [el('label', { className: 'dc-says-from' }, tr('says.one.from') + ' ', from)] : [])])), told, go];
    }
    /** The concrete on the general plans: what it does to the issued sheets, and then the choice. */
    function plans() {
      const on = state.sheetSetup?.planConcrete === true, any = !!state.rc?.elements.length; if (!on && !any) return [];
      const told = el('div', { role: 'status', dataset: { planTold: '' } }, note(tr(any ? 'says.busy' : 'bar2.plan.none'))), go = act(on ? 'plan-back' : 'plan', tr(on ? 'bar2.plan.back' : 'bar2.plan.go'), (tx) => tx.setSheetSetup({ planConcrete: on ? null : true }));
      const some = (l) => l.slice(0, SHOWN).join(', ') + (l.length > SHOWN ? ' …' : '');
      if (any) { go.disabled = true; setTimeout(() => { if (!dlg) return; const c = planChange(state, withSetup(state, { planConcrete: on ? null : true }), draw, marks), l = [];
        if (c.changed.length) l.push(tr('bar2.plan.changed', { n: c.changed.length, list: some(c.changed.map((x) => x.number + ' (' + x.rev + ')')) }));
        if (c.numbers.length) l.push(tr('bar2.plan.numbers', { n: c.numbers.length, list: some(c.numbers.map((x) => tr('bar2.plan.row', { was: x.was + ' (' + x.rev + ')', now: x.now }))) }));
        if (!l.length) l.push(tr('bar2.plan.quiet')); if (c.fresh.length) l.push(tr('bar2.plan.new', { list: some(c.fresh) })); if (c.gone.length) l.push(tr('bar2.plan.gone', { list: some(c.gone) }));
        told.replaceChildren(...l.map(note)); go.disabled = false; }, 30); }   // the window first: a large set takes a while to draw
      return [el('h3', { className: 'dc-h' }, tr('bar2.plan.title')), p(tr(on ? 'bar2.plan.on' : 'bar2.plan.off')), told, go];
    }
    /** The generic walls (gwall.js) and those of pieces (mas/mas-plan.js) on the general plans and elevations. No sheet is another for them, so there is nothing to look into first. */
    function walls() {
      const on = state.sheetSetup?.genericWalls !== false; if (!state.genericWalls?.length && !state.masonry?.length && on) return [];
      return [el('h3', { className: 'dc-h' }, tr('gwall.sheet.title')), p(tr(on ? 'gwall.sheet.on' : 'gwall.sheet.off')), note(tr('gwall.sheet.quiet')), act(on ? 'gwalls-off' : 'gwalls', tr(on ? 'gwall.sheet.back' : 'gwall.sheet.go'), (tx) => tx.setSheetSetup({ genericWalls: on ? false : null }))];
    }
    const bars = barListOn(state), next = withSetup(state, { sheetGen: bars ? 2 : f.on ? null : SHEET_GEN }), stay = steady({ state, built, marks }, next), body = [];
    const lists = (to) => { const c = barChange(state, to); return note(!c.n ? tr('bar2.gen.none') : c.changed ? tr('bar2.gen.count', c) : tr('bar2.gen.same', c)); };
    // three steps: the older way, the sheets the newer way (2), the lists of bars too (3); each step back goes to the one before it
    if (bars) body.push(p(tr('sgen.on')), ...ticks(), p(tr('bar2.gen.on')), lists(next), act('bars-back', tr('bar2.gen.back'), (tx) => tx.setSheetSetup({ sheetGen: 2 })));
    else if (genOf(state) === 2) body.push(p(tr('sgen.on')), ...ticks(), p(tr('bar2.gen.old') + ' ' + tr('bar2.gen.if')), lists(withSetup(state, { sheetGen: SHEET_GEN })), act('bars', tr('bar2.gen.go'), (tx) => tx.setSheetSetup({ sheetGen: SHEET_GEN })));
    if (f.on && !bars) body.push(...issued(wouldChange(state, next, draw, marks), 'sgen.issued.none'), act('back', tr('bar2.gen.sheets-back'), (tx) => { tx.setSheetSetup({ sheetGen: null }); tx.keepMarks(stay); }));
    if (!f.on) {
      body.push(p(tr('sgen.what')), el('ul', {}, el('li', {}, tr('sgen.what.bolts') + (f.none || f.twice ? ' ' + tr('sgen.what.count', { none: f.none, twice: f.twice }) : '')), ...['turned', 'lean', 'sizes'].map((k) => el('li', {}, tr('sgen.what.' + k))), el('li', {}, tr('bar2.gen.what'))), note(tr('sgen.what.same')), note(tr(state.sheetSetup?.says ? 'says.kept' : 'says.after')), lists(next),
        ...issued(wouldChange(state, next, draw, marks), 'sgen.issued.none'), act('go', tr('sgen.go'), (tx) => { tx.setSheetSetup({ sheetGen: SHEET_GEN }); tx.keepMarks(stay); }));
    }
    body.push(...plans(), ...walls());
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
