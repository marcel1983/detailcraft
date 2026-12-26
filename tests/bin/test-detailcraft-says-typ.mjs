#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-says-typ.mjs: welds that are alike said once with how many they are (weld-typ.js, the word 'typ' of sheet-says.js). The welds of each assembly are counted here by their own data, not
 * by the program's groups: each must be said by exactly one symbol, no symbol may stand for two that differ, and the number printed on the sheet must be the number there are. On made-up pieces, on
 * pieces with random plates and welds, and by hand figures; also what a person changes, moves or hides, issued sheets, files, undo, and the room on the paper in three languages.
 *   node tests/bin/test-detailcraft-says-typ.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { sheetModels } from '../lib/sheet-models.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), text = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), I = await load('i18n.js'), EN = text('en'), speak = (l) => I.init({ strings: l === 'en' ? EN : { ...EN, ...text(l) }, locale: l });
speak('en');
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), { markOpts } = await load('mark-rules.js'), D = await load('drawings.js'), H = await load('hand-welds.js'), W = await load('weld-typ.js');
const { itemBox } = await load('sheet-moves.js'), { planIssue, sheetStatus } = await load('issues.js'), { dot } = await load('geom.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; if (fail < 60) console.log('  FAIL ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ' not ' + JSON.stringify(b));
const look = (m) => { const built = build(m.state); return { state: m.state, built, marks: Mk.markParts(built, markOpts(m.state)) }; }, put = (m, x) => { m.change('s', (tx) => tx.setSheetSetup(x)); return m; }, SAY = { sheetGen: 3, says: ['typ'] };
const set = (m, o = {}, x = look(m)) => D.drawingSet(m.state, x.built, x.marks, { date: '2026-12-25', ...o }).sheets, hash = (l) => createHash('sha256').update(JSON.stringify(l.map((s) => [s.id, s.items.filter((q) => !/^[0-9A-F]{8}$/.test(q.s || ''))]))).digest('hex');
const model = (fn, setup = SAY) => { const m = new Md.Model(Md.starterState('x')); m.change('made', fn); return setup ? put(m, setup) : m; };

