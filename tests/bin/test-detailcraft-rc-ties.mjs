#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-rc-ties.mjs — closed ties and stirrups with 135° hooks: cut length, sides, hooks round the corner bar, tails, list,
 * sheets, words for lists made before, and IFC out and in. The lengths expected are worked out by hand in the comments, from the sizes of
 * ACI 318-19 Table 25.3.2 and BS 8666:2020 written here, not from the program. Invented examples only.
 *   node bin/test-detailcraft-rc-ties.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
let pass = 0, fail = 0;
const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + x)); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const B = await load('rc/bars.js'), E = await load('rc/elements.js'), L = await load('rc/loose.js'), R = await load('rebar.js'), Sh = await load('rc/sheets.js');
const Rd = await load('rc-detail.js'), Ti = await load('rc-ties.js'), Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js');
const made = (raw, set = {}) => { const s = E.cleanSettings(set), c = E.cleanElement(raw, R.BARS); if (!c.ok) throw new Error(JSON.stringify(c)); const ctx = { bars: R.BARS, settings: s, elements: [], footings: [] }, res = E.elementBars(c.element, ctx); return { el: c.element, res, checks: E.checkElement(c.element, res, ctx) }; };
const column = (bar, hook = 135, size = 400) => ({ id: 'c', kind: 'column', x: 0, y: 0, z0: 0, z1: 3000, w: size, d: size, cover: 40, long: { bar: '#8', nw: 3, nd: 3 }, ties: { bar, hook, s: 300, ends: { len: 600, s: 150 }, first: 50 } });
const tieOf = (r) => r.res.groups.find((g) => g.role === 'tie' || g.role === 'stir');

// By hand, a tie w x h between centre lines, bend radius r on the centre line, straight tail t:
//   four straight sides 2(w + h) − 8r, three bends of 90° (3 · π/2 · r), two of 135° (2 · 3π/4 · r), two tails 2t.
// 320 x 320 outside (column 400, cover 40):
//   #3: db 9.525, D 4db, r 23.81, t 75     w 310.48: 1241.9 − 190.5 + 112.2 + 112.2 + 150   = 1425.8
//   #4: db 12.7,  D 4db, r 31.75, t 76.2   w 307.30: 1229.2 − 254.0 + 149.6 + 149.6 + 152.4 = 1426.8
//   #5: db 15.875,D 4db, r 39.69, t 95.25  w 304.13: 1216.5 − 317.5 + 187.0 + 187.0 + 190.5 = 1463.6
//   #6: db 19.05, D 6db, r 66.68, t 114.3  w 300.95: 1203.8 − 533.4 + 314.2 + 314.2 + 228.6 = 1527.4
//   H8: r 16 + 4 = 20, t 75                w 312:    1248 − 160 + 94.2 + 94.2 + 150         = 1426.5
//   H10: r 20 + 5 = 25, t 75               w 310:    1240 − 200 + 117.8 + 117.8 + 150       = 1425.6;  EN 1992 tail 10 · 10 = 100: 1475.6
//   H16: r 32 + 8 = 40, t 96               w 304:    1216 − 320 + 188.5 + 188.5 + 192       = 1465.0
for (const [bar, want, set] of [['#3', 1425.8], ['#4', 1426.8], ['#5', 1463.6], ['#6', 1527.4], ['H8', 1426.5], ['H10', 1425.6], ['H16', 1465.0], ['H10', 1475.6, { code: 'ec2' }]]) {
  const r = made(column(bar), set), g = tieOf(r), pts = g.polys[0], rc = g.rc, db = R.BARS.get(bar).db, tail = B.hookTail(R.BARS.get(bar), 135, set?.code || 'aci').value, m = bar + (set ? ' EN' : '');
  near(g.length, want, 0.7, m + ': cut length');
  near(g.dims.A, 320, 0.1, m + ': outside width'); near(g.dims.B, 320, 0.1, m + ': outside height'); near(g.dims.C, tail, 0.1, m + ': tail in the list');
  const line = B.tessellate(pts, rc, 48), xs = line.map((p) => p[0]), ys = line.map((p) => p[1]);
  near(Math.min(...xs) - db / 2, -160, 0.05, m + ': left side on the outside size'); near(Math.max(...xs) + db / 2, 160, 0.05, m + ': right side'); near(Math.min(...ys) - db / 2, -160, 0.05, m + ': low side'); near(Math.max(...ys) + db / 2, 160, 0.05, m + ': high side, hooks and all');
  const segs = B.segments(pts, rc), arcs = segs.filter((s) => s.k === 'A'), ends = [segs[0], segs[segs.length - 1]];
  ok(arcs.length === 5 && segs.every((s) => s.k !== 'L' || Math.hypot(...s.a.map((v, i) => v - s.b[i])) > 5), m + ': five bends, no side turned back on itself');
  near(arcs.reduce((s, a) => s + a.angle, 0) * 180 / Math.PI, 3 * 90 + 2 * 135, 0.5, m + ': turns 540° in all');
  for (const e of ends) near(Math.hypot(...e.a.map((v, i) => v - e.b[i])), tail, 0.1, m + ': the straight tail after the bend');
  near(Math.hypot(arcs[0].c[0] - arcs[4].c[0], arcs[0].c[1] - arcs[4].c[1]), 0, 0.2, m + ': both hooks round one centre');
  // the bar in that corner, seated in the bend: nothing of the tie runs through it
  const D = 2 * rc - db, c = arcs[0].c, least = Math.min(...line.flatMap((p, i) => (i ? [0, 0.25, 0.5, 0.75, 1].map((f) => Math.hypot(...[0, 1].map((k) => line[i - 1][k] + (p[k] - line[i - 1][k]) * f - c[k]))) : [])));
  near(least, D / 2 + db / 2, 0.2, m + ': the tie hugs a bar as thick as its bend');
  ok(L.classify(pts) === 'T' && L.classify(pts.slice().reverse()) === 'T' && B.hookMissing('T', pts, rc) === 0 && B.hookMissing('T', pts.slice().reverse(), rc) === 0, m + ': read back as a whole tie');
}

