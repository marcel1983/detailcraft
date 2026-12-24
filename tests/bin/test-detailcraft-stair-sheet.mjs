#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-stair-sheet.mjs — what goes out of a stair with turns, landings and storeys: its sheets (stair-sheet*.js) in three languages and several papers with no text over another or off the paper,
 * their numbers and what they say against the model; the order of erection, treads and cut list with every piece once; IFC as a stair and read again (ifc-stair.js), NC, STEP, production. DOM-free.
 *   node bin/test-detailcraft-stair-sheet.mjs
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8'));
const I18n = await load('i18n.js'), EN = words('en'), speak = (l) => I18n.init({ strings: { ...EN, ...words(l) }, locale: l }); speak('en');
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), { drawingSet } = await load('drawings.js'), { textWidth } = await load('pdf.js'), { clean2, defaults2 } = await load('steelstair/stair-rec.js'), { defaultJoints } = await load('steelstair/stair-joint-rec.js');
const { writeIfc } = await load('ifc.js'), { importIfc } = await load('ifc-import.js'), W = await load('ifc/api.js'), { exportInSchema } = await load('ifc/export-schema.js'), { ncSet } = await load('nc-set.js'), { viewOf, against } = await load('nc-view.js'), { writeStep } = await load('step-write.js'), { shopSet } = await load('shop.js'), { formLines, looseNuts } = await load('gen-shop.js'), { fastenerTable } = await load('marks.js'), marksList = (b) => fastenerTable(b.bolts, { cols: [], bolt: 'marks.bolt', rod: 'marks.anchor-rod' }, [], looseNuts(b));
let pass = 0, fail = 0; const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x !== '' ? ' — ' + x : '')); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, String(JSON.stringify(a)).slice(0, 400) + ' not ' + String(JSON.stringify(b)).slice(0, 300));
const rec = (o = {}, j = {}) => { const d = defaults2(o.rule), r = clean2({ ...d, ...o, ...Object.fromEntries(['tread', 'land', 'hold', 'fin'].map((k) => [k, { ...d[k], ...o[k] }])), ...(j ? { joints: { ...defaultJoints(), ...j } } : {}) }); if (!r.ok) throw Error(r.error); return r.stair; };
const CASES = {
  posts: [{ storeys: [{ rise: 3400 }], hold: { brace: 'all' } }, { head: 'conc' }], sliding: [{ storeys: [{ rise: 3400 }], stringer: 'PL12x300', tread: { riser: 'open' } }, { foot: 'plate', free: 'foot' }], tube: [{ storeys: [{ rise: 3400 }], stringer: 'HSS12x4x1/4', tread: { riser: 'open' } }, { end: 'plate' }],
  hangers: [{ storeys: [{ rise: 3400 }], hold: { kind: 'hangers' } }, { hang: 'conc' }], long: [{ shape: 'straight', storeys: [{ rise: 3400, risers: [20] }], tread: { riser: 'open' } }, { head: 'conc', shipL: 3500 }], brackets: [{ shape: 'quarter', storeys: [{ rise: 3400 }, { rise: 3200 }], stringer: 'W12x26', hold: { kind: 'brackets' } }, { head: 'conc' }],
};
const made = (n, at = { x: 1200, y: 900, z: 0 }) => { const m = new Md.Model(Md.starterState('Made-up stair')), [o, j] = CASES[n]; let id; m.change('s', (tx) => { id = tx.addStair({ ...rec(o, j), ...at }); }); const b = build(m.state); return { m, id, b, k: markParts(b) }; };
const boxOf = (t) => { const w = textWidth(t.s, t.h, t.bold), x = t.align === 'center' ? -w / 2 : t.align === 'right' ? -w : 0, c = Math.cos(t.rot || 0), s = Math.sin(t.rot || 0); return [[x, 0], [x + w, 0], [x + w, t.h * 0.72], [x, t.h * 0.72]].map(([a, b]) => [t.x + a * c - b * s, t.y + a * s + b * c]); };
/** How far two boxes are in each other (0 when they are apart): the least of their four directions. */
const into = (p, q) => { let least = Infinity; for (const l of [p, q]) for (const i of [0, 1]) { const d = [l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]], n = Math.hypot(...d) || 1, f = (v) => (v[0] * d[0] + v[1] * d[1]) / n, a = p.map(f), b = q.map(f); least = Math.min(least, Math.min(Math.max(...a), Math.max(...b)) - Math.max(Math.min(...a), Math.min(...b))); } return Math.max(0, least); };
const crowded = (s) => { const T = s.items.filter((i) => i.k === 'text' && String(i.s).trim()), B = T.map(boxOf), out = []; for (let i = 0; i < T.length; i++) { if (B[i].some(([x, y]) => x < 5 || y < 5 || x > s.w - 5 || y > s.h - 5)) out.push('off the paper: ' + T[i].s); for (let k = i + 1; k < T.length; k++) if (into(B[i], B[k]) > 0.35) out.push(T[i].s + ' over ' + T[k].s); } 
  const tb = [s.w - 169.5, 10.5, s.w - 10.5, 51.5], inBox = ([x, y]) => x > tb[0] && x < tb[2] && y > tb[1] && y < tb[3], own = s.items.findIndex((i) => i.k === 'path' && i.pts.some(([x, y]) => Math.abs(x - s.w + 170) < 0.01 && Math.abs(y - 10) < 0.01));   // from there on it is the title block itself
  for (const i of s.items.slice(0, own)) { const P = i.k === 'path' ? i.pts : i.k === 'text' ? boxOf(i) : i.c ? [i.c] : []; if (P.some(inBox) || (i.k === 'path' && P.some((p, n) => n && [0.25, 0.5, 0.75].some((f) => inBox([P[n - 1][0] + (p[0] - P[n - 1][0]) * f, P[n - 1][1] + (p[1] - P[n - 1][1]) * f]))))) { out.push('in the title block: ' + (i.s || JSON.stringify(P.slice(0, 2)))); break; } } return out; };

