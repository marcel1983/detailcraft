#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-bar9-joint-ties.mjs — the ties of a column in its joints with beams (rc.settings.jointTies, app/rc/joint-ties.js). Heights, distances and overlaps are measured from the drawn bars and
 * the sizes of the beams, not taken from what the program says of them.
 * By hand (ACI 318-19 15.3.1.3 and 15.3.1.4): beam 600 deep under a column's top at 3000, first tie 50 off: from 2350 to 3050 is 700; at 200 at the most that is 4 steps of 175, 3 ties inside. Beams 600 and 400: two at
 * least over 2600. Beam 300: 2650 to 3050 is 400: one tie would do for the 200, two are asked for: 133.3.
 * Run: node tests/bin/test-detailcraft-bar9-joint-ties.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), HERE = fs.existsSync(path.join(REPO, '..', 'server')) ? path.join(REPO, '..') : path.join(REPO, '..', '..');
const load = (f) => import(pathToFileURL(path.join(HERE, 'app', f)).href), strings = (l) => JSON.parse(fs.readFileSync(path.join(HERE, 'app/lang', l + '.json'), 'utf8'));
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; if (fail < 40) console.log('  FAIL ' + m + (x === undefined ? '' : ': ' + JSON.stringify(x))); } return !!c; }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a), near = (a, b, m, e = 0.06) => ok(Math.abs(a - b) <= e, m, [a, b]);
const I = await load('i18n.js'), say = (l) => I.init({ strings: { ...strings('en'), ...strings(l) } }); say('en');
const Md = await load('model.js'), Rd = await load('rc-detail.js'), Co = await load('rc-cols.js'), B2 = await load('bars2.js'), Sh = await load('rc/sheets.js'), Pa = await load('paper.js'), Pdf = await load('pdf.js'), Cw = await load('central-words.js');
const DB = (n) => Rd.barOf(n).db, PUT = { fit: 'x', fitGap: 5, jointTies: 'put' }, OPEN = { ...PUT, jointTies: 'open' };
const col = (o = {}) => ({ kind: 'column', x: 0, y: 0, z0: 0, z1: 3000, w: 400, d: 400, ...o }), bx = (h, o = {}) => ({ kind: 'beam', a: [-3000, 0, 3000], b: [3000, 0, 3000], w: 300, h, ...o }), by = (h, o = {}) => ({ kind: 'beam', a: [0, -3000, 3000], b: [0, 3000, 3000], w: 300, h, ...o });
const strong = { w: 320, stir: { bar: '#3', s: 200 }, top: { bar: '#8', n: 3 }, bot: { bar: '#8', n: 3 } };
const made = (els, set = PUT) => { const m = new Md.Model(Md.emptyState('t')); m.change('x', (tx) => { tx.setRcSettings(set); for (const e of els) tx.addRc(e); return true; }); const rb = Rd.rcBuild(m.state); return { m, rb, c: rb.items[0], beams: rb.items.filter((i) => i.el.kind === 'beam') }; };
const levels = (it) => it.res.groups.filter((g) => g.role === 'tie').flatMap((g) => g.polys.map((p) => p[1][2])).sort((a, b) => a - b), within = (l, a, b) => l.filter((z) => z > a && z < b), code = (it, re) => it.checks.filter((c) => re.test(c.code)).map((c) => c.code), one = (it, k) => it.checks.find((c) => c.code === k);
/** Where the level parts of the bars of beams lie. */
const rows = (beams) => beams.flatMap((b) => b.res.groups.filter((g) => g.role !== 'stir').flatMap((g) => g.polys.flatMap((p) => p.slice(1).filter((q, i) => Math.abs(q[2] - p[i][2]) < 1).map((q) => [q[2] - DB(g.bar) / 2, q[2] + DB(g.bar) / 2]))));