// a stirrup of #4, 220 x 520 outside: 2 · (207.3 + 507.3) = 1429.2; − 254 + 299.2 + 152.4 = 1626.8
{
  const beam = (hook, w = 300) => made({ id: 'b', kind: 'beam', a: [0, 0, 0], b: [5000, 3000, 400], w, h: 600, cover: 40, stir: { bar: '#4', hook, s: 250, ends: { len: 1000, s: 125 }, first: 50 } });
  const g = tieOf(beam(135)); near(g.length, 1626.8, 0.7, 'a stirrup in a sloping, turned beam'); near(g.dims.A, 220, 0.1, 'its width'); near(g.dims.B, 520, 0.1, 'its height');
  near(tieOf(beam(90)).length, 1577, 0.7, 'the 90° stirrup is as before');   // worked out in test-detailcraft-audit2-rc.mjs
  // room for the tails: from the inner face, r + (r + t + db/2)/√2 − db/2 = 31.75 + 114.3/1.4142 − 6.35 = 106.2; inside a 200 beam 200 − 80 − 25.4 = 94.6
  const c = beam(135, 200).checks.find((x) => x.code === 'tie-room');
  ok(c && c.status === 'fail', 'tails that do not fit are told'); if (c) { near(c.vars.need, 106.2, 0.2, 'how far they reach'); near(c.vars.room, 94.6, 0.1, 'the room there is'); ok(/106\.2 mm.*94\.6 mm/.test(Rd.checkText(c)), 'in words', Rd.checkText(c)); }
  ok(![beam(135), beam(90, 200)].some((r) => r.checks.some((x) => x.code === 'tie-room')), 'and nothing when they do, or with 90° hooks');
}