console.log('the sheets');
const LANGS = ['en', 'es-MX', 'es-ES'], PAPERS = ['A3', 'A1'];
for (const n of Object.keys(CASES)) for (const [i, l] of LANGS.entries()) {
  speak(l); const { m, id, b, k } = made(n), paper = PAPERS[i % 2 && n.length % 2 ? 1 : 0], own = drawingSet(m.state, b, k, { paper }).sheets.filter((s) => s.id.startsWith('stair:' + id)), what = `${n}, ${l}, ${paper}: `;
  for (const s of own) { ok(s.w > 400 && s.items.length > 20, what + s.id + ' is drawn'); eq(crowded(s), [], what + s.id + ' has no text over another or off the paper'); ok(!s.items.some((q) => q.k === 'text' && /NaN|undefined|sheet\.st|stair\.sc/.test(q.s)), what + s.id + ' has all its words'); }
  const kinds = new Set(own.map((s) => s.id.split(':')[2]?.[0] || 'P')); for (const q of ['P', 'S', 'J', 'E', 'T', 'C']) ok(kinds.has(q), what + 'has the sheet ' + q); eq(new Set(own.map((s) => s.number)).size, own.length, what + 'every sheet its own number');
}
speak('en');
for (const n of Object.keys(CASES)) for (const [paper, at] of [['A3', { x: 1200, y: 900, z: 0 }], ['A2', { x: 5000, y: -2000, z: 600, dir: 27 }]]) {
  const { m, id, b, k } = made(n, at); for (const s of drawingSet(m.state, b, k, { paper, dims: { units: 'ftin' } }).sheets.filter((q) => q.id.startsWith('stair:' + id))) eq(crowded(s), [], `${n}, feet and inches, ${paper}: ${s.id} has no text over another or off the paper`);
}

