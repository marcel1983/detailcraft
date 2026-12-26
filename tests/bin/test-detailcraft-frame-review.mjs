#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-frame-review.mjs — the report that an engineer reviews: what is read back from the bytes of the PDF, not from the tables that made it, has every joint with its
 * coordinates, every member, every load with its value and place, every combination and every support; the loads added up from that text are those of the reactions beside them, case by
 * case; nothing is written over anything or off the page, no row is cut, short is short, and no word approves. The report of before is what it was. Invented models only, no browser.
 *   node bin/test-detailcraft-frame-review.mjs [--out folder]     with --out it writes the PDFs there, to be looked at
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), oi = process.argv.indexOf('--out'), OUT = oi > 0 ? process.argv[oi + 1] : '';
const near = (a, b, what) => ok(Math.abs(a - b) < 1e-9, `${what}: ${a} for ${b}`); let bad = 0, n = 0; const ok = (v, what) => { n++; if (!v) { bad++; console.log('FAIL ' + what); } }, eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: ${JSON.stringify(a)} for ${JSON.stringify(b)}`);
const words = Object.fromEntries(['en', 'es-MX', 'es-ES'].map((l) => [l, JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'))]));
const say = (l) => (k, v = {}) => { let s = words[l][k]; if (s === undefined) return '??' + k; if (typeof s === 'object') s = s[v.n === 1 ? 'one' : 'other']; return s.replace(/\{(\w+)\}/g, (m, q) => (v[q] ?? m)); };
const AN = await load('analysis.js'), FD = await load('frame/frame-design.js'), FS = await load('frame/frame-solve.js'), GC = await load('frame/frame-combos.js'), FP = await load('frame/frame-panel.js'), PDF = await load('frame/frame-pdf.js'), RS = await load('frame/report-short.js');

const mem = (id, type, profile, start, end, more = {}) => ({ id: id.toLowerCase().replace('-', ''), name: id, type, profile, start, end, rotation: 0, material: 'A992', ...more });
function seventy() {   // made up: 3 × 2 bays, two floors, secondary beams and braces
  const X = [], xs = [0, 7000, 14000, 21000], ys = [0, 6000, 12000], zs = [3800, 7400]; let b = 0, s = 0, r = 0, c = 0; const tube = { material: 'A500 Gr C' };
  for (const x of xs) for (const y of ys) X.push(mem('C-' + ++c, 'column', 'W12x50', [x, y, 0], [x, y, 7400]));
  for (const z of zs) { for (const y of ys) for (let i = 0; i < 3; i++) X.push(mem('B-' + ++b, 'beam', 'W16x26', [xs[i], y, z], [xs[i + 1], y, z])); for (const x of xs) for (let j = 0; j < 2; j++) X.push(mem('B-' + ++b, 'beam', 'W14x22', [x, ys[j], z], [x, ys[j + 1], z])); }
  for (const z of zs) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) X.push(mem('S-' + ++s, 'beam', 'W12x19', [xs[i] + 3500, ys[j], z], [xs[i] + 3500, ys[j + 1], z]));
  for (const x of [0, 21000]) for (let k = 0; k < 2; k++) for (const [y0, y1] of [[0, 6000], [6000, 0]]) X.push(mem('R-' + ++r, 'brace', 'HSS4x4x1/4', [x, y0, k ? 3800 : 0], [x, y1, k ? 7400 : 3800], tube));
  for (const [x0, x1] of [[0, 7000], [7000, 0]]) for (const y of [0, 12000]) X.push(mem('R-' + ++r, 'brace', 'HSS4x4x1/4', [x0, y, 0], [x1, y, 3800], tube));
  return X;
}
const X = seventy(); eq(X.length, 70, 'seventy members');
const state = { name: 'Nave de prueba', members: X, connections: [], profiles: [], plates: [] }, floorB = X.filter((m) => /^[BS]-/.test(m.name));
const cases = [
  { id: 'D', name: 'Dead', kind: 'dead', selfWeight: 1, loads: [...floorB.slice(0, 24).map((m, i) => ({ type: 'udl', member: m.id, dir: 'Z', w: -(3 + i / 10) })), { type: 'total', members: ['s1', 's2', 's3'], dir: 'Z', F: -45000, share: 'length' }] },
  { id: 'L', name: 'Live', kind: 'live', selfWeight: 0, loads: [...floorB.slice(20).map((m, i) => ({ type: 'udl', member: m.id, dir: 'Z', w: -(5 + i / 8) })), { type: 'point', member: 'b1', dir: 'Z', P: -12345, a: 2100 }, { type: 'udl', member: 'b2', dir: 'Z', w: -2.25, w2: -4.75, a: 1000, b: 5000 }, { type: 'point', member: 'gone', dir: 'Z', P: -7777, a: 100 }] },
  { id: 'W', name: 'Wind X', kind: 'wind', selfWeight: 0, loads: [[3800, 21400], [7400, 13750]].flatMap(([z, P]) => [0, 6000, 12000].map((y) => ({ type: 'node', at: [0, y, z], F: [P, 0, 0, 0, z === 7400 ? 1.5e6 : 0, 0] }))).concat([{ type: 'udl', member: 'c1', dir: 'z', w: 1.125 }]) },
];
const base = AN.cleanAnalysis({ ...AN.ANALYSIS_DEFAULTS((k) => k), bases: 'pinned', beamEnds: 'rigid', cases, combos: GC.generateCombos('asce-aisc', cases.map(({ id, name, kind }) => ({ id, name, kind }))).combos, design: { code: 'asce-aisc' } });

/** The words of a PDF with where they are: [{ page, x, y (mm), s, size }], and its lines. Only what is in the bytes. */
function readBack(bytes) {
  const src = Buffer.from(bytes).toString('latin1'), WIN = { 0x96: '–', 0x97: '—', 0x85: '…', 0x92: '’', 0x95: '•' }, un = (s) => s.replace(/\\(\d{3})|\\(.)/g, (_, o, c) => (o ? WIN[parseInt(o, 8)] || String.fromCharCode(parseInt(o, 8)) : c)), out = [], lines = new Map(); let page = 0;
  for (const m of src.matchAll(/stream\n([\s\S]*?)\nendstream/g)) { page++; for (const q of m[1].matchAll(/BT \/(F\d) ([\d.]+) Tf (-?[\d.]+) (-?[\d.]+) Td \(((?:\\.|[^\\)])*)\) Tj ET/g)) out.push({ page, bold: q[1] === 'F2', size: +q[2] * 25.4 / 72, x: +q[3] * 25.4 / 72, y: +q[4] * 25.4 / 72, s: un(q[5]) });
    const flat = [...m[1].matchAll(/^[\d.]+ w (-?[\d.]+) (-?[\d.]+) m (-?[\d.]+) (-?[\d.]+) l S$/gm)].map((q) => q.slice(1).map((v) => +v * 25.4 / 72)).filter((q) => Math.abs(q[1] - q[3]) > 0.01); if (flat.length) lines.set(page, flat); }
  const box = /MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(src); return { words: out, lines, pages: page, W: +box[1] * 25.4 / 72, H: +box[2] * 25.4 / 72 };
}
const titles = (R) => (R.titles ||= R.words.filter((w) => w.bold && w.size > 3 && w.size < 3.9)), band = (R, r) => titles(R).filter((q) => q.page === r.page && q.y >= r.y - 0.01).length;
/** Is this word in a table that goes in two columns: under a title whose first head is there twice, once in each half of the page. */
const splits = (R, half) => { const memo = new Map(); return (w) => { const b = band(R, w), key = w.page + '|' + b; if (!memo.has(key)) { const l = R.words.filter((q) => q.page === w.page && q.bold && q.size < 3 && band(R, q) === b), y = Math.max(...l.map((q) => q.y)), h = l.filter((q) => q.y === y); memo.set(key, h.length > 1 && h.some((q) => Math.abs(q.x - half) < 0.2 && q.s === h.reduce((a, c) => (c.x < a.x ? c : a)).s)); } return memo.get(key); }; };
/** Rows of a page: the words on one height, left to right. */
const rowsOf = (R) => { const by = new Map(), half = 15 + (R.W - 30 - 10) / 2 + 10, twice = splits(R, half); for (const w of R.words) { const right = twice(w) && w.x >= half - 0.1, k = w.page + '|' + (right ? 'b' : 'a') + '|' + w.y.toFixed(1); if (!by.has(k)) by.set(k, []); by.get(k).push(w); } return [...by.entries()].map(([k, l]) => ({ page: l[0].page, side: k.split('|')[1], y: l[0].y, w: l.sort((a, b) => a.x - b.x) })).sort((a, b) => a.page - b.page || band(R, a) - band(R, b) || (a.side < b.side ? -1 : a.side > b.side ? 1 : b.y - a.y)); };
/** The rows under a title, over as many pages as it goes on, down to the next title. */
function under(R, title) { const rows = rowsOf(R), out = []; let on = false; for (const r of rows) { const h = r.w[0]; if (h.size > 3.9 || h.size < 2.3) continue; if (h.bold && h.size > 3) { on = h.s === title || h.s.startsWith(title + ' (') || h.s.startsWith(title + ' · '); continue; } if (on && !h.bold) out.push(r); } return out; }
const numOf = (s) => Number(/-?[\d.]+/.exec(s)[0]);

function make(l, paper, full, { a = base, st = state, second = false, check = true } = {}) {
  const t = say(l); const an = second ? { ...a, secondOrder: true } : a, r = AN.analyse(st, an), steel = check ? FD.checkFrame(r.frame.model, r.sol, an.design) : null; if (!r.sol.ok) throw Error(JSON.stringify(r.sol.error));
  const host = { el: () => null, t, cls: {}, version: () => 1, analysis: () => an, analyse: () => r, member: (id) => { const m = st.members.find((q) => q.id === id); return m ? { ...m, label: m.name } : null; }, selection: () => [], print() {}, rerender() {}, hide() {}, show: () => ({}), fileName: () => 'f', program: 'DetailCraft dev', fileVersion: 46, design: true, download: (name, bytes) => { got = { name, bytes }; return true; } }; let got = null;
  return { t, r, steel, an, host, get got() { return got; }, full, paper };
}
/** Through the panel's own buttons. */
async function press(l, paper, full, o = {}) {
  const M = make(l, paper, full, o), ui = {}; M.host.el = (tag, props, ...kids) => { for (const [k, v] of Object.entries(props || {})) if (/^data-fa-(review|pdf|csv)/.test(k)) ui[k] = props; return { tag, kids }; };
  const p = FP.framePanel(M.host); if (o.check === false) p.run(); else p.runDesign(); p.panel(); ui['data-fa-review-kind'].onchange({ target: { value: full ? 'full' : 'short' } }); ui['data-fa-review-paper'].onchange({ target: { value: paper } }); await ui['data-fa-review-pdf'].onclick(); const got = M.got; await ui['data-fa-pdf'].onclick(); return { ...M, t: M.t, got, old: M.got, R: readBack(got.bytes) };
}
const NO = /\b(approv\w*|complies|compliant|aprob\w*|cumple\w*|passes|pasa la|homologad\w*|v[aá]lid[ao]s?)\b/i;
function layout(R, what) {   // nothing over anything, nothing off the page
  const wide = (w) => (PDF.printedWidth || PDF.textWidth)(w.s, w.size, w.bold); let over = [], off = [];
  for (const w of R.words) if (w.x < 10 || w.x + wide(w) > R.W - 10 || w.y < 8 || w.y > R.H - 8) off.push(w.s);
  const pages = new Map(); for (const w of R.words) { if (!pages.has(w.page)) pages.set(w.page, []); pages.get(w.page).push(w); }
  for (const l of pages.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j]; if (a.x < b.x + wide(b) - 0.2 && b.x < a.x + wide(a) - 0.2 && a.y < b.y + b.size * 0.7 && b.y < a.y + a.size * 0.7) over.push(a.s + ' / ' + b.s); }
  // the picture (its lines are the only ones that do not lie flat) has a band of its own: no word but its names in it
  for (const [p, ls] of R.lines) { const lo = Math.min(...ls.flatMap((q) => [q[1], q[3]])), hi = Math.max(...ls.flatMap((q) => [q[1], q[3]])); for (const w of pages.get(p)) if (Math.abs(w.size - 2.2) > 0.05 && w.y < hi + 0.3 && w.y + w.size * 0.7 > lo - 0.3) over.push(`the picture (${lo.toFixed(1)} to ${hi.toFixed(1)}) / ${w.s} (${w.y.toFixed(1)})`); }
  eq([over.slice(0, 3), off.slice(0, 3)], [[], []], what + ': nothing over anything, nothing off the page');
}
for (const [l, paper, full] of [['en', 'a4', false], ['es-MX', 'a4', false], ['es-MX', 'letter', false], ['es-ES', 'a4', false], ['es-MX', 'letter', true]]) {
  const M = await press(l, paper, full), { R, t } = M, what = `${l} ${paper} ${full ? 'full' : 'short'}`, model = M.r.frame.model, all = R.words.map((w) => w.s).join('\n'), flat = R.words.map((w) => w.s).join(' ');
  if (OUT) fs.writeFileSync(path.join(OUT, `${l}-${paper}-${full ? 'full' : 'short'}.pdf`), M.got.bytes);
  eq([Math.round(R.W), Math.round(R.H)], paper === 'a4' ? [297, 210] : [279, 216], what + ': the paper'); if (!full) ok(R.pages < 12, what + ': under 12 pages: ' + R.pages); layout(R, what); ok(!/\?\?|\{\w+\}|undefined|NaN/.test(flat), what + ': no word missing ' + (/.{20}(\?\?|\{\w+\}|undefined|NaN).{20}/.exec(flat)?.[0] || ''));
  ok(!NO.test(flat), what + ': no word that approves: ' + (new RegExp('.{0,40}' + NO.source + '.{0,30}', 'i').exec(flat)?.[0] || '')); for (let p = 1; p <= R.pages; p++) ok(R.words.some((w) => w.page === p && w.s === t('frame.short.closing')), what + ': the closing line on page ' + p);
  // joints: id and three coordinates on one row
  const J = under(R, t('frame.short.joints')).map((r) => r.w.map((w) => w.s)); for (const q of model.nodes) ok(J.some((r) => r[0] === q.id && +r[1] === q.x && +r[2] === q.y && +r[3] === q.z), what + ': joint ' + q.id); ok(J.filter((r) => /^n/.test(r[0]) && r[4] && t('frame.short.pinned-z').startsWith(r[4]) && !/^[CBSR]-/.test(r[4])).length === 12, what + ': twelve supports');
  // members: name, section, joints, length
  const B = under(R, t('frame.short.members')); for (const m of X) { const L = Math.hypot(...m.end.map((v, k) => v - m.start[k])), P = (p) => model.nodes.find((q) => Math.hypot(q.x - p[0], q.y - p[1], q.z - p[2]) < 1).id; ok(B.some((r) => { const s = r.w.map((w) => w.s); return s[0] === m.name && s.some((v) => v.toLowerCase() === m.profile.toLowerCase()) && s.includes(P(m.start) + ' – ' + P(m.end)) && s.some((v) => Math.abs(Number(v) - L) < 0.1); }), what + ': member ' + m.name); }
  // loads: each typed one, with its value, its place and its direction
  const sums = {}; for (const c of cases) {
    const T = under(R, t('frame.short.loads', { name: c.name, kind: t('frame.kind.' + c.kind) })).map((r) => r.w.map((w) => w.s)), down = t('frame.ui.dir-down'), sum = [0, 0, 0], name = (id) => X.find((m) => m.id === id)?.name || id, len = (s) => { const m = X.find((q) => q.name === s); return Math.hypot(...m.end.map((v, k) => v - m.start[k])); };
    for (const q of c.loads) {
      if (q.type === 'udl' && !q.w2) ok(T.some((r) => r[0] === name(q.member) && r[2] === Number(Math.abs(q.w).toFixed(4)) + ' kN/m' && (q.dir !== 'Z' || r[1] === down)), what + ': ' + JSON.stringify(q)); if (q.type === 'point') ok(T.some((r) => r[0] === name(q.member) && r[2] === -q.P / 1000 + ' kN' && r[3].includes(String(q.a)) && (q.member !== 'gone' || r[3].includes(t('frame.short.not-applied').split(' ')[0]))), what + ': ' + JSON.stringify(q));
      if (q.type === 'node') q.F.forEach((v, k) => v && ok(T.some((r) => r[2] === v / (k < 3 ? 1000 : 1e6) + (k < 3 ? ' kN' : ' kN·m') && r[3] === '(' + q.at.join(', ') + ')'), what + ': ' + JSON.stringify(q)));
    }
    // added up from the text alone
    for (const r of T) {
      if (r[0] === t('frame.short.own')) { sum[2] -= numOf(r[2]); continue; } if (/^· /.test(r[0]) || (r[3] || '').includes(t('frame.short.not-applied').split(' ')[0]) || !r[2]) continue; const two = /([\d.]+) \D+ ([\d.]+) kN\/m/.exec(r[2]), v = two ? (+two[1] + +two[2]) / 2 : numOf(r[2]), per = / kN\/m$/.test(r[2]) ? (r[3] === t('frame.short.whole') ? len(r[0]) : r[3].split(' – ').map(Number).reduce((a, b) => b - a)) / 1000 : 1;
      if (/kN·m$/.test(r[2])) continue; const F = v * per; if (r[1] === down) sum[2] -= F; else if (r[1] === t('frame.ui.dir-gx')) sum[0] += F; else if (r[1] === t('frame.ui.dir-lz')) sum[0] += F; else ok(false, what + ': a direction nobody expects: ' + r[1]);
    }
    const row = under(R, t('frame.short.balance')).map((r) => r.w.map((w) => w.s)).find((r) => r[0] === c.name), top = Math.max(...sum.map(Math.abs)); ok(row && row.at(-1) === t('frame.short.agree'), what + ': ' + c.name + ' agrees'); [0, 1, 2].forEach((k) => { ok(Math.abs(+row[1 + k] - sum[k]) <= 1e-3 * top, `${what}: ${c.name} loads ${k}: ${row[1 + k]} for ${sum[k]} read in the list`); ok(Math.abs(+row[4 + k] + sum[k]) <= 1e-3 * top, `${what}: ${c.name} reactions ${k}: ${row[4 + k]} for ${-sum[k]}`); }); sums[c.id] = sum;
  }
  // combinations, with factors; the envelope of the reactions against the solution
  const K = under(R, t('frame.rep.combos')), ks = K.map((r) => r.w.map((w) => w.s)); model.combos.forEach((c, i) => ok(ks.some((r) => r[0] === 'K' + (i + 1)), what + ': combination ' + c.name)); const kText = K.flatMap((r) => r.w.map((w) => w.s)).join(' '); ok(kText.includes('1.2 × Dead') && kText.includes('1.6 × Live') && kText.includes('ASCE 7-16'), what + ': factors and clause');
  const E = under(R, t('frame.short.reactions', { of: t('frame.short.for-strength') })).map((r) => r.w.map((w) => w.s)), s0 = model.supports[0], i0 = M.r.sol.prep.idx.get(s0.node), Fz = model.combos.map((c, i) => [M.r.sol.results['combo:' + c.id].reactions[6 * i0 + 2] / 1000, i]).filter(([, i]) => model.combos[i].limit === 'strength').sort((a, b) => b[0] - a[0])[0], first = E.find((r) => r[0] === s0.node); ok(first && first.includes(Fz[0].toFixed(2) + ' K' + (Fz[1] + 1)), `${what}: the largest push at ${s0.node}: ${Fz} in ${first}`); eq(E.length, 24, what + ': two rows for each support');
  ok(flat.includes(t('frame.short.used')) && flat.includes(t('frame.box.head')) && flat.includes(t('frame.assume.h')) && flat.includes('DetailCraft dev') && flat.includes(t('frame.des.why.sway').split(':')[0]), what + ': the rest of it');
  const pic = R.words.filter((w) => w.page <= 3).map((w) => w.s); for (const m of X) ok(pic.includes(m.name) || new RegExp('[ :]' + m.name + '[,.]').test(all.replaceAll('\n', ' ')), what + ': ' + m.name + ' in the picture');
  if (full) ok(under(R, t('frame.rep.forces', { set: 'Dead' })).length >= 70, what + ': the forces of every member');
}
{ // a frame that hardly stands: how far it goes is told
  const M = await press('en', 'a4', false, { a: { ...base, beamEnds: 'pinned' } }), s = M.R.words.map((w) => w.s).join(' '); ok(/moves \d+\.\d+ mm/.test(s), 'it moves metres, and that is said'); layout(M.R, 'the loose one');
}
{ // the report of before: byte for byte what the older call gives, and the new one is another file
  const M = await press('en', 'a4', false), one = readBack(M.old.bytes); ok(M.old.name === 'f-analysis.pdf' && M.got.name === 'f-analysis-short.pdf' && !one.words.some((w) => w.s === M.t('frame.short.closing')) && one.words.some((w) => w.s === M.t('frame.ui.report-title')), 'the report of before stays');
}
{ // two members with one name; none checked; a mast; odd supports
  const st = { ...state, members: [{ ...X[0], id: 'k1', name: 'COL' }, { ...X[1], id: 'k2', name: 'COL' }, mem('V', 'beam', 'W16x26', [0, 0, 7400], [0, 6000, 7400])] }, a = AN.cleanAnalysis({ ...AN.ANALYSIS_DEFAULTS((k) => k), supports: [{ at: [0, 0, 0], fix: [true, true, false, false, false, true], k: [0, 0, 25000, 0, 0, 0] }], cases: [{ id: 'D', name: 'D', kind: 'dead', selfWeight: 0, loads: [{ type: 'point', member: 'k2', dir: 'Z', P: -5000, a: 7400 }] }], combos: [] });
  const M = await press('en', 'letter', false, { st, a, check: false }), s = M.R.words.map((w) => w.s).join(' '); ok(s.includes('COL (k1)') && s.includes('COL (k2)'), 'two with one name are told apart'); ok(s.includes('spring Z 25 kN/mm') && s.includes('held in: X, Y, turn about Z'), 'a spring and what is held'); ok(s.includes('There are no combinations.') && s.includes('was not checked in this run') && s.includes('Members that bend most') === (M.R.words.some((w) => /^L\//.test(w.s))), 'what there is not is said'); layout(M.R, 'the odd one');
  const wrong = structuredClone({ results: { 'case:D': { name: 'D', kind: 'case', applied: [0, 0, -1e5], reacted: [0, 0, 9.98e4] } } }); ok(/DIFFER by 0\.2 kN/.test(RS.balanceTable(wrong, M.t).rows[0].at(-1)), 'loads and reactions that differ are told');
}
{ // a building of 526 members, and one with long names: more names than the picture has room for. It stays under its title and over the list of them, and every name is somewhere
  const tower = (nx, ny, nf, name = (q) => q) => { const X = [], ids = { C: 0, V: 0 }, put = (k, type, profile, a, b) => X.push({ ...mem(k + '-' + ++ids[k], type, profile, a, b), name: name(k + '-' + ids[k]) }), x = (i) => i * 6000, z = (k) => k * 3500; for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) for (let k = 0; k < nf; k++) put('C', 'column', 'W12x50', [x(i), x(j), z(k)], [x(i), x(j), z(k + 1)]); for (let k = 1; k <= nf; k++) { for (let i = 0; i < nx; i++) for (let j = 0; j <= ny; j++) if (X.length < 526) put('V', 'beam', 'W16x26', [x(i), x(j), z(k)], [x(i + 1), x(j), z(k)]); for (let i = 0; i <= nx; i++) for (let j = 0; j < ny; j++) if (X.length < 526) put('V', 'beam', 'W14x22', [x(i), x(j), z(k)], [x(i), x(j + 1), z(k)]); } return X; };
  const long = (q) => q + ' marco del eje norte de la nave de pruebas'; for (const [what, X2, l, paper] of [['526 members', tower(10, 5, 4), 'es-MX', 'a4'], ['526 members, letter', tower(10, 5, 4), 'es-MX', 'letter'], ['60 long names', tower(3, 2, 2, long), 'es-MX', 'a4'], ['38 long names', tower(2, 1, 2, long), 'es-MX', 'letter'], ['7 long names', tower(1, 1, 1, long), 'en', 'a4']]) {
    const M = await press(l, paper, false, { st: { ...state, members: X2 }, a: AN.cleanAnalysis({ ...base, beamEnds: 'rigid', cases: [{ id: 'D', name: 'D', kind: 'dead', selfWeight: 1, loads: [] }], combos: [{ id: 'U', name: 'U', limit: 'strength', factors: [{ case: 'D', f: 1.4 }] }] }) }); layout(M.R, what); if (OUT) fs.writeFileSync(path.join(OUT, what.replace(/\W+/g, '-') + '.pdf'), M.got.bytes);
    const at = M.R.words.filter((w) => w.page <= 4).map((w) => w.s).join(' '), gone = X2.filter((m) => !at.includes(m.name)); eq(gone.map((m) => m.name).slice(0, 3), [], what + ': each name is in the picture or under it');
  }
}
{ // names with letters this font does not have, or wide ones: they are measured as they are printed
  const cs = ['Ω/Δ 0', 'Ω/Δ 3', 'ÑÑÑÑÑÑÑÑÑÑÑÑÑÑÑÑÑÑÑÑÑÑÑÑ ÁÁÁÁÁÁÁÁÁÁÁÁ —— …………', '≤≥√φ '.repeat(6)].map((name, i) => ({ id: 'X' + i, name, kind: ['dead', 'live', 'roof', 'wind'][i], selfWeight: 0, loads: [{ type: 'udl', member: 'b1', dir: 'Z', w: -(2 + i) }] })), a = AN.cleanAnalysis({ ...base, cases: cs, combos: GC.generateCombos('asce-aisc', cs.map(({ id, name, kind }) => ({ id, name, kind }))).combos });
  const st = { ...state, name: 'ΩÑ una obra de nombre muy largo '.repeat(8), members: X.map((m, i) => (i % 9 ? m : { ...m, name: 'Ωφ≤' + 'Ñ'.repeat(12) + i })) }; for (const full of [false, true]) { const M = await press('es-MX', 'letter', full, { st, a }); layout(M.R, 'letters of other alphabets, ' + (full ? 'full' : 'short')); }
  near(PDF.printedWidth('Omega/D 0', 10), PDF.printedWidth('Ω/Δ 0', 10), 'spelled out'); near(PDF.printedWidth('Ñandú · 3', 10), (722 + 556 + 556 + 556 + 556 + 278 + 278 + 278 + 556) / 100, 'the widths of the font'); near(PDF.textWidth('Ω', 10), 5.56, 'the report of before measures as it did');
}
{ // a long cell is cut into rows, never lost, and columns of words share the page
  const long = Array.from({ length: 1500 }, (_, i) => 'M' + i), q = PDF.reportPdf([{ title: 'T', head: ['A', 'B', 'C'], numeric: [2], rows: [[long.join(', '), 'w'.repeat(300), '12.5']] }], { title: 'x', fit: true, continued: '(more)' }), R = readBack(q.bytes), s = R.words.map((w) => w.s).join(' '); ok(long.every((m) => new RegExp(m + '\\b').test(s)), 'every name is there'); layout(R, 'a long row'); void FS;
}
console.log(bad ? `${bad} of ${n} failed` : `ok, ${n} checks`); process.exit(bad ? 1 : 0);