// what lists before were short of on a short side: 220 x 584 outside in #6 (rc 66.68, w 200.95, h 564.95): 2√2 · rc = 188.6 is 94.3 on the high side;
// on the low one |200.95 − 2 rc| − |200.95 − 3.4142 rc| = 67.6 − 26.7 = 40.9: 135 in all
{
  const e = made({ ...column('#6'), w: 300, d: 664 }), g = tieOf(e); near(B.earlierShort(g.polys[0], g.rc), 135.2, 0.3, 'a tie with a short side was short by less');
  near(g.length - (() => { const w = 200.95, h = 564.95, rc = 66.675; return 2 * 114.3 + (3 + 3) / 2 * Math.PI * rc + Math.abs(w - 3.41421 * rc) + (w - 2 * rc) + (h - 2 * rc) + (h - 3.41421 * rc); })(), 135.2, 0.3, 'against the length listed then');
}
// a side shorter than two bends: no tie can be bent so, and the checks, the list and the export say it, for hooks of 90° too. #6: 2 · 66.68 + 19.05 = 152.4
{
  const beam = (w, bar, hook, cover = 40) => ({ id: 'b', kind: 'beam', a: [0, 0, 0], b: [4000, 0, 0], w, h: 400, cover, stir: { bar, hook, s: 250, ends: { len: 1000, s: 125 }, first: 50 } });
  for (const [w, bar, hook, cover, room, need] of [[200, '#6', 135, 40, 120, 152.4], [200, '#6', 90, 40, 120, 152.4], [100, '#4', 135, 40, 20, 76.2], [100, '#3', 135, 60, 0, 57.15]]) {
    const c = made(beam(w, bar, hook, cover)).checks.filter((x) => x.code === 'tie-bend' || x.code === 'tie-room'), m = `${bar} in ${w}, ${hook}°`;
    ok(c.length === 1 && c[0].code === 'tie-bend', m + ': one check, that it cannot be bent', c.map((x) => x.code).join()); if (c[0]) { near(c[0].vars.room, room, 0.1, m + ': the side'); near(c[0].vars.need, need, 0.1, m + ': its bends'); ok(!/-\d|\{/.test(Rd.checkText(c[0])), m + ': no negative room', Rd.checkText(c[0])); }
    const rb = Rd.rcBuild({ rc: Rd.cleanRc({ elements: [beam(w, bar, hook, cover)], loose: [] }), footings: [] }); ok(Ti.unbendable(rb).includes(`(${bar})`) && Ti.tieNotes(rb).includes(Ti.unbendable(rb)), m + ': told by the list');
  }
  ok(!made(beam(200, '#4', 90)).checks.some((x) => x.code === 'tie-bend') && !Ti.unbendable(null), 'and not where it can');
}

// 3 m: 50 to 2950, 600 at each end by 150 (5 ties each), 1700 between in 6 steps of 283 (5 ties): 15
// the list: weight, what lists before were short of (2 · √2 · r: 23.81 → 67, 31.75 → 90), and nothing to tell without such ties
const rebar = (els, loose = []) => Rd.rcBuild({ rc: Rd.cleanRc({ elements: els, loose }), footings: [] });
{
  const rb = rebar([column('#3'), { ...column('#4'), id: 'd', x: 5000 }]), rows = rb.schedule.rows.filter((r) => r.shape === 'T');
  ok(rows.length === 2 && rows.every((r) => r.count === 15), '15 ties each, two marks'); near(rows[0].totalWeight, 15 * 1.4258 * 0.5595, 0.05, 'their weight');   // 0.376 lb/ft = 0.5595 kg/m
  const said = Ti.tieNotes(rb); ok(said.length === 1 && said[0].includes('67 mm (#3), 90 mm (#4)'), 'what each size was short of', said.join('|'));
  ok(Ti.tieNotes(rb, (n) => R.barLabel(n, 'metric'))[0].includes('67 mm (#10), 90 mm (#13)'), 'sizes named as the lists name them');
  ok(Ti.tieNotes(rb, (n) => n, 'd')[0].includes(': up to 90 mm (#4) less'), 'one element: its own ties alone');
  ok(!Ti.tieNotes(rebar([column('#3', 90)])).length && !Ti.tieNotes(rebar([])).length && !Ti.tieNotes(null).length, 'nothing to tell without 135° ties');
  // the sheets: the note on every page of the list, whole, clear of the title block and inside the frame; the section shows the hook in the corner
  const words = JSON.parse(fs.readFileSync(path.join(APP, 'lang/es-MX.json'), 'utf8')), long = [words['rc.tie.was'].replace('{list}', '67 mm (#3), 90 mm (#4), 112 mm (#5)'), words['rc.tie.file'].other.replace('{n}', 120).replace('{mm}', 112), words['rc.tie.bend'].replace('{list}', 'Viga de concreto 1 (#6), Viga de concreto 2 (#6), Viga de concreto 3 (#6) +4')];
  for (const [w, h, k] of [[297, 210, 1], [210, 297, 1], [420, 297, 1], [841, 594, 1.6]]) {
    const o = { w: (key) => key, barLabel: (n) => n, shapeCode: (x) => x, scheduleDims: (s, d) => d, paper: { w, h, k, key: 'x' }, textWidth: (s, z) => s.length * z * 0.56, listNotes: long, bar: (n) => R.BARS.get(n) };
    const many = Array.from({ length: 60 }, () => rows[0]), pages = Sh.bendingSheets(many, o), m = w + ' x ' + h;
    for (const p of pages) {
      const mine = p.items.filter((i) => i.k === 'text' && i.bold && i.h <= 2.21 && long.some((s) => s.includes(i.s)) && /[a-z]{3}/.test(i.s)), other = p.items.filter((i) => i.k === 'text' && !mine.includes(i));
      ok(mine.map((i) => i.s).join(' ') === long.join(' '), m + ': the note is whole', mine.map((i) => i.s).slice(-3).join(' / ') + mine.at(-1)?.h);
      ok(mine.every((i) => i.y > 11 && i.x + o.textWidth(i.s, i.h) < (i.y < 46 ? w - 190 : w - 10)), m + ': clear of the title block and the frame');
      ok(mine.every((i) => i.h >= 1.4 && other.every((q) => q.x > i.x + o.textWidth(i.s, i.h) || Math.abs(q.y - i.y) > 1.4)), m + ': over no other text');
    }
  }
  const quiet = Sh.bendingSheets(rows, { w: (key) => key, barLabel: (n) => n, shapeCode: (x) => x, scheduleDims: (s, d) => d, paper: { w: 420, h: 297, k: 1, key: 'A3' }, textWidth: (s, z) => s.length * z * 0.56 });
  ok(quiet.length === 1, 'and a list without notes is drawn as before');
}

// ties a file brings: whole ones (this program's IFC, read as another program would) and those an earlier version wrote (hooks from the corner itself)
{
  const Ifc = await load('ifc.js'), { importIfc } = await load('ifc-import.js'), W = await load('ifc/api.js'), api = new W.IfcAPI(); await api.Init();
  const write = (state) => { const b = build(state); b.rc = Rd.rcBuild(state); return Ifc.writeIfc(state, b, Object.assign(Mk.markParts(b), { footingMark: new Map() }), Rd.mergeSchedule(R.bendingSchedule([]), b.rc), { now: new Date('2026-01-01T00:00:00Z') }); };
  const m = new Md.Model(Md.emptyState('x')); m.change('a', (tx) => { const { id, ...c } = column('#4'); tx.addRc(c); });
  const text = write(m.state), own = await importIfc(W, api, new TextEncoder().encode(text));
  near(tieOf(Rd.rcBuild(own.state).items[0]).length, 1426.8, 0.7, 'our own file: the column and its ties again');
  ok(/IFCREINFORCINGBAR\([^\n]*,142[67]\.\d*,\.LIGATURE\./.test(text), 'the length written');
  const r = await importIfc(W, api, new TextEncoder().encode(text.replaceAll('detailcraft-rc', 'something'))), ties = Rd.rcBuild(r.state).loose.filter((g) => g.shape === 'T');
  ok(ties.length === 1 && ties[0].count === 15, 'read as bars of a file: 15 ties of one kind', ties.length);
  if (ties[0]) { near(ties[0].length, 1426.8, 0.7, 'the same length from their shape'); near(ties[0].dims.A, 320, 0.1, 'A'); near(ties[0].dims.B, 320, 0.1, 'B'); near(ties[0].dims.C, 76.2, 0.1, 'C'); }
  ok(!Ti.tieNotes(Rd.rcBuild(r.state)).length, 'and nothing to tell');
  // the earlier shape of the same tie: vertices on the corner, tail 76.2 + 31.75 · tan 67.5° = 152.85 at 45°: listed 1337
  const s = 152.85 * Math.SQRT1_2, a = 153.65, old = [[-a + s, a - s, 0], [-a, a, 0], [-a, -a, 3.2], [a, -a, 6.4], [a, a, 9.5], [-a, a, 12.7], [-a + s, a - s, 12.7]], rb = rebar([], [{ bar: '#4', db: 12.7, rc: 31.75, pts: old }, { bar: '#4', db: 12.7, rc: 31.75, pts: old.slice().reverse() }, { bar: '#4', db: 12.7, rc: 0, pts: old }]);
  near(rb.loose[0].length, 1337, 0.7, 'an old file is kept as it is'); near(rb.loose[0].dims.A, 320, 0.1, 'with its outside size');
  const said = Ti.tieNotes(rb); ok(said.length === 1 && /^2 ties/.test(said[0]) && said[0].includes('up to 90 mm'), 'and told, but not a tie drawn without bends', said.join('|'));

  // A side shorter than its two bends: the curve runs back on itself there. An earlier version wrote #4 stirrups, 120 x 320 outside (beam 200 x 400,
  // cover 40), so: hooks at the corner itself, 3.41 · 31.75 = 108.4 mm of bends on 107.3. By hand it listed, w 107.3, h 307.3:
  // tails 2 · 76.2; sides |107.3 − 108.4| + 307.3 − 63.5 + 107.3 − 63.5 + 307.3 − 108.4; bends 299.2 = 152.4 + 1.1 + 243.8 + 43.8 + 198.9 + 299.2 = 939.2
  const oldTie = (w, h, rc, tail, db) => { const t = (tail + rc * Math.tan(67.5 * Math.PI / 180)) * Math.SQRT1_2, y = w / 2, z = h / 2; return [[-y + t, z - t, 0], [-y, z, 0], [-y, -z, db / 4], [y, -z, db / 2], [y, z, db * 3 / 4], [-y, z, db], [-y + t, z - t, db]]; };
  const pass1 = async (bars) => { const q = new Md.Model(Md.emptyState('y')); q.change('a', (tx) => { tx.addLoose(bars); }); return importIfc(W, api, new TextEncoder().encode(write(q.state))); };
  // #6, 6 db bends (rc 66.675, tail 114.3): 300 x 450 less covers of 40, and 200 x 400, whose sides hold neither pair of bends
  for (const [bar, db, rc, tail, W0, H0, want] of [['#4', 12.7, 31.75, 76.2, 120, 320, 939.2], ['#4', 12.7, 31.75, 76.2, 320, 120, null], ['#6', 19.05, 66.675, 114.3, 220, 370, null], ['#6', 19.05, 66.675, 114.3, 120, 320, null], ['#6', 19.05, 66.675, 114.3, 120, 120, null]]) {
    const pts = oldTie(W0 - db, H0 - db, rc, tail, db), m = `${bar} ${W0} x ${H0} of an old file`;
    for (const p of [pts, pts.slice().reverse()]) {
      const back = await pass1([{ bar, db, rc, pts: p }]), g = Rd.rcBuild(back.state).loose[0], len = B.centerLength(p, rc);
      ok(g?.shape === 'T', m + ': a tie again', g?.shape); if (!g) continue;
      near(g.length, want ?? len, 0.7, m + ': as long as the file has it'); const [A, H] = p === pts ? [W0, H0] : [H0, W0]; near(g.dims.A, A, 0.2, m + ': outside width'); near(g.dims.B, H, 0.2, m + ': outside height'); near(g.dims.C, tail, 0.3, m + ': its tail');
      ok(/^1 tie read/.test(Ti.tieNotes(Rd.rcBuild(back.state))[0] || ''), m + ': and told');
    }
  }
  // a model saved by an earlier version that had read such a file: its bars hold the ends of the arcs as corners. The list is right, the model as it was.
  {
    const p = oldTie(107.3, 307.3, 31.75, 76.2, 12.7), A = B.segments(p, 31.75).filter((x) => x.k === 'A');
    const turned = p.flatMap((v, i) => { const e = A[i - 1], s = A[i], back = e && s && (s.a[0] - e.b[0]) * (p[i + 1][0] - v[0]) + (s.a[1] - e.b[1]) * (p[i + 1][1] - v[1]) < 0; return back ? [v, e.b, s.a] : [v]; });
    ok(turned.length === 9, 'one side runs back', turned.length);
    const raw = [{ bar: '#4', db: 12.7, rc: 31.75, pts: turned }], rb2 = rebar([], raw);
    near(rb2.loose[0].length, 939.2, 0.7, 'the list of an old model that has read one'); ok(rb2.loose[0].shape === 'T' && Ti.tieNotes(rb2).length === 1, 'and its note');
    ok(JSON.stringify(Rd.cleanRc({ elements: [], loose: raw }).loose[0].pts) === JSON.stringify(turned), 'what is stored stays');
  }
  // the program's own ties, too thick for their beam: the same way back
  {
    const own2 = made({ id: 'b', kind: 'beam', a: [0, 0, 0], b: [4000, 0, 0], w: 200, h: 400, cover: 40, stir: { bar: '#6', hook: 135, s: 250, ends: { len: 1000, s: 125 }, first: 50 } }), g0 = tieOf(own2), back = await pass1([{ bar: '#6', db: 19.05, rc: g0.rc, pts: g0.polys[0] }]), g = Rd.rcBuild(back.state).loose[0];
    ok(g?.shape === 'T', 'a tie that cannot be bent, read back'); if (g) near(g.length, g0.length, 0.7, 'no longer than it was');
  }
  // bars that are none: a fold with a bend radius is left out and told; a fold drawn without bends, and a turn of 180° in two arcs, are read as before
  {
    const fold = [[0, 0, 0], [500, 0, 0], [200, 0, 0], [200, 300, 0]];
    ok(L.overbent(fold, 20) && !L.overbent(fold, 0) && L.unturn(fold, 20).length === 4, 'a fold with a bend radius is no bar');
    ok(!L.overbent([[0, 0, 0], [500, 0, 0], [500, 40, 0], [0, 40, 0]], 20), 'a hook of 180° is');
    const z = [[0, 0, 0], [500, 0, 0], [440, 0, 0], [900, 0, 0], [900, 300, 0]]; ok(L.unturn(z, 20).length === 5, 'a turn back that is not the ends of two arcs stays');
    const rb3 = rebar([], [{ bar: '#4', db: 12.7, rc: 20, pts: fold }]); ok(/^1 bar .*doubles back/.test(Ti.tieNotes(rb3)[0] || ''), 'one already in a model is told', Ti.tieNotes(rb3).join('|'));
    const txt = write((() => { const q = new Md.Model(Md.emptyState('z')); q.change('a', (tx) => { tx.addLoose([{ bar: '#4', db: 12.7, rc: 0, pts: fold }]); }); return q.state; })());
    ok((await importIfc(W, api, new TextEncoder().encode(txt))).state.rc?.loose?.length === 1, 'a fold without bends is read as before');
    const curve = /IFCSWEPTDISKSOLID\((#\d+),([^,]+),\$,\$,\$\)/, poly = txt.replace(curve, 'IFCSWEPTDISKSOLIDPOLYGONAL($1,$2,$$,$$,$$,20.)'), r3 = await importIfc(W, api, new TextEncoder().encode(poly));
    ok(poly !== txt && !r3.state.rc?.loose?.length && JSON.stringify(r3.report).includes('doubles back on itself'), 'left out, and the report says why', JSON.stringify(r3.report).slice(0, 300));
  }
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
