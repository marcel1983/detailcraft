#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-splice-joint.mjs — the shop splices of the cut list on the assembly drawings: places, pieces and joint.
 *
 *   node bin/test-detailcraft-splice-joint.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), Dw = await load('drawings.js'), N = await load('nest.js'), SN = await load('splice-nc.js'), J = await load('splice-joint.js'), { textWidth } = await load('pdf.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };

function job(lengths, { profile = 'W12x50', gap = 6, plate = true, stock = [6000] } = {}) {
  const m = new Md.Model(Md.starterState('Columns'));
  m.change('set', (tx) => lengths.forEach((L, i) => {
    const x = i * 3000, col = tx.addMember({ type: 'column', profile, start: [x, 0, 0], end: [x, 0, L] });
    if (plate) tx.setAttach([tx.addMember({ type: 'plate', profile: 'PL25x400', position: 'middle', start: [x - 225, 0, -12.5], end: [x + 225, 0, -12.5], rotation: 0 })], col, 6);
  }));
  const b = build(m.state), k = markParts(b), res = N.nestBars(N.piecesFromMarks(k, b), { stock, kerf: 3, trim: 0, keep: 500, splice: { min: 1000, gap } });
  const splices = SN.memberSplices(res, k, gap);
  return { b, k, splices, list: [...splices.of.values()][0] || [], sheet: (o) => Dw.drawingSet(m.state, b, k, { date: '2026-12-22', paper: 'A1', sections: true, splices, ...o }).sheets.find((s) => s.kind === 'assembly') };
}
const texts = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s), stacked = (s) => s.dims.some((d) => d.view === 'stack:F');
const box = (i) => { const w = textWidth(i.s, i.h, i.bold), d = i.align === 'center' ? -w / 2 : i.align === 'right' ? -w : 0; return i.rot ? [i.x - 0.75 * i.h, i.y + d, i.x, i.y + d + w] : [i.x + d, i.y, i.x + d + w, i.y + 0.75 * i.h]; };
const overprint = (s) => { const bs = s.items.filter((i) => i.k === 'text').map((i) => [box(i), i.s]), hit = []; bs.forEach(([p, a], i) => bs.slice(i + 1).forEach(([q, c]) => { if (Math.min(p[2], q[2]) - Math.max(p[0], q[0]) > 0.2 && Math.min(p[3], q[3]) - Math.max(p[1], q[1]) > 0.2) hit.push(a + ' / ' + c); })); return hit; };