console.log('what they say');
{
  const { m, id, b, k } = made('posts'), set = drawingSet(m.state, b, k, { paper: 'A3' }).sheets, says = (q) => set.find((s) => s.id === 'stair:' + id + q).items.filter((x) => x.k === 'text').map((x) => String(x.s)), st = b.parts.filter((p) => p.stair === id);
  const plan = says(''); ok(plan.some((s) => /^1120$/.test(s)), 'the plan gives the width'); ok(plan.some((s) => /9\s*[x×]\s*285\s*=\s*2565/.test(s)), 'the goings of a flight: 9 of 285', plan.filter((s) => /285/.test(s)).join(' | '));
  const sec = says(':S'); ok(sec.some((s) => /10\s*[x×]\s*170\s*=\s*1700/.test(s)), 'its risers: 10 of 170', sec.filter((s) => /170/.test(s)).join(' | ')); ok(sec.some((s) => /3[.,]?400/.test(s)), 'and the level at the top');
  const er = says(':E1').join(' '), marks = new Set([...new Set(st.map((p) => k.asmOf.get(p.id)))].map((x) => k.asmMark.get(x))); ok([...marks].every((x) => er.includes(x)), 'every piece that is sent is in the order of erection', [...marks].filter((x) => !er.includes(x)).join());
  const cut = set.filter((s) => s.id.startsWith('stair:' + id + ':C')).flatMap((s) => s.items.filter((x) => x.k === 'text').map((x) => x.s)); for (const p of new Set(st.map((q) => k.partMark.get(q.id)))) ok(cut.includes(p), 'the cut list has ' + p);
  const an = says(':A1'); eq(an.filter((s) => /^4 × Ø16/.test(s)).length, 4, 'the anchor plan has four posts of four'); ok(an.join(' ').includes('not checked'), 'and says what nobody checked');
  const joints = set.filter((s) => s.id.startsWith('stair:' + id + ':J')); ok(joints.length >= 1 && joints.every((s) => s.items.some((x) => x.k === 'text' && /not checked/.test(x.s))), 'joints: strength not checked');
  const other = new Md.Model(Md.starterState('Plain')); other.change('s', (tx) => tx.addStair({ x: 0, y: 0, z: 0, rise: 1500, width: 1000 })); const ob = build(other.state); ok(!drawingSet(other.state, ob, markParts(ob), { paper: 'A3' }).sheets.some((s) => /^stair:.*:/.test(s.id)), 'a plain stair keeps its sheets');
}

{
  const { m, id, b, k } = made('hangers'), rows = (marksList(b, k) || []).flat().join('|'), rod = b.parts.find((p) => p.stair === id && /rod/.test(p.id) && /^ROD/.test(p.profileName)), set = drawingSet(m.state, b, k, { paper: 'A3' }).sheets, er = set.find((s) => s.id === `stair:${id}:E1`).items.filter((x) => x.k === 'text').map((x) => String(x.s));
  ok(/Nut, for hanger rods\|20\|\|\|4/.test(rows), 'the nuts of the hangers are in the bolt list of the model', rows.slice(0, 300)); ok(er.includes('Nut, for hanger rods'), 'and in that of the erection sheet'); ok(formLines(b, [rod]).some((s) => /65.*Ø20/.test(s)), 'the drawing of the rod gives its thread', formLines(b, [rod]).join());
  const at = (re) => er.findIndex((s) => re.test(s)); ok(at(/^Landing hanger/) > 0 && at(/^Landing hanger/) < at(/^Landing 1/), 'the hangers go up before their landing');
}