// ---- the count of the test's own ----
const inAsm = (x, row) => x.built.welds.filter((w) => w.between.every((id) => (x.marks.asmOf.get(id) || id) === row.ids[0]));
/** All that the model says of a weld but its place, field by field. */
const sig = (x, row, w) => { const o = x.state.weldQc || {}, c = (w.conn && o.conn?.[w.conn]) || {}, a = o.asm?.[row.ids[0]] || {}; return JSON.stringify([w.between.filter((id) => id !== row.ids[0]).map((id) => x.marks.partMark.get(id)).sort(), w.between.includes(row.ids[0]), w.kind, w.size, w.sizeFar || 0, w.sides || '', !!w.both, !!w.field, !!w.allRound, w.len || 0, w.pitch || 0, w.tail || '', w.groove || null, w.wps || '', Math.round(w.length || 0), c.cls || a.cls || o.cls || '', c.treatment || a.treatment || '']); };
const plateOf = (x, w) => { const l = w.between.map((id) => x.built.byId.get(id)).filter((p) => p.profile.kind === 'PL'); return l.length === 1 ? l[0] : null; };
/** The face of its plate that a weld with one side is on: 1, -1, or 0 when it is on none of them. */
const face = (x, w) => { const p = w.path && plateOf(x, w); if (!p) return 0; const mid = w.path[0].map((v, i) => (v + w.path.at(-1)[i]) / 2 - p.frame.o[i]), d = dot(mid, p.frame.v); return Math.abs(d) < p.profile.t / 2 - 1 ? 0 : Math.sign(d); };
const its = (s, key) => s.items.filter((q) => q.mk === key), wordsOf = (s, key) => its(s, key).filter((q) => q.k === 'text').map((q) => q.s);
const TIMES = /(?:TYP|TÍP)\. \((\d+)\)/;
/** Every weld of every assembly said once and with the right number. → { welds, symbols } */
function counted(name, x, sheets) {
  let welds = 0, symbols = 0;
  for (const row of x.marks.assemblies) {
    const mine = inAsm(x, row), l = sheets.filter((s) => s.id === 'assembly:' + row.mark || s.id.startsWith('assembly:' + row.mark + ':')); if (!l.length || !mine.length) continue;
    const seen = new Map(), idOf = new Map(), said = new Map(), tag = name + ' ' + row.mark; for (const w of mine) { const b = D.weldId(w), n = seen.get(b) || 0; seen.set(b, n + 1); idOf.set(b + (n ? '#' + n : ''), w); }
    let sum = 0; for (const s of l) for (const m of s.marks.filter((q) => q.kind === 'weld')) {
      const own = (m.stands || []).map((k) => idOf.get(k.split('|').slice(2).join('|'))); symbols++; ok(own.length && own.every(Boolean), tag + ': the symbol ' + m.key + ' stands for welds of this piece'); if (!own.every(Boolean)) continue;
      for (const w of own) said.set(w, (said.get(w) || 0) + 1);
      ok(new Set(own.map((w) => sig(x, row, w))).size <= 1, tag + ': alike in all: ' + [...new Set(own.map((w) => sig(x, row, w)))].slice(0, 2).join(' / '));
      const f = own.map((w) => (w.hand && w.sides === 'near' ? face(x, w) : 0)), both = f.filter((v) => v > 0).length, txt = wordsOf(s, m.key), num = +(TIMES.exec(txt.join(' '))?.[1] || 1), sizes = txt.filter((q) => q === String(own[0].size)).length;
      const two = own.length === 2 * num && own.length > 1, sums = two ? 2 * num : num; sum += sums; eq(sums, own.length, tag + ': the number printed: ' + txt); eq(m.n, own.length, tag + ': its entry');
      if (two) { ok(own.every((w) => w.hand && w.sides === 'near'), tag + ': two and two only of welds with one side'); ok(sizes === 2, tag + ': both sides of the symbol have the size: ' + txt); if (own.every((w) => plateOf(x, w)) && f.every(Boolean)) eq(both, own.length / 2, tag + ': half of them on each face'); }
    }
    for (const w of mine) ok(said.get(w) === 1, tag + ': said by ' + (said.get(w) || 0) + ' symbols: ' + D.weldId(w)); eq(sum, mine.length, tag + ': the numbers of the sheets add up'); welds += mine.length;
  }
  return { welds, symbols };
}
const meet = (a, b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.15 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.15;
/** Every symbol inside the frame, off the title block, and its words and signs over no other words. */
function clear(name, sheets) {
  for (const s of sheets.filter((q) => /^assembly:/.test(q.id))) {
    const words = s.items.filter((q) => q.k === 'text').map((q) => ({ q, b: itemBox(q) }));
    for (const m of s.marks.filter((q) => q.kind === 'weld' && q.stands)) for (const it of its(s, m.key)) {
      const b = itemBox(it); ok(b.x0 > 9.9 && b.y0 > 9.9 && b.x1 < s.w - 9.9 && b.y1 < s.h - 9.9, name + ' ' + s.id + ': inside the frame: ' + m.key + JSON.stringify(b));
      if (it.k === 'text') { const over = words.find((w) => w.q.mk !== m.key && meet(w.b, b)); ok(!over, name + ' ' + s.id + ': "' + it.s + '" is over "' + over?.q.s + '"'); }
    }
  }
}

// ---- 1. the made-up models: each weld once, on every paper, in three languages ----
const models = await sheetModels(load); let W0 = 0, S0 = 0;
for (const [name, l, o] of [['truss of tees', 'en', { paper: 'A3' }], ['truss of tees', 'es-MX', { paper: 'A4' }], ['shed', 'es-ES', { paper: 'A3' }], ['shed, tapered', 'en', { paper: 'A1' }], ['shed, tapered', 'es-MX', { paper: 'A3', layout: 'stacked' }], ['girders, sheartab', 'en', { paper: 'A4' }], ['sloped beams', 'es-ES', { paper: 'A4' }], ['brace', 'en', { paper: 'A3' }], ['sample', 'es-MX', { paper: 'A3' }]]) {
  speak(l); const m = put(models[name], SAY), x = look(m), s = set(m, o, x), r = counted(name + ' ' + l, x, s); clear(name + ' ' + l + ' ' + JSON.stringify(o), s); W0 += r.welds; S0 += r.symbols; put(m, { sheetGen: null, says: null });
}
speak('en'); ok(W0 > 500 && S0 < W0 / 2, W0 + ' welds in ' + S0 + ' symbols');

// ---- 2. by hand: stiffeners in a beam ----
const stiff = (sizes, more = () => {}) => model((tx) => {
  const b = tx.addMember({ type: 'beam', profile: 'W16x36', position: 'top', start: [0, 0, 0], end: [6000, 0, 0] }), p = sizes.map((weld, i) => { const x = 1000 + 1000 * (i >> 1), y = i % 2 ? -44 : 44; return tx.addMember({ type: 'plate', profile: 'PL10x80', position: 'middle', start: [x, y, -390], end: [x, y, -12], attach: b, weld }); }); more(tx, p, b);
}), tails = (m, o) => { const x = look(m), s = set(m, o, x); counted('by hand', x, s); return s.filter((q) => /^assembly:/.test(q.id)).flatMap((q) => q.marks.filter((k) => k.kind === 'weld').map((k) => +(TIMES.exec(wordsOf(q, k.key).join(' '))?.[1] || 1))).sort((a, b) => b - a); };
eq(tails(stiff(Array(8).fill(6))), [8], 'four pairs alike: one symbol, 8');
eq(tails(stiff([6, 6, 6, 6, 8, 8, 6, 6])), [6, 2], 'one pair of 8 mm: 6 and 2');
eq(tails(stiff([6, 6, 6, 6, 6, 6, 6, 8])), [7, 1], 'one of 8 mm: 7, and its own');
{ // the arrow of the seven is not at the place where the other one is
  const m = stiff([6, 6, 6, 6, 6, 6, 6, 8]), l = set(m).find((s) => s.id === 'assembly:B1').marks.filter((q) => q.kind === 'weld'); ok(l.length === 2 && Math.abs(l[0].tip[0] - l[1].tip[0]) > 5, 'two arrows at two places: ' + JSON.stringify(l.map((q) => q.tip)));
}
{ // what sets two hand welds apart, one thing at a time
  const base = { size: 6, sides: 'both' }, pair = (more) => { const m = stiff([undefined, undefined, undefined, undefined]), b = build(m.state), beam = m.state.members[0].id; m.change('w', (tx) => m.state.members.slice(1).forEach((p, i) => { const s = H.seams(b.byId.get(p.id), b.byId.get(beam), { memberOf: (k) => m.member(k) })[0]; tx.addWeld({ on: [p.id, beam], at: s.at, type: 'fillet', ...base, ...(i === 3 ? more : {}) }); })); return m; };
  eq(tails(pair({})), [4], 'four welds put in by hand alike'); for (const more of [{ size: 8 }, { sizeFar: 8 }, { sides: 'near' }, { sides: 'far' }, { field: true }, { tail: 'E70' }, { allRound: true }, { len: 50, pitch: 150 }, { sides: 'stagger', len: 50, pitch: 150 }, { type: 'cjp', size: undefined, sides: undefined, groove: { angle: 45, root: 3 } }]) eq(tails(pair(more)), [3, 1], 'three, and the one with ' + JSON.stringify(more));
  const m = pair({}); m.change('l', (tx) => { const w = m.state.welds[3]; tx.updateWeld(w.id, { on: w.on, at: { ...w.at, to: 200 } }); }); eq(tails(m), [3, 1], 'three, and the shorter one');
}

// ---- 3. random pieces ----
let seed = 20261225; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648), pick = (l) => l[Math.floor(rnd() * l.length)]; let RW = 0, RS = 0;
for (let k = 0; k < 24; k++) {
  const m = stiff([]), beam = m.state.members[0].id; m.change('p', (tx) => { const n = 2 + Math.floor(rnd() * 9); for (let i = 0; i < n; i++) {
    const x = 500 + Math.round(rnd() * 25) * 200 + i, web = rnd() < 0.6, y = pick([-1, 1]), off = pick([0, 50]) * y; tx.addMember({ type: 'plate', profile: pick(['PL10x80', 'PL12x80']), ...(web ? { position: 'middle', start: [x, 44 * y, -390], end: [x, 44 * y, -12] } : { position: 'middle', rotation: 90, start: [x, off, 40], end: [x + pick([150, 200]), off, 40] }), attach: beam, ...(rnd() < 0.3 ? { weld: pick([5, 6]) } : {}) });
  } });
  const b = build(m.state); m.change('w', (tx) => { for (const p of m.state.members.slice(1)) for (const s of H.seams(b.byId.get(p.id), b.byId.get(beam), { memberOf: (q) => m.member(q) }).slice(0, pick([1, 2, 2, 4]))) {
    const type = rnd() < 0.85 ? 'fillet' : 'cjp'; tx.addWeld({ on: [p.id, beam], at: s.at, type, ...(type === 'fillet' ? { size: pick([6, 6, 6, 8]), sides: pick([undefined, undefined, 'both']) } : { groove: { angle: pick([30, 45]), root: 3 } }), ...(rnd() < 0.15 ? { field: true } : {}), ...(rnd() < 0.12 ? { tail: 'NDT' } : {}), ...(type === 'fillet' && rnd() < 0.12 ? { len: 40, pitch: 100 } : {}) }); } });
  const l = pick(['en', 'es-MX', 'es-ES']), o = pick([{ paper: 'A3' }, { paper: 'A4' }, { paper: 'A3', layout: 'stacked' }, { paper: 'A1' }]); speak(l); const x = look(m), s = set(m, o, x), tag = 'random ' + k + ' ' + l + ' ' + JSON.stringify(o), r = counted(tag, x, s); clear(tag, s); RW += r.welds; RS += r.symbols;
}
speak('en'); ok(RW > 200 && RS < RW, RW + ' random welds in ' + RS + ' symbols');