/** Leaders (from an arrowhead's tip to its knee) that cross one another. */
const crossings = (s) => {
  const tips = s.items.filter((i) => i.k === 'path' && i.fill && i.closed && i.pts.length === 3 && i.w === 0.1).map((i) => i.pts[0]), near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6;
  const lines = s.items.filter((i) => i.k === 'path' && i.pts.length === 2 && i.w === 0.18 && tips.some((q) => near(i.pts[1], q))).map((i) => i.pts), side = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  let n = 0; lines.forEach(([a, b], i) => lines.slice(i + 1).forEach(([c, d]) => { if (!near(a, c) && side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) n++; }));
  return { n, of: lines.length };
};
{   // a crowded end, at a small scale: no leader over another
  for (const [profile, L] of [['W12x50', 13000], ['W12x50', 8000], ['HSS8x8x3/8', 7000]]) {
    const m = new Md.Model(Md.starterState('Crowded'));
    m.change('set', (tx) => { const col = tx.addMember({ type: 'column', profile, start: [0, 0, 0], end: [0, 0, L] }), ids = [], pl = (p, a, b, r) => { ids.push(tx.addMember({ type: 'plate', profile: p, position: 'middle', start: a, end: b, rotation: r })); }; for (const z of [3600, L - 300]) for (const e of [-1, 1]) { for (const d of [-190, 190]) pl('PL12x120', [-140, e * 64, z + d], [140, e * 64, z + d], 0); pl('PL10x280', [0, e * 5, z], [0, e * 260, z], 90); } tx.setAttach(ids, col, 6); });
    const b = build(m.state), k = markParts(b), res = N.nestBars(N.piecesFromMarks(k, b), { stock: [profile[0] === 'W' ? 12000 : 6000], kerf: 3, splice: { min: 1000, gap: 6 } });
    const s = Dw.drawingSet(m.state, b, k, { date: '2026-12-22', paper: 'A1', sections: true, layout: 'stacked', splices: SN.memberSplices(res, k, 6) }).sheets.find((q) => q.kind === 'assembly'), c = crossings(s);
    ok(c.of > 15 && c.n === 0, profile + ' × ' + L + ': no leader crosses another', c.n + ' of ' + c.of);
    ok(overprint(s).length === 0, profile + ' × ' + L + ': no text over another', overprint(s).join('; '));
  }
}
{   // what the cut list says of a member
  const Q = job([8000, 8000]), [e] = Q.list;
  ok(Q.list.length === 1 && e.count === 2 && e.total === 2 && e.at.length === 1, 'two alike, one splice each', JSON.stringify(Q.list));
  ok(e.cuts.reduce((a, c) => a + c, 0) + 6 === 8000, 'the pieces and the root opening add up to the member', e.cuts.join());
  ok(e.pieces.length === 2 && e.pieces.every((p) => /^TR-\d\d$/.test(p)), 'its pieces by the codes of their NC files', String(e.pieces));
  const s = Q.sheet({ layout: 'stacked' }), all = texts(s), at = String(Math.round(e.at[0]));
  ok(stacked(s) && all.filter((x) => x === at).length >= 3, 'its place in the overall row of the three views', all.filter((x) => x === at).length + ' of ' + at);
  ok(all.includes('SPLICE JOINT') && all.filter((x) => x === 'CJP B-U2a').length === 3, 'the joint, with the welds of both flanges and the web');
  ok(all.filter((x) => x === '22.5°').length === 2 && s.dims.some((d) => d.view === 'splice' && d.dir === 'h' && d.value === 6), 'its angle and root opening');
  ok(s.dims.filter((d) => d.view === 'splice' && d.dir === 'v').reduce((a, d) => a + d.value, 0) === 310, 'its heights add up to the depth');
  ok(e.pieces.every((p) => all.some((x) => x.startsWith(p + ' ('))), 'each piece named on the views');
  ok(overprint(s).length === 0, 'no text over another', overprint(s).join('; '));
  ok(s.dims.some((d) => d.view === 'stack:T' && d.dir === 'v' && d.value === 205) && !all.includes('206') && all.includes('97.5'), 'the flange is 205 wide all over the sheet, 97.5 of the plate at each side');
  ok(texts(Q.sheet({})).some((x) => x.includes(e.pieces.join(' + '))), 'the usual drawing has it in its notes');
  for (const o of [{ layout: 'stacked' }, {}]) {   // the part list: the pieces under their member, without a weight of their own
    const S = Q.sheet(o), y = (i) => Math.round(i.y * 100), rows = S.items.filter((i) => i.k === 'text' && /^– TR-/.test(i.s)).map((i) => S.items.filter((j) => j.k === 'text' && y(j) === y(i) && j.x >= i.x && j.x < i.x + 130).sort((p, q) => p.x - q.x).map((j) => j.s).filter(Boolean));
    ok(rows.length === new Set(e.pieces).size && rows.every((r) => r[1] === String(e.pieces.filter((p) => '– ' + p === r[0]).length) && r.includes('W12x50') && r.includes(String(Math.round(e.cuts[e.pieces.indexOf(r[0].slice(2))]))) && r.length === 5), 'the part list has the pieces, ' + (o.layout || 'usual'), JSON.stringify(rows));
    const last = (q) => texts(q).filter((x) => /^\d+(\.\d)?$/.test(x)).map(Number).reduce((a, b) => Math.max(a, b), 0); ok(last(S) === last(Q.sheet({ ...o, splices: null })), 'and the same total weight');
    ok(overprint(S).length === 0, 'no text over another', overprint(S).join('; '));
  }
  const none = Q.sheet({ layout: 'stacked', splices: null }); ok(!texts(none).some((x) => /splice/i.test(x)), 'nothing said when the cut list has none');
}
{   // only some of them
  const Q = job([3900, 3900, 3900]), [e] = Q.list, all = Q.list.length ? texts(Q.sheet({ layout: 'stacked' })) : [];
  ok(e && e.count === 1 && e.total === 3, 'one of three', JSON.stringify(Q.list)); ok(all.some((x) => /ONLY IN 1 OF 3/.test(x)) && all.some((x) => /others are in one piece/.test(x)), 'said on the view and in the notes'); ok(all.some((x) => /^– TR-\d\d \(in 1 of 3\)$/.test(x)), 'and in the part list');
}
{   // other preparations and profiles
  const wps = texts(job([8000], { gap: 3 }).sheet({ layout: 'stacked' }));
  ok(wps.some((x) => /PER WPS/.test(x)) && !wps.some((x) => /°|B-U2a/.test(x)), 'a root opening that stands for no joint: no angle, the procedure says');
  ok(J.groove(6).angle === 45 && J.groove(10).angle === 30 && J.groove(12).angle === 20 && J.groove(0) === null, 'the angle goes with the opening');
  const tube = job([8000], { profile: 'HSS8x8x3/8' }).sheet({ layout: 'stacked' }); ok(texts(tube).filter((x) => x === 'CJP B-U2a').length === 2, 'a tube, by its walls');
  const angle = job([8000], { profile: 'L4x4x1/4' }).sheet({ layout: 'stacked' }); ok(!texts(angle).includes('SPLICE JOINT') && texts(angle).some((x) => /spliced in the shop/.test(x)), 'an angle: the note, no joint');
  const bare = job([8000], { plate: false }).sheet({ layout: 'stacked' }); ok(stacked(bare) && texts(bare).includes('SPLICE JOINT'), 'a member with no plates has it too');
  const two = job([14000], { stock: [6000] }); ok(two.list[0]?.at.length === 2 && overprint(two.sheet({ layout: 'stacked' })).length === 0 && texts(two.sheet({ layout: 'stacked' })).filter((x) => x === 'SHOP SPLICE').length === 6, 'two splices, each named on the three views', JSON.stringify(two.list));
}
console.log(`splice joint: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
