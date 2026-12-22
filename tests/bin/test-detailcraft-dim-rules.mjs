#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-dim-rules.mjs — dimension rules by kind of part and of sheet, where positions count from, the drawing setup kept in the project, what a
 * change does to issued sheets and to moved dimensions, and the bolts of a new stair's treads. DOM-free.
 *
 *   node bin/test-detailcraft-dim-rules.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts, markFootings } = await load('marks.js'), Dw = await load('drawings.js'), Sh = await load('shop.js'), { sampleModel } = await load('sample.js');
const Ru = await load('dim-rules.js'), Ro = await load('dimrows.js'), Ds = await load('dim-style.js'), Su = await load('draw-setup.js'), St = await load('sheet-state.js'), Cx = await load('sheet-context.js'), Pt = await load('project-template.js'), Is = await load('issues.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, (JSON.stringify(a) + ' for ' + JSON.stringify(b)).slice(0, 500));

const sample = () => { const m = sampleModel(); m.state.uid = '0123456789abcdef'; return m; };
const showcase = (name) => { const m = new Md.Model(); m.load(fs.readFileSync([path.join(ROOT, 'fixtures/showcase'), path.join(ROOT, '../fixtures/showcase')].map((d) => path.join(d, 'detailcraft-' + name + '.detailcraft.json')).find((f) => fs.existsSync(f)), 'utf8')); return m; };
const made = (state) => { const b = build(state), k = markParts(b, { kept: state.keptMarks }); k.footingMark = markFootings(state.footings, {}); return { built: b, marks: k }; };
const SET = { paper: 'A3', block: 'corner', asmDims: 'all', layout: 'standard', sections: false, below: false, approval: false, places: false, nest: { ...Su.NEST_DEFAULTS }, dims: { ...Ds.DIM_DEFAULTS } };
/** The sheets as the windows make them (drawings-ui.js): the browser's settings under the project's. */
const drawWith = (built) => (kind, state, marks, set = SET) => {
  const o = St.drawOptions(state, set);
  return kind === 'shop' ? Sh.shopSet(built, marks, { state, model: state.name, date: '2026-01-01', paper: o.paper, block: o.block, dims: o.dims, issues: state.issues, weld: () => 'w' }).sheets
    : Dw.drawingSet(state, built, marks, { ...o, date: '2026-01-01' }).sheets;
};
const sheetsOf = (m, set = SET, q = made(m.state)) => { const d = drawWith(q.built); return new Map([...d('dwg', m.state, q.marks, set), ...d('shop', m.state, q.marks, set)].map((s) => [s.id, s])); };
const hashes = (map) => new Map([...map].map(([k, s]) => [k, s.hash]));
const changed = (a, b) => [...a.keys()].filter((k) => a.get(k) !== b.get(k));

// ---- 1. a row: where its positions count from, and the space between figures ----
const row = (vals, dims, { fn = 'rowH', ord = 'always', k = 0.1, lo, hi } = {}) => Ds.withDims({ ...Ds.DIM_DEFAULTS, ...dims }, () => {
  const texts = [], lines = [], recs = [];
  Ro[fn]({ P: (pts, s) => lines.push({ pts, ...s }), T: (s, x, y, h, o) => texts.push({ s, x, y, ...o }), rec: (v, e) => recs.push([v, e]) }, { vals, at: (v) => v * k, line: 0, from: 20, ord, lo, hi });
  const pos = texts.filter((t) => (fn === 'rowH' ? t.rot : !t.rot)), chain = texts.filter((t) => !pos.includes(t));
  return { pos: pos.map((t) => t.s), at: pos.map((t) => (fn === 'rowH' ? t.x : t.y)), chain: chain.map((t) => t.s), lines, recs };
});
{
  const v = [0, 100, 350, 1000];
  same(row(v, {}).pos, ['0', '100', '350', '1000'], 'from the start, as always');
  same(row(v, { ord: 'end' }).pos, ['1000', '900', '650', '0'], 'from the far end');
  same(row(v, { ord: 'center' }).pos, ['500', '400', '150', '0', '500'], 'from the middle, both ways, with a 0 where it is');
  ok(row(v, { ord: 'center' }).lines.some((l) => l.dash && l.pts[0][0] === 50) && !row(v, {}).lines.some((l) => l.dash), 'the middle has a line of its own');
  same(row([0, 500, 1000], { ord: 'center' }).pos, ['500', '0', '500'], 'no second 0 on a station that is the middle');
  same(row([0, 100, 205], { ord: 'center' }).pos, ['102.5', '2.5', '0', '102.5'], 'an odd length leaves the same half at both sides');
  same([row([0, 52.5, 152.5, 205], { ord: 'center' }).pos, row([0, 52.5, 152.5, 205], { ord: 'center', units: 'ftin' }).pos], [['102.5', '50', '0', '50', '102.5'], ['4 1/16"', '1 15/16"', '0"', '1 15/16"', '4 1/16"']], 'two holes at the same distance from the middle say the same');
  same([row([0, 100.4, 200], { ord: 'center' }).pos, row([0, 101, 200], { ord: 'center' }).pos], [['100', '0', '100'], ['100', '0', '1', '100']], 'half a millimeter from the middle is on it, more is not');
  same([row([0, 75, 205.6], { ord: 'center' }).pos.at(-1), row([0, 75, 205.6], { group: false }).pos.at(-1)], ['103', '206'], 'twice the half is the whole');
  same([row(v, {}).chain, row(v, { ord: 'end' }).chain, row(v, { ord: 'center' }).chain], [row(v, {}).chain, row(v, {}).chain, row(v, {}).chain], 'the chain says the same whichever it is');
  same(row(v, { ord: 'end', style: 'running' }).recs, [[1000, { from: 1000 }], [900, { from: 1000 }], [650, { from: 1000 }]], 'what is dimensioned is told from where');
  // rounded with the chain: 0 | 101 | 201
  same([row([0, 100.5, 201], { ord: 'end' }).pos, row([0, 100.5, 201], { group: false }).chain], [['201', '100', '0'], ['101', '100']], 'the positions and the chain agree to the millimeter');
  same(row([0, 304.8, 914.4], { ord: 'end', units: 'ftin' }).pos, ['3\'-0"', '2\'-0"', '0"'], 'in feet and inches');
  same(row([0, 304.8, 914.4], { ord: 'center', units: 'ftin' }).pos, ['1\'-6"', '6"', '0"', '1\'-6"'], 'from the middle too');
  same(row([0, 80, 400], { ord: 'end', style: 'both' }, { fn: 'rowV', ord: 'need' }).pos, ['0', '80', '400'], 'a row across the member has no far end');
  same(row([0, 80, 400], { ord: 'center', style: 'both' }, { fn: 'rowV', ord: 'need' }).pos, ['200', '120', '0', '200'], 'but it has a middle');
  const close = [0, 10, 20, 30, 1000], gap = (d) => { const a = row(close, d).at; return Math.min(...a.slice(1).map((x, i) => x - a[i])); };
  ok(Math.abs(gap({}) - 2.7) < 1e-6 && Math.abs(gap({ minGap: 0.2 }) - 2.7) < 1e-6 && Math.abs(gap({ minGap: 4 }) - 6.2) < 1e-6, 'the figures stand as far apart as asked', [gap({}), gap({ minGap: 4 })].join());
  same([row([0, 90, 1000], { group: false }).chain.length, row([0, 90, 1000], { group: false, minGap: 6 }).chain.length], [2, 2], 'a figure of the chain without that much room stands outside');
  ok(row(close, { minGap: 20 }, { lo: 0, hi: 60 }).at.every((x) => x > -1 && x < 62), 'never past the ends of the row');
  same(Ds.cleanDims({ ord: 'middle', minGap: 80 }), { ...Ds.DIM_DEFAULTS }, 'anything else is left out');
}

// ---- 2. precedence ----
{
  const part = (type, kind) => ({ type, profile: { kind } });
  same([['beam', 'I'], ['column', 'RHS'], ['brace', 'L'], ['plate', 'PL'], ['angle', 'L'], ['stringer', 'C'], ['hr', 'CHS'], ['brace', 'PL']].map(([t, k]) => Ru.typesOf({ kind: 'shop', part: part(t, k) }).join('+')), ['beam', 'tube+column', 'angle+brace', 'plate', 'angle', 'stair', 'tube', 'brace'], 'the kinds of a part, the weakest first');
  same(['plan', 'elevation', 'anchor', 'field', 'stair', 'detail'].map((kind) => Ru.typesOf({ kind }).join()), ['plan', 'elevation', 'anchor', 'field', 'stair', ''], 'and of a sheet without one');
  const ctx = (rules, dims) => ({ state: { sheetSetup: { v: 1, dimRules: rules } }, recs: { sheetOpts: new Map(dims ? [['shop:a', { dims }]] : []) } }), what = { kind: 'shop', part: part('brace', 'RHS') };
  const at = (rules, dims, base = {}) => Ds.withDims(base, () => Ru.dimsFor(what, 'shop:a', ctx(rules, dims)));
  same(at({ beam: { h: 3 } }), null, 'a rule for another kind changes nothing');
  const q = at({ tube: { h: 3, style: 'chain', ord: 'end' }, brace: { h: 3.5, ord: 'center' } }, { ord: 'start' }, { h: 2.5, group: false });
  same([q.group, q.style, q.h, q.ord, q.minGap], [false, 'chain', 3.5, 'start', 0], 'the set, then what it is made of, then what it does, then the sheet');
}

// ---- 3. on the sheets ----
{
  const m = sample(), q = made(m.state), base = sheetsOf(m, SET, q), h0 = hashes(base), rule = (dimRules, extra = {}) => { const s = { ...m.state, sheetSetup: St.cleanSetup({ dimRules, ...extra }) }, d = drawWith(q.built); return new Map([...d('dwg', s, q.marks), ...d('shop', s, q.marks)].map((x) => [x.id, x])); };
  const partOf = (id) => Ru.whatOf(id, q)?.part?.type;
  const types = (list) => [...new Set(list.map((id) => partOf(id) || id.split(':')[0]))].sort();
  same(changed(h0, hashes(rule({ beam: { h: 2.2, style: 'auto' } }))), [], 'a rule that says what is so already changes no sheet');
  same(types(changed(h0, hashes(rule({ beam: { h: 3.5 } })))), ['beam'], 'a rule for beams changes the beams\' sheets only');
  same(types(changed(h0, hashes(rule({ plan: { h: 3.5 } })))), ['plan'], 'and one for plans the plans');
  same(types(changed(h0, hashes(rule({ elevation: { h: 3.5 } })))), ['elevation'], 'elevations');
  same(types(changed(h0, hashes(rule({ field: { h: 3.5 } })))), ['field'], 'the field connections');
  same(types(changed(h0, hashes(rule({ column: { asmDims: 'plates' } })))), ['column'], 'what assemblies dimension, by kind');
  // each figure is the difference of the same two places in any style: only which are shown changes
  const nums = (s) => s.items.filter((it) => it.k === 'text' && it.dim).map((it) => it.s).sort().join();
  for (const id of ['assembly:B1', 'assembly:C1'].filter((x) => base.has(x))) ok(nums(rule({ beam: { ord: 'center' }, column: { ord: 'center' } }).get(id)) === nums(base.get(id)), 'the chains of ' + id + ' do not change with where the positions count from');
  const words = (ord) => rule({ beam: { ord } }).get('assembly:B1').items.filter((it) => it.k === 'text').map((it) => it.s).join(' ');
  ok(/from the start of the assembly/.test(words('start')) && !/from the start/.test(words('end')) && /from its far end/.test(words('end')) && /from the middle/.test(words('center')), 'the note on the sheet says where they count from');
  // the set's own settings stand under a rule on part drawings too: units and height from the set, the rest from the rule
  const d = drawWith(q.built), set = { ...SET, dims: { ...SET.dims, units: 'ftin', h: 3 } }, st = { ...m.state, sheetSetup: St.cleanSetup({ dimRules: { beam: { ord: 'end' } } }) }, id = [...base.keys()].find((x) => x.startsWith('shop:') && partOf(x) === 'beam');
  const s = d('shop', st, q.marks, set).find((x) => x.id === id); ok(s.items.some((it) => it.dim && /["']/.test(it.s || '') && it.h === 3), 'a rule on a part drawing keeps the units and the height of the set', id);
  // what a kind's list of settings leaves out shows on none of its sheets
  const other = { style: 'both', ord: 'center', minGap: 6, group: false, h: 3.5, holes: false, edges: false, heights: false, overall: false, units: 'ftin', weights: 'both', asmDims: 'plates' };
  for (const type of Ru.SHEET_TYPES) for (const k of Ru.RULE_KEYS.filter((x) => !Ru.RULE_KEYS_OF[type].includes(x))) for (const [name, M] of [['sample', m], ['tower', showcase('erection-tower')]]) {
    if (name === 'tower' && type !== 'anchor' && type !== 'field') continue;
    const Q = name === 'sample' ? q : made(M.state), D = drawWith(Q.built), a = hashes(new Map(D('dwg', M.state, Q.marks).map((x) => [x.id, x]))), b = hashes(new Map(D('dwg', { ...M.state, sheetSetup: St.cleanSetup({ dimRules: { [type]: { [k]: other[k] } } }) }, Q.marks).map((x) => [x.id, x])));
    same(changed(a, b), [], `${k} shows on no ${type} sheet (${name})`);
  }
  same(types(changed(h0, hashes(rule({ plan: { units: 'ftin' }, elevation: { units: 'ftin' }, anchor: { units: 'ftin' } })))).filter((x) => x !== 'anchor'), ['elevation', 'plan'], 'units by kind of sheet');
  // every sheet with rules and a project setup goes to every kind of file
  const { toPdf } = await load('pdf.js'), Dx = await load('dwgout.js'), { writeDwg } = await load('dwg/write.js'), all = [...rule({ beam: { ord: 'center', style: 'running' }, column: { ord: 'end', style: 'both', minGap: 3 }, plate: { style: 'both', ord: 'center' } }).values()].filter((x) => /^(assembly|shop):/.test(x.id));
  ok((await toPdf(all, { title: 't' })).bytes.length > 1000 && all.every((x) => { const t = Dx.sheetDxf(x, {}).text, w = writeDwg(Dx.sheetModel(x, {}), { version: 'AC1015' }).bytes; return !/NaN|undefined/.test(t) && w.length > 1000; }), 'PDF, DXF and DWG');
  // where it comes from
  const S = { ...m.state, sheetSetup: St.cleanSetup({ dims: { h: 3 }, dimRules: { beam: { style: 'chain', h: 2.5 } } }), sheetOpts: [St.SHEET_LISTS.sheetOpts.clean({ sheet: id, own: base.get(id).own, dims: { group: false }, asmDims: 'plates' })] };
  const L = Ru.inForce(Ru.layersOf(Ru.whatOf(id, q), id, { state: S, settings: SET, recs: Cx.recordsOf(S, q.marks) }));
  same(['units', 'h', 'style', 'group', 'asmDims'].map((k) => [L[k].from, L[k].value]), [['browser', 'mm'], ['type', 2.5], ['type', 'chain'], ['sheet', false], ['sheet', 'plates']], 'each setting says where it comes from');
}

// ---- 4. what a change does: issued sheets, moved dimensions ----
{
  const m = sample(), q = made(m.state), draw = drawWith(q.built), all = sheetsOf(m, SET, q), of = (type, kind) => [...all.values()].filter((s) => s.id.startsWith(kind) && Ru.whatOf(s.id, q)?.part?.type === type);
  const beams = of('beam', 'assembly:'), shops = of('beam', 'shop:'), issue = [beams[0], shops[0], of('column', 'assembly:')[0], all.get([...all.keys()].find((k) => k.startsWith('plan:')))];
  m.change('issue', (tx) => { tx.addIssues(Is.planIssue([...all.values()], [], issue.map((s) => s.id), { date: '2026-01-01' })); });
  const rowKey = beams[0].adjust.groups.find((x) => /\|h\|r/.test(x.key)).key;
  m.change('move', (tx) => { tx.setDimEdit({ sheet: beams[0].id, own: beams[0].own, key: rowKey, shift: 4 }); });
  // the moved dimension makes that sheet changed already: it is not counted, but it is kept as it is
  const at = (change, o = {}) => Ru.effectsOf({ state: m.state, settings: SET, change, built: q.built, marks: q.marks, draw, ...o });
  same(at({ setup: { dimRules: { plate: { h: 3 } } } }), { issued: [], lost: [], pins: [], stay: 0 }, 'a rule for a kind with nothing issued or moved asks nothing');
  const e = at({ setup: { dimRules: { beam: { holes: false, edges: false, h: 3 } } } });
  same(e.issued.map((x) => x.id), [shops[0].id], 'the issued sheet that would show as changed'); same(e.issued[0].rev, 'A', 'with its revision');
  same(e.lost.map((x) => [x.id, x.key]), [[beams[0].id, rowKey]], 'and the moved dimension the rule leaves out'); ok(e.lost[0].label && e.lost[0].number === beams[0].number && !e.lost[0].hide, 'by its figures and sheet', JSON.stringify(e.lost));
  same(e.pins.map((x) => x.sheet).sort(), [beams[0].id, shops[0].id].sort(), 'both issued sheets can keep what they have');
  // the same as drawing everything
  const before = hashes(sheetsOf(m, SET, q)), change = { setup: { dimRules: { beam: { holes: false, edges: false, h: 3 } } } }, next = (c) => ({ state: Ru.nextState(m.state, c) }), after = hashes(sheetsOf(next(change), SET, q)), moved = changed(before, after);
  ok(moved.includes(shops[0].id) && moved.includes(beams[0].id) && !moved.some((id) => id.startsWith('plan:')), 'drawn in full, the same sheets change');
  const only = { ...change, sheets: e.pins }, kept = hashes(sheetsOf(next(only), SET, q));
  ok(issue.every((s) => kept.get(s.id) === before.get(s.id)), 'only the sheets not issued: the issued ones stay as they are');
  const cols = { setup: { dimRules: { column: { h: 3 } } } }, ec = at(cols), kc = changed(before, hashes(sheetsOf(next({ ...cols, sheets: ec.pins }), SET, q)));
  ok(ec.issued.length === 1 && kc.length > 0 && kc.every((id) => id !== 'assembly:C1' && /:c\d/i.test(id)), 'and the others of the kind follow the rule', String(kc));
  // made as one step, saved, and undone
  const s0 = JSON.stringify(m.state); m.change('rule', (tx) => Ru.makeChange(tx, only));
  same([m.state.sheetSetup, m.state.sheetOpts], [next(only).state.sheetSetup, next(only).state.sheetOpts], 'the state worked out before is the one made');
  const back = Md.readModel(m.toJSON()); same([back.state.sheetSetup, back.state.sheetOpts, back.warnings], [m.state.sheetSetup, m.state.sheetOpts, []], 'it comes back from the file');
  m.undo(); same(JSON.parse(JSON.stringify(m.state)).sheetSetup, JSON.parse(s0).sheetSetup, 'undone in one step'); ok(!m.state.sheetOpts, 'with the sheets\' own settings');
  same(changed(before, hashes(sheetsOf(m, SET, q))), [], 'and every sheet is as it was');
  // the project's paper and assembly settings: pinned as well; the title block and the table of places are the whole set's
  const p = at({ setup: { paper: 'A2', asmDims: 'plates', below: true } }), pinned = hashes(sheetsOf(next({ setup: { paper: 'A2', asmDims: 'plates', below: true }, sheets: p.pins }), SET, q));
  ok(p.issued.length === 3 && p.stay === 0 && issue.every((s) => pinned.get(s.id) === before.get(s.id)), 'a new sheet size leaves the issued ones on theirs', JSON.stringify(p.issued));
  { const c = { setup: { paper: 'A2' }, sheets: p.pins }, s = next(c).state, rec = s.sheetOpts.find((x) => x.sheet === beams[0].id), free = { sheets: [{ ...rec, paper: undefined, asmDims: undefined, below: undefined }] };
    ok(rec.paper === 'A3' && !Ru.nextState(s, free).sheetOpts.some((x) => x.sheet === beams[0].id && x.paper), 'a sheet that kept its size can let go of it'); }
  const col = issue[2], z = at({ setup: { places: true } }); same([z.issued.map((x) => x.id), z.stay], [[col.id], 1], 'a table of places cannot be left out of some sheets, and that is said');
  same(at(null, { nextSettings: { ...SET, dims: { ...SET.dims, h: 3 } } }).issued.length, 3, 'a change of the browser\'s settings (a template) is looked at the same way');
  // a sheet's own settings, moved to all its kind
  const own = { sheets: [{ sheet: shops[0].id, own: shops[0].own, dims: { h: 3 } }] }; m.change('own', (tx) => Ru.makeChange(tx, own));
  same(at({ setup: { dimRules: { beam: { h: 3 } } }, sheets: [{ ...m.state.sheetOpts[0], dims: {}, asmDims: undefined }] }).issued.map((x) => x.id), [], 'used for all beams, this sheet itself does not change again');
  m.change('own', (tx) => Ru.makeChange(tx, { setup: { dimRules: { beam: { h: 3 } } }, sheets: [{ ...m.state.sheetOpts[0], dims: {} }] })); ok(!m.state.sheetOpts, 'and has nothing of its own any more');
  // a locked member's sheets take a rule
  m.change('lock', (tx) => { for (const x of tx.s.members) x.locked = true; }); ok(m.change('rule', (tx) => { Ru.makeChange(tx, own); return true; }) === true && m.state.sheetOpts.length === 1, 'locked members do not stand in the way');
  same(['shop:p1:t2', 'field:3', 'plan:Level:t1'].map(Ru.baseId), ['shop:p1', 'field:1', 'plan:Level:t1'], 'a template has its part\'s settings, the pages of field connections those of the first');
  ok(Ru.whatOf('assembly:none', q) === null && Ru.whatOf('parts:y1', q) === null && Ru.whatOf('approval:plan:Level 1', q).kind === 'plan', 'a sheet that is not there, a packed one and an approval sheet');
}

// ---- 5. the setup kept in the project ----
{
  const m = sample(), mine = { ...SET, paper: 'A2', layout: 'standard', sections: true, below: true, places: true, approval: true, asmDims: 'locate', nest: { ...SET.nest, stock: [6000], splice: true, spliceGap: 6 }, dims: { ...SET.dims, style: 'both', h: 2.5, ord: 'center' } }, theirs = { ...SET, dims: { ...SET.dims, units: 'ftin', ord: 'end', minGap: 5 } };
  same(Su.hasSetup(m.state), 'none', 'a project starts without');
  const was = hashes(sheetsOf(m, mine)); ok(changed(was, hashes(sheetsOf(m, theirs))).length > 5, 'two people get different sheets');
  m.change('keep', (tx) => Ru.makeChange(tx, { setup: Su.setupOf(mine) })); same(Su.hasSetup(m.state), 'all', 'kept');
  same(changed(was, hashes(sheetsOf(m, mine))), [], 'keeping it changes no sheet');
  const other = new Md.Model(); other.load(m.toJSON()); const h = hashes(sheetsOf(other, theirs)); same([h.size, changed(was, h)], [was.size, []], 'and the other one gets the same sheets from the file');
  same(St.drawOptions(other.state, theirs).nest, Su.cleanNest(mine.nest), 'the shop splices with them');
  same(Su.setupOf(St.drawOptions(m.state, theirs)), Su.setupOf(mine), 'nothing of the browser is left in it');
  // Settings then changes the project's
  same(Su.patchFor(m.state, 'paper', 'A1', null), { paper: 'A1' }, 'a setting the project keeps is changed in it'); same(Su.patchFor(m.state, 'steel', 'eu', null), null, 'any other stays the browser\'s');
  same(Su.patchFor({ sheetSetup: { dims: { h: 3 } } }, 'dims', { ...SET.dims, h: 2.5 }, { ...SET.dims, h: 3 }), { dims: { h: 2.5 } }, 'one key of the dimensions'); same(Su.patchFor({ sheetSetup: { dims: { h: 3 } } }, 'dims', { ...SET.dims, h: 3, group: false }, { ...SET.dims, h: 3 }), null, 'one the project does not say');
  const b = Su.browserDims({ sheetSetup: { dims: { h: 3 } } }, SET.dims, { ...SET.dims, h: 3, group: false }, { ...SET.dims, h: 3 }); same([b.group, b.h], [false, 2.2], 'which the browser then keeps, without the project\'s height');
  { const part = St.cleanSetup({ ...m.state.sheetSetup, dims: { ...m.state.sheetSetup.dims, h: undefined } }); same(Su.hasSetup({ sheetSetup: part }), 'some', 'a setup with one dimension setting left to the browser is not a whole one'); same(St.drawOptions({ sheetSetup: part }, { ...theirs, dims: { ...theirs.dims, h: 3.5 } }).dims.h, 3.5, 'the browser says that one'); }
  m.change('free', (tx) => Ru.makeChange(tx, { setup: Su.NO_SETUP })); ok(!m.state.sheetSetup, 'let go'); m.undo(); same(Su.hasSetup(m.state), 'all', 'and back');
  m.change('rule', (tx) => Ru.makeChange(tx, { setup: { dimRules: { beam: { h: 3 } } } })); m.change('free', (tx) => Ru.makeChange(tx, { setup: Su.NO_SETUP })); same(m.state.sheetSetup, { v: 1, dimRules: { beam: { h: 3 } } }, 'the rules stay when the setup goes');
  same(St.cleanSetup({ nest: { stock: ['x', 5], kerf: 900, splice: 'yes', evil: 1 }, places: 'yes', dims: { ord: 'x', minGap: -1 }, dimRules: { beam: { ord: 'x', evil: 1 }, '__proto__': { h: 3 } } }), { v: 1, nest: Su.cleanNest({}) }, 'what cannot be used is left out');
  // a live session: the rules go to the colleague, and the next one's on top
  const { createLive } = await load('live.js'), A = new Md.Model(), B = new Md.Model(); A.load(m.toJSON()); B.load(m.toJSON());
  const { stateCore } = await load('live-state.js'), core = stateCore({ lists: { sheetOpts: 'id' }, depth: 2 }), send = (from, to, fn) => { const x = JSON.parse(JSON.stringify(from.state)); from.change('x', fn); const ops = core.diff(x, JSON.parse(JSON.stringify(from.state))).filter((o) => o.path[0] !== 'seq'), L = createLive(() => to); const no = L.validate(ops); core.apply(to.state, ops); return no; };
  same(send(A, B, (tx) => Ru.makeChange(tx, { setup: { ...Su.setupOf(mine), dimRules: { ...A.state.sheetSetup.dimRules, column: { ord: 'end', minGap: 3 } } } })), null, 'a colleague\'s build takes the edit');
  same(send(B, A, (tx) => Ru.makeChange(tx, { setup: { dimRules: { ...B.state.sheetSetup.dimRules, plate: { h: 3 } } }, sheets: [{ sheet: 'assembly:B1', own: 'm1', dims: { ord: 'center' } }] })), null, 'and the other way');
  same([A.state.sheetSetup, A.state.sheetOpts], [B.state.sheetSetup, B.state.sheetOpts], 'both have the same'); same(Object.keys(A.state.sheetSetup.dimRules).sort(), ['beam', 'column', 'plate'], 'all three rules');
}

// ---- 6. project templates ----
{
  const setup = St.cleanSetup({ paper: 'A1', values: { client: 'Example' }, dimRules: { beam: { ord: 'center', minGap: 3 }, plan: { h: 3 } } }), t = Pt.cleanTemplate(JSON.parse(JSON.stringify(Pt.templateOf({ ...SET, dims: { ...SET.dims, ord: 'end' } }, null, 'x', setup))));
  same(t.sheetSetup, { dimRules: setup.dimRules }, 'the rules go in the template, the project\'s data does not'); ok(t.settings.dims.ord === 'end' && t.settings.dims.minGap === 0, 'where positions count from too');
  same(Pt.setupWith({}, t, SET), { dimRules: setup.dimRules }, 'it gives them to a project'); same(Pt.setupWith({ sheetSetup: setup }, Pt.builtinTemplate('default'), SET), { dimRules: null, paper: 'A3' }, 'the default takes them out, and sets what the project keeps itself');
  const old = JSON.parse(JSON.stringify(t)); delete old.sheetSetup; same(Pt.setupWith({ sheetSetup: { dimRules: setup.dimRules } }, Pt.cleanTemplate(old), SET), null, 'a template from before there were rules leaves the project\'s alone');
  same(Pt.setupWith({}, Pt.builtinTemplate('default'), SET), null, 'nothing to do in a project without any');
  same(Pt.cleanTemplate({ ...t, sheetSetup: { dimRules: { beam: { h: 99 } }, values: { a: 'b' } } }).sheetSetup, {}, 'a bad rule is left out');
}

// ---- 7. the bolts of a stair's treads: AISC 360-22 J3.6 ----
{
  const G = await load('steelstair/steelstair.js'), { getProfile } = await load('profiles.js'), profileOf = (n) => getProfile(n, []);
  const gaps = (rec) => { const g = G.build(rec, { profileOf }), l = g.parts.filter((p) => p.holes?.length === 2 && p.type === 'plate').map((p) => Math.round(Math.abs(p.holes[1].x - p.holes[0].x) * 10) / 10); return { g, gap: Math.max(...l), n: l.length }; };
  const d = gaps(G.defaults()); same([d.gap, d.n > 10], [96, true], 'a new stair: 24 × 4 mm');
  const saved = { ...G.defaults() }; delete saved.boltRow; const o = gaps(saved), depth = o.g.going + 25; ok(Math.abs(o.gap - 0.4 * depth) < 0.11 && o.gap > 120, 'one saved before keeps its holes at 0.3 and 0.7', String(o.gap)); ok(!('boltRow' in G.clean(saved)), 'and its record is as it was, so the model\'s reference in the title block does not change');
  const td = G.treadDetail(d.g); ok(Math.abs(td.holeAt[1] - td.holeAt[0] - 96) < 0.11 && Math.abs(td.holeAt[0] + td.holeAt[1] - depth) < 0.21, 'the tread\'s sheet shows them where they are', String(td.holeAt));
  same([gaps({ ...G.defaults(), tread: { ...G.defaults().tread, t: 3 } }).gap, Math.round(gaps({ ...G.defaults(), tread: { ...G.defaults().tread, t: 8 } }).gap)], [72, Math.round(0.4 * depth)], 'a thinner plate brings them nearer, a thicker one leaves them at 0.3 and 0.7');
  ok(gaps({ ...G.defaults(), tread: { ...G.defaults().tread, t: 2, bolt: 20 } }).gap >= 60, 'never nearer than 3 diameters');
  for (const id of Object.keys(G.RULES)) for (const treadType of G.TREAD_TYPES) { const q = G.build({ ...G.defaults(id), treadType }, { profileOf }), far = Math.max(0, ...q.parts.filter((p) => p.type === 'plate' && p.holes?.length === 2 && /n/.test(p.key)).map((p) => Math.abs(p.holes[1].x - p.holes[0].x))); ok(far <= 96.05, `a new stair by ${id}, ${treadType}`, String(far)); }
  // in a model, through the check the app shows
  const said = (gen) => { const m = new Md.Model(Md.starterState('Stair')); m.change('s', (tx) => tx.addStair({ ...gen, x: 0, y: 0, z: 0 })); const b = build(m.state); return { m, text: b.problems.map((p) => p.text).filter((t) => /24 times/.test(t)) }; };
  const now = said(G.defaults()), before = said(saved); same(now.text, [], 'a new stair has nothing said of it'); ok(before.text.length > 0, 'the old one is still told', String(before.text.length));
  const back = Md.readModel(before.m.toJSON()).state.stairs[0]; ok(back.boltRow !== true && JSON.stringify(gaps(back).gap) === JSON.stringify(o.gap), 'and keeps its holes through the file'); ok(Md.readModel(now.m.toJSON()).state.stairs[0].boltRow === true, 'a new one keeps the limit');
  same([before.m, now.m].map((m) => JSON.parse(m.toJSON()).version), [2, Md.VERSION_SHEETS], 'a build that would move the holes of the new one refuses its file; the old one\'s is as before');
}
console.log(`dimension rules: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