console.log('IFC, NC, STEP, parts, the older copy');
{
  const api = new W.IfcAPI(); await api.Init?.(); const read = (text) => importIfc(W, api, new TextEncoder().encode(text));
  for (const n of Object.keys(CASES)) {
    const { m, id, b, k } = made(n), text = writeIfc(m.state, b, k, null), st = b.parts.filter((p) => p.stair === id), count = (w) => (text.match(new RegExp('=' + w + '\\(', 'g')) || []).length, back = await read(text), nb = build(back.state);
    eq([count('IFCSTAIR'), count('IFCSTAIRFLIGHT'), count('IFCSLAB')], [1, new Set(st.map((p) => /\.((?:S\d+)?f\d+)/.exec(p.id)?.[1]).filter(Boolean)).size, new Set(st.map((p) => /\.((?:(?:S\d+)?l|T)\d+)/.exec(p.id)?.[1]).filter(Boolean)).size], n + ': a stair with its flights and landings');
    const kg = (l) => Math.round(l.reduce((s, p) => s + p.weight, 0)); ok(Math.abs(kg(nb.parts) - kg(b.parts.filter((p) => !p.bought))) <= 0.02 * kg(b.parts), n + ': read again with the same steel', kg(nb.parts) + ' kg not ' + kg(b.parts));
    for (const to of ['IFC4X3', 'IFC2X3']) { const v = await exportInSchema(text, to); ok(!v.errors, n + ': in ' + to, JSON.stringify(v.errors)); }
    const nc = ncSet({ built: b, marks: k, order: 'T' }), wrong = nc.rows.filter((r) => r.text).flatMap((r) => { const l = against(viewOf(r.text), r.part, {}); return Array.isArray(l) ? l.map((x) => r.mark + ' ' + JSON.stringify(x)) : []; }); eq([nc.rows.filter((r) => !r.text).map((r) => r.part.profileName + ' ' + r.why), wrong], [[], []], n + ': a file for the machine for every piece, with its holes');
    ok(/^AK/m.test(nc.rows.find((r) => /stringer/i.test(r.part.id)).text) , n + ': the stringer with its cut ends'); ok(writeStep(b, k, { bolts: true }).data?.length > 1000, n + ': STEP'); eq((shopSet(b, k, {}).refused || []).length, 0, n + ': a sheet for every part');
  }
}
console.log('clash check, compared, loads');
{
  const { runNow } = await load('clash-run.js'), Cr = await load('clash-rules.js'), rules = Cr.DEFAULT_RULES || Cr.rulesOf({}), Di = await load('cmp-diff.js'), { mountWords } = await load('cmp-words.js'), { reissue } = await load('cmp-shop.js'), look = (s) => { const b = build(s); return { state: s, built: b, marks: markParts(b) }; };
  for (const n of ['posts', 'sliding', 'hangers', 'brackets']) { const { m, b, k } = made(n), r = runNow({ state: m.state, built: b, marks: k, rules }); eq((r.items || []).map((c) => c.rule + ' ' + c.a.key + ' ' + c.b.key).slice(0, 4), [], n + ': an anchor or a bolt in its hole is no clash'); }
  const { m, b } = made('posts'), off = structuredClone(m.state), rod = b.bolts.find((q) => q.kind === 'ANCHORBOLT'); off.members = [...off.members]; const x = new Md.Model(); x.load(m.toJSON()); x.change('b', (tx) => tx.addMember({ type: 'beam', profile: 'W10x22', material: 'A992', position: 'middle', start: [rod.head[0] - 400, rod.head[1], rod.head[2]], end: [rod.head[0] + 400, rod.head[1], rod.head[2]] }));
  { const q = look(x.state), r = runNow({ state: x.state, built: q.built, marks: q.marks, rules }); ok(r.items.some((c) => c.rule === 'anchors-steel'), 'a beam put on an anchor is one'); }
  const was = structuredClone(m.state), sid = m.state.stairs[0].id; m.change('j', (tx) => tx.updateStair(sid, { joints: { ...m.stair(sid).joints, end: 'plate', bolt: 20 } })); const A = look(was), B = look(m.state), R = Di.compareModels(A, B), said = R.rows.filter((r) => r.list === 'stairs').flatMap((r) => mountWords(R, A, B).changes(r)).join(' | ');
  ok(/Bolted end plate/i.test(said) && /16 → 20/.test(said), 'compared: the choices by their names', said); const again = reissue(R, A, B); ok(['bolts', 'welds', 'parts'].every((k) => again.lists.includes(k)), 'the lists to send again', again.lists.join()); ok(again.sheets.some((s) => s.kind === 'stair'), 'and its sheets');
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