// ---- 4. what a person does on the sheet ----
{
  const m = stiff(Array(8).fill(6)), sheet = () => set(m).find((s) => s.id === 'assembly:B1'), key = sheet().marks.find((q) => q.kind === 'weld').key, sum = () => counted('edited', look(m), set(m)), rec = (x) => m.change('e', (tx) => tx.setSheetRecord('sheetEdits', { sheet: 'assembly:B1', kind: 'weld', key, ...x }));
  rec({ tail: 'WPS-3' }); eq(tails(m), [7, 1], 'one with other words in its tail: its own symbol, and 7'); ok(sheet().items.some((q) => q.k === 'text' && /WPS-3/.test(q.s)), 'its words are on the sheet'); eq(sheet().orphans || [], [], 'nothing left over'); m.undo(); eq(tails(m), [8], 'undone: 8 again');
  rec({ d: [30, 12] }); eq(tails(m), [8], 'moved: it stands for all'); eq(sheet().orphans || [], [], 'and is where it was put'); sum(); m.undo();
  const all = sheet().marks.find((q) => q.key === key).stands; eq(all.length, 8, 'it knows all it stands for'); m.change('h', (tx) => { for (const k of all) tx.setSheetRecord('sheetEdits', { sheet: 'assembly:B1', kind: 'weld', key: k, hide: true }); }); ok(!sheet().items.some((q) => q.mk?.startsWith('weld|')), 'all hidden: no symbol'); m.undo(); eq(tails(m), [8], 'and back');
  eq([W.plainTail('p2 TYP. (7)', 'p2 TYP. (7)'), W.plainTail('E70 p2 TYP. (7)', 'p2 TYP. (7)'), W.plainTail('E70', '')], ['', 'E70', 'E70'], 'the tail without its count');
}

