#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-analysis-steps.mjs — the panel of the analysis in five steps: every control it had before is in one of them, once, and none is lost; what each step says of its own
 * state; what somebody had open or half typed when it is drawn again. The whole tab as the program mounts it, in a stand-in page; invented models only.
 *   node bin/test-detailcraft-analysis-steps.mjs [--list]      --list: writes the controls there are now, for BEFORE
 */
import path from 'node:path';
import fs from 'node:fs';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
let bad = 0, n = 0; const ok = (v, what) => { n++; if (!v) { bad++; console.log('FAIL ' + what); } }, eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: ${JSON.stringify(a)} for ${JSON.stringify(b)}`);

import { Node, tick } from './small-page.mjs';

const VENDOR = pathToFileURL(path.join(ROOT, 'public_html/assets/vendor')).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { return s === 'three' ? { url: '${VENDOR}/three/current/three.module.js', format: 'module', shortCircuit: true } : n(s, c); }`));

const words = Object.fromEntries(['en', 'es-MX', 'es-ES'].map((l) => [l, JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'))]));
const I18n = await load('i18n.js'); I18n.init({ strings: words.en }); const { t } = I18n;
const { Model, starterState } = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), { mountAnalysis } = await load('analysis-ui.js'), AN = await load('analysis.js');

// ---- the controls ----
const CONTROL = 'button,input,select,textarea,summary,a';
/** What a control is told by: its data marks, or its name, or its words. Numbers of rows and ids are left out. */
function called(c) {
  const marks = Object.entries(c.attrs).filter(([k]) => k.startsWith('data-')).map(([k, v]) => k.slice(5) + (v && !/^(data-fa-point-at|data-fa-total-drop)$/.test(k) ? '=' + v : ''));
  const own = c.closest('details'), label = c.attrs['aria-label'] || (c.closest('label') ? c.closest('label').textContent : c.textContent);
  return c.tagName.toLowerCase() + ' ' + (c.tagName === 'SUMMARY' ? 'of ' + (Object.keys(own.attrs).filter((k) => k.startsWith('data-')).join() || own.className) : marks.length ? marks.join(' ') : '"' + label.trim().slice(0, 60) + '"');
}
/** The tab over a model that has something of everything, in the states that show each control. */
async function everything(visit) {
  const m = new Model(starterState('S')); let sel = [];
  m.change('f', (tx) => {
    const col = (x, y) => tx.addMember({ type: 'column', profile: 'W12x50', material: 'A992', start: [x, y, 0], end: [x, y, 4000] }), b = (p, q, type = 'beam') => tx.addMember({ type, profile: type === 'brace' ? 'HSS4x4x1/4' : 'W16x26', material: 'A992', start: p, end: q });
    for (const [x, y] of [[0, 0], [6000, 0], [0, 5000], [6000, 5000]]) col(x, y);
    b([0, 0, 4000], [6000, 0, 4000]); b([0, 5000, 4000], [6000, 5000, 4000]); b([0, 0, 4000], [0, 5000, 4000]); b([6000, 0, 4000], [6000, 5000, 4000]); b([0, 0, 0], [6000, 0, 4000], 'brace'); b([2000, 0, 4000], [2000, 2500, 4000]);
  });
  const ids = m.state.members.map((q) => q.id), out = [], app = { getModel: () => m, getBuilt: () => build(m.state), getMarks: () => markParts(build(m.state)), getDims: () => null, getView: () => null, edit: (l, f) => { const r = m.change(l, f); return r; }, selected: () => sel.map((id) => ({ kind: 'member', id })), select() {}, selectMany(l) { sel = l.map((q) => q.id); }, print: (s) => out.push(s), rerender() {}, download: async () => true, safeName: () => 'x', setBreakProblems() {} };
  const P = mountAnalysis(app), put = (o) => { m.change('a', (tx) => { tx.s.analysis = AN.cleanAnalysis({ ...(tx.s.analysis || AN.ANALYSIS_DEFAULTS(t)), ...o }); }); P.modelChanged(); }, look = async (what) => visit(what, P.panel(), P, m);
  await look('new');
  const D = [{ type: 'udl', member: ids[4], dir: 'Z', w: -10 }, { type: 'point', member: ids[4], dir: 'Z', P: -5000, a: 1000 }, { type: 'node', at: [0, 0, 4000], F: [1000, 0, 0, 0, 0, 0] }, { type: 'total', members: [ids[4], ids[5]], dir: 'Z', F: -20000, share: 'length' }];
  const base = { cases: [{ id: 'D', name: 'Dead', kind: 'dead', selfWeight: 1, loads: D }, { id: 'L', name: 'Live', kind: 'live', selfWeight: 0, loads: [] }, { id: 'X', name: 'Other', kind: 'other', selfWeight: 0, loads: [] }], combos: [{ id: 'C1', name: 'typed', factors: [{ case: 'D', f: 1 }] }], design: { code: 'asce-aisc' }, concrete: { floors: [{ id: 'F1', name: 'F1', z: 4000, w: 100 }] }, loads: { wind: { V: 50, vUnit: 'ms' }, site: { Ss: 1, S1: 0.4, siteClass: 'D' } } };
  put(base); sel = [ids[0]]; await look('column'); sel = [ids[4], ids[5]]; await look('beams');
  P.makeCombos(); await P.run(); if (P.result?.error || !P.result?.sol?.ok) throw new Error('the sample does not solve: ' + (P.result?.error || JSON.stringify(P.result?.sol?.error))); P.setMode('deflected'); P.runDesign(); P.runModal(); await P.runBreak(); await look('checked');
  const every = () => P.panel().flatMap((q) => [q, ...q.walk()]), press = async (k) => { const b = every().find((q) => k in q.attrs); if (!b) throw new Error('no ' + k); await b.click(); await new Promise((r) => { setTimeout(r, 0); }); };
  for (const k of ['data-fa-weld-run', 'data-joint-all-run', 'data-fa-rs-use', 'data-fa-rs-run', 'data-fa-th-run', 'data-fa-ps-run', 'data-fa-eq-make', 'data-fa-wind-make', 'data-fa-rc-run', 'data-fa-nl-run']) { await press(k); await look(k); }
  const pick = async (k, v) => { const c = every().find((q) => k in q.attrs); if (!c) throw new Error('no ' + k); c.value = v; c.dispatchEvent({ type: 'change', target: c }); await look(k + ' ' + v); };
  await pick('data-fa-rs-kind', 'table'); await pick('data-fa-th-motion', 'table'); await press('data-fa-eq-drop'); await look('a floor taken away'); await press('data-fa-eq-find'); await look('floors found');
  put({ ...base, dyn: null });
  m.change('r', (tx) => tx.addMember({ type: 'beam', profile: 'W8x18', material: 'A992', start: [0, 0, 4000], end: [0, 5000, 4000], curve: { rise: 800, axis: 'strong' } })); P.modelChanged(); await P.run(); await press('data-rolled-run'); await look('a rolled member'); m.undo(); P.modelChanged();
  await P.panel().flatMap((q) => [q, ...q.walk()]).find((q) => 'data-fa-case-add' in q.attrs).click(); await look('a new case');
  put({ design: { code: 'en' } }); await look('Eurocode');
  put({ design: { code: 'en', na: { steel: { ltbMethod: 'rolled' } } } }); await look('rolled curves');
  put({ design: { code: 'asce-aisc' }, concrete: { floors: [{ id: 'F1', name: 'F1', z: 4000, w: 100 }], forms: { W12X50: { role: 'column', b: 300, h: 300 } }, slab: {}, prestress: {} } }); await look('concrete');
  // the kinds of the load form
  for (const kind of ['point', 'start', 'end', 'total', 'udl']) { const s = P.panel().flatMap((q) => [q, ...q.walk()]).find((q) => q.attrs['data-fa-load'] === 'kind'); s.value = kind; s.dispatchEvent({ type: 'change', target: s }); await look('load ' + kind); }
  put({ cases: [{ ...base.cases[0], loads: [...D, { type: 'udl', member: 'gone', dir: 'Z', w: -1 }, { type: 'point', member: ids[4], dir: 'Z', P: -1, a: 99000 }] }], combos: base.combos }); await P.run(); await look('a load without a place');
  m.change('g', (tx) => tx.addMember({ type: 'beam', profile: 'W8x18', material: 'A992', start: [9000, 0, 1000], end: [12000, 0, 1000] })); P.modelChanged(); await look('changed'); await P.run(); await look('a loose beam'); m.undo(); P.modelChanged();
  put(base); await look('back');
  const edit = P.panel().flatMap((q) => [q, ...q.walk()]).find((q) => 'data-fa-total-edit' in q.attrs); edit.click(); await look('editing a total');
  return { P, m, app, ids, put, out, choose: (l) => { sel = l; } };
}
const seen = new Map();
const T = await everything((what, nodes) => { const root = new Node('div'); root.append(...nodes); for (const c of root.querySelectorAll(CONTROL)) { const k = called(c); if (!seen.has(k)) seen.set(k, { what, steps: new Set() }); seen.get(k).steps.add(c.closest('[data-fa-step]')?.attrs['data-fa-step'] || ''); } });
if (process.argv.includes('--list')) { console.log(JSON.stringify([...seen.keys()].sort())); process.exit(0); }

// ---- every control the panel had before the five steps (from the same walk over it, --list) ----
const BEFORE = {"button": ["\"B1, W8x18\"", "\"Remove\"", "fa-assume-change=base-fixed", "fa-assume-change=first", "fa-assume-change=floors", "fa-assume-change=k", "fa-assume-change=lb-whole", "fa-assume-change=no-check", "fa-assume-change=pinned", "fa-assume-change=rigid", "fa-assume-change=sway", "fa-assume-show=base-fixed", "fa-assume-show=pinned", "fa-assume-show=rigid", "fa-assume-show=sway", "fa-break-run", "fa-case-add", "fa-case-put", "fa-combo-add", "fa-craft", "fa-csv", "fa-des-make", "fa-des-run", "fa-eq-add", "fa-eq-ask-no", "fa-eq-ask-yes", "fa-eq-drop=F1", "fa-eq-find", "fa-eq-make", "fa-eq-period-take", "fa-eq-weights", "fa-finer", "fa-ld-combos", "fa-load-add", "fa-loose-show", "fa-lost-drop", "fa-modal-run", "fa-nl-run", "fa-pdf", "fa-ps-check", "fa-ps-run", "fa-rc-make", "fa-rc-remove=W12X50", "fa-rc-run", "fa-rc-setup=HSS4x4x1/4", "fa-rc-setup=W12x50", "fa-rc-setup=W16x26", "fa-rc-setup=W8x18", "fa-review-pdf", "fa-rs-run", "fa-rs-use", "fa-run", "fa-site-lookup", "fa-site-use", "fa-th-run", "fa-total-cancel", "fa-total-delete", "fa-total-drop", "fa-total-edit", "fa-total-more", "fa-weld-run", "fa-wind-find", "fa-wind-make", "joint-all-run", "rolled-csv", "rolled-fill=m11", "rolled-pdf", "rolled-run", "rolled-show=m11"], "input": ["\"Case name\"", "\"Combination name\"", "\"Factor on Dead\"", "\"Factor on Live\"", "\"Factor on Other\"", "\"Factor on Seismic X (+ torsion)\"", "\"Factor on Seismic X (− torsion)\"", "\"Factor on Seismic Y (+ torsion)\"", "\"Factor on Seismic Y (− torsion)\"", "\"Factor on Wind +X\"", "\"Factor on Wind +Y\"", "\"Factor on Wind −X\"", "\"Factor on Wind −Y\"", "\"Floor\"", "\"Own weight\"", "\"β\"", "\"γG\"", "\"γG,inf\"", "\"γM0\"", "\"γM1\"", "\"γM2\"", "\"γQ\"", "\"η\"", "\"λ̄LT,0\"", "\"ξ\"", "fa-des=defl", "fa-des=ky", "fa-des=kz", "fa-des=lb", "fa-dyn-mass=D", "fa-dyn-mass=EX1", "fa-dyn-mass=EX2", "fa-dyn-mass=EY1", "fa-dyn-mass=EY2", "fa-dyn-mass=L", "fa-dyn-mass=WX1", "fa-dyn-mass=WX2", "fa-dyn-mass=WY1", "fa-dyn-mass=WY2", "fa-dyn-mass=X", "fa-eq-floor=F1:w", "fa-eq-floor=F1:z", "fa-eq-wcase=D", "fa-eq-wcase=L", "fa-eq-wcase=WX1", "fa-eq-wcase=WX2", "fa-eq-wcase=WY1", "fa-eq-wcase=WY2", "fa-eq-wcase=X", "fa-eq=Cd", "fa-eq=Ie", "fa-eq=R", "fa-eq=S1", "fa-eq=SD1", "fa-eq=SDS", "fa-eq=TL", "fa-eq=useT", "fa-live", "fa-load=a", "fa-load=b", "fa-load=value", "fa-point-at", "fa-ps-fy", "fa-ps-pdelta", "fa-ps-r", "fa-ps-steps", "fa-ps-target", "fa-ps=Aps", "fa-ps=L", "fa-ps=atTransfer", "fa-ps=b", "fa-ps=db", "fa-ps=eEnd", "fa-ps=eMid", "fa-ps=fc", "fa-ps=fci", "fa-ps=fpi", "fa-ps=fpu", "fa-ps=h", "fa-ps=lambda", "fa-ps=selfWeight", "fa-ps=total", "fa-ps=wL", "fa-ps=wSd", "fa-ps=weight", "fa-psi=psi0:live", "fa-psi=psi0:roof", "fa-psi=psi0:snow", "fa-psi=psi0:wind", "fa-psi=psi1:live", "fa-psi=psi1:roof", "fa-psi=psi1:snow", "fa-psi=psi1:wind", "fa-psi=psi2:live", "fa-psi=psi2:roof", "fa-psi=psi2:snow", "fa-psi=psi2:wind", "fa-rc-mat=betaDns", "fa-rc-mat=fc", "fa-rc-mat=fy", "fa-rc-mat=fyt", "fa-rc-mat=k", "fa-rc=W12X50:b", "fa-rc=W12X50:bottom-d", "fa-rc=W12X50:bottom-n", "fa-rc=W12X50:cage", "fa-rc=W12X50:cover", "fa-rc=W12X50:h", "fa-rc=W12X50:legs", "fa-rc=W12X50:side-d", "fa-rc=W12X50:side-n", "fa-rc=W12X50:tie-d", "fa-rc=W12X50:tie-s", "fa-rc=W12X50:top-d", "fa-rc=W12X50:top-n", "fa-rs-dir=X", "fa-rs-dir=Y", "fa-rs-dir=Z", "fa-rs-sd1", "fa-rs-sds", "fa-rs-tl", "fa-rs-xi", "fa-second", "fa-site=S1", "fa-site=Ss", "fa-site=TL", "fa-site=d1exception", "fa-site=lat", "fa-site=lon", "fa-site=rho", "fa-spring=X", "fa-spring=Y", "fa-spring=Z", "fa-th-amp", "fa-th-cycles", "fa-th-dt", "fa-th-f", "fa-th-file", "fa-th-scale", "fa-th-step", "fa-th-tail", "fa-th-xi", "fa-weld=fexx", "fa-weld=size", "fa-wind=G", "fa-wind=Kd", "fa-wind=Kzt", "fa-wind=V", "fa-wind=cpLee", "fa-wind=ecc", "fa-wind=ze", "rolled=at", "rolled=end", "rolled=full", "rolled=start"], "select": ["\"Kind\"", "fa-base", "fa-case-kind", "fa-combo-use=unsaid", "fa-des=braced", "fa-des=code", "fa-des=eq", "fa-des=grade", "fa-des=ltb", "fa-dyn-modes", "fa-end=end", "fa-end=start", "fa-eq=dir", "fa-eq=risk", "fa-eq=system", "fa-ld-method", "fa-load=case", "fa-load=dir", "fa-load=kind", "fa-load=share", "fa-modal-show", "fa-mode", "fa-modes", "fa-pieces", "fa-ps-dir", "fa-ps-gravity", "fa-ps-pattern", "fa-ps=kind", "fa-ps=type", "fa-rc-mat=stiff", "fa-rc-mat=sway", "fa-rc=W12X50:role", "fa-review-kind", "fa-review-paper", "fa-rs-directional", "fa-rs-kind", "fa-rs-method", "fa-rs-scale", "fa-rs-unit", "fa-scale", "fa-set", "fa-setting=bases", "fa-setting=beamEnds", "fa-setting=braces", "fa-site=edition", "fa-site=risk", "fa-site=siteClass", "fa-site=system", "fa-slab", "fa-th-damp", "fa-th-dir", "fa-th-method", "fa-th-motion", "fa-th-unit", "fa-wind=dir", "fa-wind=edition", "fa-wind=enclosure", "fa-wind=exposure", "fa-wind=vUnit", "rolled=feet", "rolled=ground-end", "rolled=ground-start", "rolled=method"], "summary": ["of data-fa-held", "of data-fa-ld-sources", "of data-fa-na", "of data-fa-rc-form", "of data-rolled-member", "of dc-aisc-assume"], "textarea": ["fa-rs-rows", "fa-th-paste"]};
{
  const before = Object.entries(BEFORE).flatMap(([tag, l]) => l.map((q) => tag + ' ' + q)), lost = before.filter((k) => !seen.has(k));
  ok(before.length > 200, 'the list of before is whole: ' + before.length); eq(lost, [], 'no control was lost');
  eq([...seen].filter(([, q]) => q.steps.has('')).map(([k]) => k), [], 'none is outside of the steps');
  eq([...seen].filter(([k, q]) => q.steps.size > 1 && !k.includes('"') && !k.startsWith('summary')).map(([k, q]) => k + ' in ' + [...q.steps]), [], 'one that has a mark of its own is in one step only');
  const named = (k) => [...(seen.get(k)?.steps || [])].join();
  eq(['select fa-setting=bases', 'button fa-case-add', 'button fa-wind-make', 'button fa-combo-add', 'button fa-des-make', 'button fa-run', 'button fa-des-run', 'button joint-all-run', 'button fa-modal-run', 'button fa-review-pdf', 'button fa-craft'].map(named), ['frame', 'loads', 'loads', 'combos', 'combos', 'results', 'results', 'results', 'results', 'report', 'report'], 'where some of them are');
}

// ---- what each step says, and what stays when it is drawn again ----
{
  const { P, m, ids, put, choose } = T, root = document.body; let nodes; const draw = async () => { nodes = P.panel(); root.replaceChildren(...nodes); await tick(); }, at = (s) => root.querySelector(s), says = (k) => at(`[data-fa-step-state="${k}"]`).textContent;
  document.activeElement = root; choose([]); P.clear(); put({ cases: [{ id: 'D', name: 'Dead', kind: 'dead', selfWeight: 1, loads: [] }, { id: 'L', name: 'Live', kind: 'live', selfWeight: 0, loads: [] }], combos: [], design: { code: 'none' }, concrete: null, loads: null }); await draw();
  eq(root.querySelectorAll('[data-fa-step]').map((d) => d.querySelector('h3').textContent), ['Frame', 'Loads', 'Combinations', 'Results', 'Report'], 'the five of them');
  ok(/^10 members · 4 supports · \d+ loose ends?$/.test(says('frame')), 'the frame before it ran: ' + says('frame')); eq(says('loads'), '2 cases · one empty', 'the loads'); eq(says('combos'), 'none yet', 'the combinations'); eq(says('results'), 'not run yet', 'the results'); eq(says('report'), 'run the analysis first', 'the report');
  P.makeCombos(); put({ design: { code: 'asce-aisc' } }); P.makeCombos(); await P.run(); await draw(); eq(says('results'), 'forces found, members not checked', 'forces only'); P.runDesign(); await draw(); ok(/^\d+ of 10 members checked/.test(says('results')), 'after the check: ' + says('results'));
  m.change('w', (tx) => { tx.s.members[4].profile = 'W16x31'; }); P.modelChanged(); await draw(); ok(/model changed/.test(says('results')) && !/checked/.test(says('results')), 'a changed model takes the word back: ' + says('results'));
  // open, typed, held by the keyboard
  const step = (k) => at(`[data-fa-step="${k}"]`);
  ok(step('frame').open === true || step('loads').open === false, 'a step opens and closes'); step('loads').open = true; step('frame').open = false; at('[data-fa-na]') && (at('[data-fa-na]').open = true);
  choose([ids[4]]); await draw(); ok(step('loads').open && !step('frame').open, 'they stay as they were when something else is selected');
  let f = at('[data-fa-load="value"]'); f.focus(); f.value = '-12'; f.dispatchEvent({ type: 'input', bubbles: true });
  const name = () => root.querySelectorAll('input').find((q) => q.attrs['aria-label'] === 'Case name'), nm = name(); nm.value = 'Dead lo'; nm.dispatchEvent({ type: 'input', bubbles: true }); nm.focus();
  await draw(); ok(at('[data-fa-load="value"]').value === '-12' && at('[data-fa-load="value"]') !== f, 'a load half typed is still there: ' + at('[data-fa-load="value"]').value);
  ok(name() !== nm && name().value === 'Dead lo' && document.activeElement === name(), 'and a name, with the keyboard in it: ' + name().value + ' ' + document.activeElement?.tagName);
  ok(m.state.analysis.cases[0].name === 'Dead', 'not taken yet'); name().dispatchEvent({ type: 'blur' }); ok(m.state.analysis.cases[0].name === 'Dead lo', 'taken when the field is left: ' + m.state.analysis.cases[0].name);
  await draw(); await draw(); eq(name().value, 'Dead lo', 'and once');
  m.undo(); P.modelChanged(); await draw(); eq(name().value, 'Dead', 'undone: what was typed before does not come back');
}
// ---- a colleague takes away the row before, or the row itself: what is half typed is never put in another one ----
{
  const { P, m, ids, put, choose } = T, root = document.body, draw = async () => { P.modelChanged(); root.replaceChildren(...P.panel()); await tick(); }, all = (s) => root.querySelectorAll(s), type = (e, v) => { e.focus(); e.value = v; e.dispatchEvent({ type: 'input', bubbles: true }); }, leave = () => { const e = document.activeElement; e?.dispatchEvent?.({ type: 'blur' }); }, A = () => m.state.analysis;
  const change = (fn) => m.change('colleague', (tx) => { const a = structuredClone(tx.s.analysis); fn(a); tx.s.analysis = a; }), named = (k) => all('input').filter((q) => q.attrs['aria-label'] === k), blurAll = () => { for (const e of all('input')) e.dispatchEvent({ type: 'blur' }); };
  const sup = (i, a) => ({ at: [0, 0, 0], fix: [false, false, true, false, false, false], on: { member: ids[i], a } }), pt = (i, P_, a) => ({ type: 'point', member: ids[i], dir: 'Z', P: P_, a });
  const start = async () => { put({ supports: [sup(4, 2000), sup(5, 3000)], cases: [{ id: 'D', name: 'Dead', kind: 'dead', selfWeight: 1, loads: [pt(4, -1000, 1000), pt(4, -2000, 2000)] }, { id: 'L', name: 'Live', kind: 'live', selfWeight: 0, loads: [] }], combos: [{ id: 'C1', name: 'one', factors: [{ case: 'D', f: 1 }, { case: 'L', f: 1 }] }, { id: 'C2', name: 'two', factors: [{ case: 'D', f: 1.4 }] }], design: { code: 'none' } }); choose([ids[4]]); root.replaceChildren(); await draw(); };
  const rows = [
    ['the place of a support', () => all('[data-fa-sup-a]'), '2500', (a) => a.supports.splice(0, 1), () => A().supports.map((s) => s.on.a), [3000], [2500]],
    ['a factor', () => named('Factor on Dead'), '5', (a) => a.combos.splice(0, 1), () => A().combos.map((c) => c.factors[0].f), [1.4], [5]],
    ['the name of a combination', () => named('Combination name'), 'mine', (a) => a.combos.splice(0, 1), () => A().combos.map((c) => c.name), ['two'], ['mine']],
    ['the name of a case', () => named('Case name'), 'mine', (a) => { a.cases.splice(0, 1); }, () => A().cases.map((c) => c.name), ['Live'], ['mine']],
    ['the place of a load', () => all('[data-fa-point-at]'), '1500', (a) => a.cases[0].loads.splice(0, 1), () => A().cases[0].loads.map((l) => l.a), [2000], [1500]],
  ];
  for (const [what, fields, v, drop, now, kept, taken] of rows) {
    await start(); eq(fields().length, 2, what + ': two rows'); type(fields()[0], v); change(drop); await draw(); ok(document.activeElement !== fields()[0], what + ': the keyboard is not put in the other one'); blurAll(); eq(now(), kept, what + ': its row is gone, the other one keeps its own');
    await start(); type(fields()[1], v); change(drop); await draw(); eq(fields()[0].value, v, what + ': the row before is gone, what is typed is still there'); ok(document.activeElement === fields()[0], what + ': with the keyboard'); blurAll(); eq(now(), taken, what + ': and is taken for it');
  }
  // the factor of a case that is taken away, beside that of another one with the same name
  await start(); change((a) => { a.cases[1].name = 'Dead'; }); await draw(); type(named('Factor on Dead')[0], '7'); change((a) => { a.cases.splice(0, 1); for (const c of a.combos) c.factors = c.factors.filter((f) => f.case !== 'D'); }); await draw(); blurAll(); eq(A().combos[0].factors, [{ case: 'L', f: 1 }], 'nor in the column of another case');
  // the springs of the column that is selected
  await start(); choose([ids[0]]); await draw(); type(all('[data-fa-spring]')[0], '9'); choose([ids[1]]); await draw(); blurAll(); ok(!A().supports.some((s) => s.k), 'a spring half typed for one column is not given to the next one selected');
  // an edit of one's own keeps the keyboard in its row, though the row now says something else
  await start(); { const f = all('[data-fa-sup-a]')[1]; type(f, '3500'); f.dispatchEvent({ type: 'change', bubbles: true }); await draw(); eq(A().supports[1].on.a, 3500, 'moved'); ok(document.activeElement === all('[data-fa-sup-a]')[1], 'the keyboard is still there'); }
  // what is open in a row stays with it
  await start(); all('[data-fa-sup-holds]')[1].open = true; change((a) => a.supports.splice(0, 1)); await draw(); ok(all('[data-fa-sup-holds]')[0].open, 'what a support holds is still open'); await start(); all('[data-fa-sup-holds]')[1].open = false; all('[data-fa-sup-holds]')[0].open = true; change((a) => a.supports.splice(0, 1)); await draw(); ok(!all('[data-fa-sup-holds]')[0].open, 'and that of another one is not opened');
}
// the words are in the three languages
for (const l of ['es-MX', 'es-ES']) eq(Object.keys(words.en).filter((k) => k.startsWith('frame.step.') && !words[l][k]), [], 'words in ' + l);

console.log(bad ? `test-detailcraft-analysis-steps: ${bad} of ${n} failed` : `test-detailcraft-analysis-steps: ${n} ok`); process.exit(bad ? 1 : 0);
