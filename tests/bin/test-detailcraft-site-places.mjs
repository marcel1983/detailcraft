#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-site-places.mjs — the table on an assembly drawing of where each one goes on site.
 *
 *   node bin/test-detailcraft-site-places.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { sampleModel } = await load('sample.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), Md = await load('model.js');
const { drawingSet } = await load('drawings.js'), { placeName, placeRows, placeOf } = await load('site-places.js'), { textWidth } = await load('pdf.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };

const grids = { x: [{ label: '1', at: 0 }, { label: '2', at: 6000 }, { label: '3', at: 12000 }], y: [{ label: 'A', at: 0 }, { label: 'B', at: 7000 }] };
const is = (a, b, want, what) => { const got = placeName(a, b, grids); ok(got === want, what, got); };
is([6000, 7000, 0], [6000, 7000, 4000], 'B/2', 'a column on a crossing');
is([6000, 7150, 0], [6000, 7150, 4000], 'B+150/2', 'a column off its grid');
is([0, 0, 4000], [6000, 0, 4000], 'A/1–2', 'a beam along a grid');
is([5800, 0, 4000], [200, 0, 4000], 'A/1–2', 'cut short of both columns and drawn backwards');
is([0, 1750, 4000], [6000, 1750, 4000], 'A+1750/1–2', 'a beam between grids');
is([6000, 7000, 4000], [6000, 0, 4000], 'A–B/2', 'a beam along a numbered grid');
is([0, 0, 0], [6000, 0, 4000], 'A/1–2', 'a brace in a grid\'s plane');
is([0, 0, 4000], [6000, 7000, 4000], 'A/1 – B/2', 'a member askew in plan');
is([12000, 0, 4000], [13500, 0, 4000], 'A/3–3+1500', 'an overhang');
ok(placeName([10, 20, 0], [10, 20, 3000], { x: [], y: [] }) === '20/10', 'without grids, the coordinates');

const texts = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s);
{
  const { state } = sampleModel(), b = build(state), k = markParts(b), set = (o) => drawingSet(state, b, k, { date: '2026-12-21', ...o });
  const was = set({}), now = set({ places: true }), asm = now.sheets.filter((s) => s.kind === 'assembly');
  ok(now.sheets.every((s, i) => (s.kind === 'assembly') === (s.hash !== was.sheets[i].hash)), 'only the assembly drawings change');
  ok(set({}).sheets.every((s, i) => s.hash === was.sheets[i].hash), 'and the choice does not stay on for the next set');
  for (const row of k.assemblies) {
    const rows = placeRows(state, b, row.ids), sh = asm.find((s) => s.id === 'assembly:' + row.mark), tx = texts(sh);
    ok(rows.reduce((n, r) => n + r.count, 0) === row.count && rows.length > 0 && rows.every((r) => tx.includes(r.place)) && tx.includes(`${row.mark} on site (${row.count})`), row.mark + ': every one of them is listed on its drawing', JSON.stringify(rows));
  }
  const col = placeRows(state, b, k.assemblies.find((a) => b.byId.get(a.ids[0]).type === 'column').ids);
  ok(col.every((r) => r.from === 0 && r.to === 4000), 'a column\'s levels, foot first', JSON.stringify(col));
}
{
  // 100 like posts: more than an A3 sheet has room for
  const m = new Md.Model(Md.starterState('Many'));
  m.change('set', (tx) => { for (let i = 0; i < 100; i++) tx.addMember({ type: 'column', profile: 'W12x50', start: [i * 700, 0, 0], end: [i * 700, 0, 3000] }); });
  const b = build(m.state), k = markParts(b), mark = k.assemblies[0].mark, sheet = (paper) => drawingSet(m.state, b, k, { date: '2026-12-21', paper, places: true }).sheets.find((s) => s.id === 'assembly:' + mark);
  for (const paper of ['A3', 'A1', 'A4']) {
    const sh = sheet(paper), box = (i) => { const w = textWidth(i.s, i.h, i.bold), x = i.x - (i.align === 'center' ? w / 2 : i.align === 'right' ? w : 0); return [x, i.y, x + w, i.y + i.h * 0.75]; }, bs = sh.items.filter((i) => i.k === 'text' && !i.rot).map((i) => [box(i), i.s]);
    const hit = []; bs.forEach(([p, s], i) => bs.slice(i + 1).forEach(([q, r]) => { if (Math.min(p[2], q[2]) - Math.max(p[0], q[0]) > 0.2 && Math.min(p[3], q[3]) - Math.max(p[1], q[1]) > 0.2) hit.push(s + ' / ' + r); }));
    const shown = texts(sh).filter((s) => /^A\/\d/.test(s)).length, more = texts(sh).map((s) => /^… and (\d+) more/.exec(s)?.[1]).find(Boolean);
    ok(hit.length === 0 && bs.every(([p]) => p[0] >= 5 && p[2] <= sh.w - 5), paper + ': nothing printed over another text or off the sheet', hit.slice(0, 3).join('; '));
    ok(shown + Number(more || 0) === 100 || (paper === 'A4' && shown === 0), paper + ': all listed, or the rest counted', shown + ' + ' + more);
  }
}
{
  // the levels stand in the order the place names the ends, from whichever end a member was drawn, in every kind of grid
  const m = new Md.Model(Md.starterState('Slopes')), sq = m.state.grids, X = sq.x.map((g) => g.at), Y = sq.y.map((g) => g.at), at = (p, q) => [p, q];
  m.change('grids', (tx) => {
    tx.putGrid({ kind: 'rect', name: 'W', turn: 30, at: [60000, 0], x: [{ label: '1', at: 0 }, { label: '2', at: 6000 }], y: [{ label: 'A', at: 0 }, { label: 'B', at: 6000 }] });
    tx.putGrid({ kind: 'radial', name: 'D', at: [0, 90000], x: [{ label: '1', at: 0 }, { label: '2', at: 45 }, { label: '3', at: 90 }], y: [{ label: 'A', at: 6000 }, { label: 'B', at: 9000 }] });
  });
  const G = m.state.moreGrids, { gridPoint } = await load('grids.js'), w = (g, p) => gridPoint(g, ...p);
  ok(G?.length === 2, 'the further grids are there', JSON.stringify(m.state.moreGrids));
  const pairs = {
    'along x': [at(X[0], Y[0]), at(X[1], Y[0])], 'along y': [at(X[0], Y[0]), at(X[0], Y[1])], oblique: [at(X[0], Y[0]), at(X[1], Y[1])], 'oblique the other way': [at(X[0], Y[1]), at(X[1], Y[0])],
    'a turned grid, along x': [w(G[0], [0, 0]), w(G[0], [6000, 0])], 'a turned grid, along y': [w(G[0], [0, 0]), w(G[0], [0, 6000])], 'a turned grid, oblique': [w(G[0], [0, 0]), w(G[0], [6000, 6000])],
    'out along a ray': [w(G[1], [45, 6000]), w(G[1], [45, 9000])], 'round a ring': [w(G[1], [0, 9000]), w(G[1], [45, 9000])], 'askew in a radial grid': [w(G[1], [0, 6000]), w(G[1], [45, 9000])],
  };
  for (const [what, [p, q]] of Object.entries(pairs)) for (const [z0, z1] of [[4600, 5300], [5300, 4600], [0, 9000]]) {
    const a = [p[0], p[1], z0], b = [q[0], q[1], z1], made = (s) => { const t = new Md.Model(structuredClone(m.state)); let ids; t.change('m', (tx) => { ids = s.map(([start, end]) => tx.addMember({ type: 'beam', profile: 'W12x26', start, end })); }); return placeRows(t.state, build(t.state), ids); };
    const one = made([[a, b]]), other = made([[b, a]]), both = made([[a, b], [b, a]]);
    ok(both.length === 1 && both[0].count === 2, what + ': drawn from either end it is one row', JSON.stringify(both));
    // each pair is given from the end that is named first; an oblique one by the name it has from there
    for (const r of [one[0], other[0]]) { const k = !/askew|oblique/.test(what) || r.place === placeOf(m.state, a, b); ok(r.from === (k ? z0 : z1) && r.to === (k ? z1 : z0), what + ' ' + z0 + ' to ' + z1 + ': each end has its own level', JSON.stringify(r)); }
  }
  const lean = placeRows({ ...m.state, members: [] }, { byId: new Map([['q', { start: [X[0], Y[0], 4000], end: [X[0] + 10, Y[0], 0] }]]) }, ['q'])[0];
  ok(lean.from === 0 && lean.to === 4000, 'a column drawn from its top: foot first');
}
{
  // on the sheets
  const m = new Md.Model(Md.starterState('Issued')), [x0, x1] = m.state.grids.x.map((g) => g.at), [y0, y1] = m.state.grids.y.map((g) => g.at);
  m.change('set', (tx) => { tx.addMember({ type: 'beam', profile: 'W12x26', start: [x0, y1, 5300], end: [x0, y0, 4600] }); tx.addMember({ type: 'beam', profile: 'W14x30', start: [x0, y0, 4600], end: [x0, y1, 5300] }); });
  const b = build(m.state), k = markParts(b), set = drawingSet(m.state, b, k, { date: '2026-12-21', places: true });
  for (const sh of set.sheets.filter((s) => s.kind === 'assembly')) ok(['+4600', '+5300'].every((v) => texts(sh).includes(v)) && placeRows(m.state, b, [sh.own])[0].from === 4600, sh.number + ': A at 4600, B at 5300, whichever end it was drawn from');
}
console.log(`site places: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