// ---- 5. without the word as before; issued sheets; file; undo ----
for (const name of ['shed', 'truss of tees', 'joint frame']) { const m = models[name], was = hash(set(put(m, { sheetGen: null, says: null }))); put(m, { sheetGen: null, says: ['typ'] }); eq(hash(set(m)), was, name + ': the word says nothing with the older way'); }
{
  const m = put(stiff(Array(8).fill(6)), { sheetGen: 3, says: null }), l = set(m); m.change('i', (tx) => tx.addIssues(planIssue(l, [], l.map((s) => s.id), { date: '2026-12-25', note: 'x' }))); const changed = () => [...sheetStatus(set(m), m.state.issues)].filter(([, q]) => q.changed).map(([k]) => k); eq(changed(), [], 'issued: as it was');
  const plain = m.toJSON(); put(m, { says: ['typ'] }); eq(changed(), ['assembly:B1'], 'ticked: the assembly sheet differs, no other'); const back = new Md.Model(Md.readModel(m.toJSON()).state); eq(back.state.sheetSetup.says, ['typ'], 'saved and read back'); eq(hash(set(back)), hash(set(m)), 'the same sheets'); eq(JSON.parse(m.toJSON()).version, 23, 'the file version that has the words'); m.undo(); eq(changed(), [], 'undone: as issued'); eq(m.toJSON(), plain, 'and the same file');
}
{ // a weld that changes after the issue: a cloud at the symbols it changes
  const m = stiff(Array(8).fill(6)), one = () => set(m).find((s) => s.id === 'assembly:B1'); { const l = set(m); m.change('i', (tx) => tx.addIssues(planIssue(l, [], l.map((s) => s.id), { date: '2026-12-25', note: 'x' }))); } eq((one().clouds || []).length, 0, 'issued: no cloud');
  m.change('w', (tx) => tx.updateMember(m.state.members[8].id, { weld: 8 })); const k = (one().clouds || []).map((c) => c.key); ok(k.filter((q) => /typ_/.test(q)).length === 2, 'one weld larger: clouds at both symbols: ' + k);
}
console.log((fail ? 'FAILED ' : 'ok ') + pass + ' passed, ' + fail + ' failed; ' + (W0 + RW) + ' welds in ' + (S0 + RS) + ' symbols'); process.exit(fail ? 1 : 0);