// ---- the examples
{
  const a = made([col(), bx(600)]), z = levels(a.c), J = within(z, 2400, 3000); eq(J.length, 3, '600 deep: three'); near(z.filter((v) => v < 2400).at(-1), 2350, 'the last one under the beam'); eq([2350, ...J, 3050].slice(1).map((v, i) => Math.round((v - [2350, ...J][i]) * 10) / 10), [175, 175, 175, 175], 'at 175');
  const b = made([col(), bx(600), by(400)]), K = levels(b.c); ok(within(K, 2600, 3000).length >= 2, 'two at least within the 400', K); const c = made([col(), bx(300)]); eq(within(levels(c.c), 2700, 3000).map((v) => v.toFixed(1)), ['2783.3', '2916.7'], '300 deep: two');
  eq([a, b, c].map((q) => code(q.c, /^jt/)), Array(3).fill(['jt', 'jt-n', 'jt-s', 'jt-foot', 'jt-head']), 'what is said'); ok(/not checked/.test(Rd.checkText(one(a.c, 'jt'))), 'its strength is not checked'); eq([one(b.c, 'jt-n').clause, one(b.c, 'jt-s').clause, one(a.c, 'jt').status], ['ACI 318-19 15.3.1.3', 'ACI 318-19 15.3.1.4', 'note'], 'by which clause');
}
// ---- many columns and beams: distances, layers, clear of the beams' bars, zones of each clear height
{
  let n = 0, tight = 0;
  for (const h1 of [300, 450, 600, 900]) for (const h2 of [0, 300, 500, 800]) for (const s of [100, 200, 300]) for (const inner of [0, 1]) for (const up of [0, 1]) for (const skin of [0, 2]) {
    const T = { s, ...(inner ? { inner: { k: 'rule' } } : {}) }, L = inner ? { bar: '#8', nw: 4, nd: 4 } : { bar: '#8', nw: 3, nd: 3 }, floor = 3200, tops = [floor, 2 * floor], els = [col({ z1: 2 * floor, ties: T, long: L }), ...(up ? [col({ z0: 2 * floor, z1: 3 * floor, ties: T, long: L })] : []), ...tops.flatMap((z) => [bx(h1, { a: [-3000, 0, z], b: [3000, 0, z], skin: { bar: '#4', n: skin } }), ...(h2 ? [by(h2, { a: [0, -3000, z], b: [0, 3000, z] })] : [])])];
    const { c, beams } = made(els), of = JSON.stringify([h1, h2, s, inner, up, skin]), Z = levels(c), lim = Math.min(200, s, 16 * 25.4, 48 * DB('#3')), shy = h2 ? Math.min(h1, h2) : h1, big = Math.max(h1, h2), bar = rows(beams); n++;
    for (const top of tops) {
      const j = within(Z, top - big, top), all = [...Z.filter((v) => v <= top - big).slice(-1), ...j, ...Z.filter((v) => v >= top).slice(0, 1)]; ok(all.slice(1).every((v, i) => v - all[i] <= lim + 1e-6), of + ': no more than ' + lim, all); ok(within(Z, top - shy, top).length >= 2, of + ': two in the shallowest'); near(all[0], top - big - 50, of + ': the last below');
      if (!code(c, /^jt-tight/).length) ok(j.every((z) => bar.every(([p, q]) => z + DB('#3') / 2 <= p + 0.01 || z - DB('#3') / 2 >= q - 0.01)), of + ': clear of the bars of the beams', [j, bar]); else tight++;
    }
    ok(Z.slice(1).every((v, i) => v - Z[i] > DB('#3') * 2), of + ': none on another'); ok(Z[0] === 50 && Z.every((z) => z > 0 && z < 2 * floor), of + ': in the column'); near(Z.find((v) => v > floor), floor + 50, of + ': the first over the floor');
  }
  ok(n === 384 && tight < 50, 'all of them', [n, tight]);
}
// ---- without ties: only where the project says so and beams hold all four sides
{
  const g = made([col(), bx(600, strong), by(600, strong)], OPEN), z = levels(g.c); eq([within(z, 2400, 3000).length, code(g.c, /^jt/)], [0, ['jt-left', 'jt-top', 'jt-foot']], 'held on four sides: none'); near(2440 - z.at(-1), 75, 'the last one 75 under the lowest bars'); ok(/states/.test(Rd.checkText(one(g.c, 'jt-left'))), 'who says so');
  eq(within(levels(made([col(), bx(600, strong), by(600, strong)]).c), 2400, 3000).length, 3, 'without that statement: ties'); const why = (els, k) => { const q = made(els, OPEN); eq([within(levels(q.c), 2400, 3000).length >= 2, code(q.c, /^jt-why/)], [true, ['jt-why-' + k]], k); };
  why([col(), bx(600, strong)], 'side'); why([col(), bx(600, strong), by(600, { ...strong, b: [0, 0, 3000] })], 'side'); why([col(), bx(600, strong), by(600, { ...strong, w: 290 })], 'wide'); why([col(), bx(600, strong), by(500, strong)], 'deep'); why([col(), bx(600, strong), by(600, { ...strong, b: [0, 700, 3000] })], 'end');
  why([col(), bx(600, strong), by(600, { ...strong, b: [0, 0, 3000] }), by(600, { ...strong, a: [0, 0, 3000] })], 'thru'); why([col(), bx(600, strong), by(600, { ...strong, stir: { bar: '#3', s: 300 } })], 'stir'); why([col(), bx(600, strong), by(600, { ...strong, top: { bar: '#5', n: 2 } })], 'stir'); why([col({ rot: 10 }), bx(600, strong), by(600, strong)], 'turned');
  const e = made([col(), bx(600, strong), by(600, strong)], { ...OPEN, code: 'ec2' }); ok(within(levels(e.c), 2400, 3000).length === 3 && code(e.c, /^jt-ec/).length === 1, 'Eurocode 2: the exception is of ACI');
}
// ---- as before where nobody asks or nothing meets the column; with bars that bend; the record; what would change; the sheet
{
  const same = (a, b, m) => eq(JSON.stringify(a.c.res.groups), JSON.stringify(b.c.res.groups), m); same(made([col()]), made([col()], {}), 'no beam: the ties it had'); same(made([col(), bx(600, { a: [-3000, 900, 3000], b: [3000, 900, 3000] })]), made([col()], {}), 'a beam beside it'); same(made([col({ z1: 2700 }), bx(600)]), made([col({ z1: 2700 })], {}), 'a column that ends inside the beam');
  const k = made([col(), col({ z0: 3000, z1: 6000, w: 300, d: 300 }), bx(600)], { ...PUT, crank: 50 }), Z = levels(k.c); ok(within(Z, 2400, 3000).length >= 3 && code(k.c, /^crank/).includes('crank') && [2373.3, 2950].every((b) => Math.min(...Z.map((z) => Math.abs(z - b))) <= 150), 'bars that bend inside the joint', Z);
  const J = JSON.parse(k.m.toJSON()); eq([J.version, J.rc.settings.jointTies], [45, 'put'], 'version 45'); const o = new Md.Model(); o.load(k.m.toJSON()); eq(JSON.stringify(o.state.rc), JSON.stringify(k.m.state.rc), 'read as written'); for (const v of ['PUT', '', 1, true, {}, ['put'], '<b>', '__proto__']) { const q = structuredClone(J); q.rc.settings.jointTies = v; const r = Rd.cleanRc(q.rc); ok(r.settings.jointTies === undefined && r.warnings.some((w) => /joints with beams/.test(w)), 'not taken: ' + JSON.stringify(v), r.warnings); }
  const s = made([col(), bx(600)], { fit: 'x', fitGap: 5 }).m.state, c = Co.colsChange(s, Co.colsNext(s, { jointTies: 'put' })), w = Co.colsWords(c, new Map()); eq([c.list.length, c.list[0].kind, /ties in the joint with .*: 3/.test(w)], [1, 'column', true], 'said first'); eq(Co.colsWords(Co.colsChange(s, Co.colsNext(s, { jointTies: null })), new Map()), '', 'nothing to ask'); ok(/joints with beams/.test(B2.withoutBars2(made([col(), bx(600)], { jointTies: 'put' }).m.state).why || ''), 'no copy for 0.10 of other columns'); eq(B2.withoutBars2(made([col()], { jointTies: 'put' }).m.state).left, ['the ties of columns in the joints with beams'], 'left out where it changes nothing');
  k.m.change('x', (tx) => { tx.setRcSettings({ jointTies: null }); return true; }); eq('jointTies' in k.m.state.rc.settings, false, 'taken back'); k.m.undo(); eq(k.m.state.rc.settings.jointTies, 'put', 'undone');
  const box = (q) => { const l = Pdf.textWidth(q.s, q.h, q.bold), a = q.align === 'center' ? -l / 2 : q.align === 'right' ? -l : 0; return q.rot ? [q.x - q.h * 0.75, q.y + a, q.x, q.y + a + l] : [q.x + a, q.y, q.x + a + l, q.y + q.h * 0.75]; };
  for (const l of ['en', 'es-MX', 'es-ES']) { say(l); ok(new Set([Cw.plainly('put', 'settings.jointTies'), Cw.plainly('open', 'settings.jointTies')]).size === 2 && !/^put$/.test(Cw.plainly('put', 'settings.jointTies')), l + ': words for who shares it', Cw.plainly('put', 'settings.jointTies'));
    for (const paper of ['A4', 'A3', 'A1']) for (const floors of [1, 2, 3]) for (const set of [PUT, { ...OPEN, crank: 50 }]) {
      const els = [col({ z1: floors * 3000 }), col({ z0: floors * 3000, z1: floors * 3000 + 3000, w: 300, d: 300 }), ...Array.from({ length: floors }, (_, i) => [bx(600, { ...strong, a: [-3000, 0, 3000 * (i + 1)], b: [3000, 0, 3000 * (i + 1)] }), by(600, { ...strong, a: [0, -3000, 3000 * (i + 1)], b: [0, 3000, 3000 * (i + 1)] })]).flat()], { rb, c: it } = made(els, { ...set, sheet: 3 });
      const sh = Sh.elementSheet({ el: it.el, res: it.res, marks: rb.schedule.byElement.get(it.el.id), notes: Rd.sheetNotes(it), n: 1, total: 1 }, { paper: Pa.paperOf(paper), textWidth: Pdf.textWidth, w: (a, v) => I.t(a, v), model: 'M', ref: 'r', date: 'd', bar: Rd.barOf, barLabel: String, shapeCode: String, scheduleDims: (a, d) => d, codeName: 'c', apart: true, clear: true }), of = [l, paper, floors, set.jointTies].join(' ');
      const T = sh.items.filter((q) => q.s), B = T.map(box), hit = []; for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) if (Math.min(B[i][2], B[j][2]) - Math.max(B[i][0], B[j][0]) > 0.2 && Math.min(B[i][3], B[j][3]) - Math.max(B[i][1], B[j][1]) > 0.2) hit.push([T[i].s, T[j].s]); eq(hit, [], of + ': no word over another'); ok(B.every((q) => q[0] > 10 && q[2] < sh.w - 10 && q[3] < sh.h - 10), of + ': on the sheet');
      const V = sh.dims.filter((d) => d.dir === 'v'), sum = (a) => a.reduce((x, y) => x + y.value, 0), H = floors * 3000, i = V.findIndex((_, k) => Math.abs(sum(V.slice(0, k + 1)) - H) <= 4); ok(i > 0, of + ': the ties add up to the height'); eq(V.slice(i + 1, i + 1 + 2 * floors).map((d) => d.value), Array.from({ length: floors }, () => [2400, 600]).flat(), of + ': clear heights and joints');
      const wants = set.jointTies === 'open' && !0 ? I.t('rc.sheet.zone.none') : null; if (wants) ok(V.filter((d) => d.label === wants).length === floors, of + ': the joints without ties say so', V.map((d) => d.label));
    } } say('en');
}
// ---- where the column ends: no tie in the cover of its top nor over the bends of its hooked bars; two at least where there is height for them, and said where there is not
{
  const R = { long: { bar: '#8', nw: 4, nd: 4 }, ties: { bar: '#3', s: 150, inner: { k: 'rule' } } }, hook = (o) => col({ top: 'hook', ...o }), cover = (c) => c.el.z1 - levels(c).at(-1) - 1.5 * DB(c.el.ties.bar), bends = (c) => Math.min(...c.res.groups.filter((g) => g.role === 'long' && g.shape === 'L').flatMap((g) => g.polys.map((p) => p.at(-1)[2] - g.rc)));
  const seen = (els, of) => { const { c } = made(els), z = levels(c); ok(cover(c) >= c.el.cover - 0.01, of + ': cover of the top', cover(c)); if (c.el.top === 'hook') ok(z.at(-1) + 1.5 * DB(c.el.ties.bar) <= bends(c) + 0.01, of + ': under the bends', [z.at(-1), bends(c)]); ok(z.slice(1).every((v, i) => v - z[i] > 2 * DB(c.el.ties.bar)), of + ': none on another', z); ok(!code(c, /^cross-top/).length, of + ': each with its crossties'); return c; };
  const a = seen([hook(R), bx(500), by(400, { w: 300 })], 'the roof column of 400 and 500'); eq(levels(a).filter((v) => v > 2500).map(Math.round), [2600, 2750, 2844], 'its ties'); eq(code(a, /^jt-(few|tight)/), [], 'they have their place'); ok(/155\.9 mm/.test(Rd.checkText(one(a, 'jt-rest'))), 'what is left over the last one', Rd.checkText(one(a, 'jt-rest')));
  seen([hook(R), bx(600), by(400)], '600 and 400'); seen([col({ ties: { bar: '#3', s: 100 }, long: { bar: '#8', nw: 3, nd: 3 } }), bx(400)], 'bars straight up'); seen([col({ top: 'stop', ...R }), bx(400)], 'bars that stop');
  seen([hook({ ...R, z1: 3040 }), bx(400)], '40 over the beam'); seen([hook({ ...R, z1: 3100 }), bx(400)], '100 over the beam'); seen([col({ ...R, z1: 3100 }), bx(400)], '100 over the beam, straight');
  // a narrower column over it leaves its edge open; one as wide covers it; one where the bars bend in too
  const E = (o, set) => { const c = made([col(R), col({ z0: 3000, z1: 6000, ...R, ...o }), bx(600), by(400)], set).c; return cover(c); }; ok(E({ w: 300, d: 300 }) >= 40 - 0.01, 'the edge round a narrower column', E({ w: 300, d: 300 })); ok(E({}) < 40, 'under a column as wide the joint goes on'); ok(E({ w: 300, d: 300 }, { ...PUT, crank: 50 }) > 0, 'bent in: under the narrower one');
  // no height for two: said, and not a pass
  const n = seen([hook({ long: { bar: '#11', nw: 4, nd: 4 }, ties: { bar: '#4', s: 150, inner: { k: 'rule' } } }), bx(300)], '#11 hooked in 300'); eq([code(n, /^jt-few/), one(n, 'jt-n').status], [['jt-few'], 'fail'], 'told'); const z0 = seen([hook(R), bx(150)], 'a beam of 150'); eq([one(z0, 'jt-n').found.value, one(z0, 'jt-n').status, code(z0, /^jt-(s|few)$/)], [0, 'fail', ['jt-few']], 'none, and no pass for their distance');
  let k = 0, short = 0; for (const top of ['hook', 'splice', 'stop']) for (const bar of ['#5', '#8']) for (const s of [100, 200]) for (const inner of [0, 1]) for (const h1 of [300, 600]) for (const h2 of [0, 400]) for (const up of [0, 40, 100]) { const c = seen([col({ top, z1: 3000 + up, long: { bar, nw: 4, nd: 4 }, ties: { bar: '#3', s, ...(inner ? { inner: { k: 'rule' } } : {}) } }), bx(h1), ...(h2 ? [by(h2)] : [])], JSON.stringify([top, bar, s, inner, h1, h2, up])); k++; if (one(c, 'jt-n').status !== 'ok' && !code(c, /^jt-few/).length) short++; } eq([k, short], [288, 0], 'all of them');
}
// ---- the sheet: uneven ties are not written as even, and their heights are on it
{
  const C = { w: 500, d: 500, long: { bar: '#8', nw: 4, nd: 4 }, ties: { bar: '#3', s: 150, inner: { k: 'rule' } } }, of = (els, set, apart = true) => { const q = made(els, { ...set, sheet: 3 }), notes = Rd.sheetNotes(q.c), sh = Sh.elementSheet({ el: q.c.el, res: q.c.res, marks: q.rb.schedule.byElement.get(q.c.el.id), notes, n: 1, total: 1 }, { paper: Pa.paperOf('A3'), textWidth: Pdf.textWidth, w: (a, v) => I.t(a, v), model: 'M', ref: 'r', date: 'd', bar: Rd.barOf, barLabel: String, shapeCode: String, scheduleDims: (a, d) => d, codeName: 'c', apart, clear: true }); return { ...q, notes, T: sh.items.filter((i) => i.s).map((i) => i.s) }; };
  const u = of([col(C), col({ z0: 3000, z1: 6000, ...C, w: 400, d: 400 }), bx(500), by(400)], { ...PUT, crank: 50 }), z = within(levels(u.c), 2500, 3000), all = [...levels(u.c).filter((v) => v < 2500).slice(-1), ...z, 3050], g = all.slice(1).map((v, i) => v - all[i]); ok(Math.max(...g) - Math.min(...g) > 10, 'an uneven joint', g);
  ok(u.T.includes(`joint: ${z.length} @≤ ${Math.round(Math.max(...g))}`), 'no more than', u.T.filter((s) => /joint/.test(s))); const note = u.notes.find((s) => /heights from the foot/.test(s)) || ''; ok(z.every((v) => note.includes(String(Math.round(v)))), 'every height is written', note); ok(z.every((v) => u.T.some((s) => /, at /.test(s) && s.includes(String(Math.round(v))))), 'and beside its mark', u.T.filter((s) => /, at/.test(s)));
  const e = of([col(), bx(600)], PUT); ok(e.T.includes('joint: 3 @175'), 'an even joint as before', e.T.filter((s) => /joint/.test(s))); ok(!e.notes.some((s) => /heights from the foot/.test(s)), 'no heights where the dimensions say it');
  // a tie more at a bend is one of its joint
  let put = 0; for (const h of [400, 500, 600]) for (const s of [150, 200, 300]) for (const top of [20, 50, 120, 200]) { const { c } = made([col({ ties: { bar: '#3', s } }), col({ z0: 3000, z1: 6000, w: 300, d: 300 }), bx(h)], { ...PUT, crank: top }), R = c.res.info.runs, mine = [...R.parts, ...R.joints].flatMap((p) => p.zs).sort((a, b) => a - b); eq(mine, levels(c), 'every tie is of a joint or a clear height'); put++; } eq(put, 36, 'all of them');
}
console.log(`bar9-joint-ties: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
